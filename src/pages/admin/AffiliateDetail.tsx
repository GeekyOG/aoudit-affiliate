import { FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { AffiliateKind, AffiliateStatus, Commission, PartnerCustomer, PartnerSummary, Payout, Referral, Summary } from "../../lib/types";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Field, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import EarningsChart, { PARTNER_BARS } from "../../components/EarningsChart";
import StatementView from "../../components/StatementView";
import { CustomersTable } from "../partner/Customers";
import { KindChip } from "./bits";
import MilestoneProgress from "../../components/MilestoneProgress";
import { commissionLabel } from "../affiliate/Earnings";

interface Detail extends Summary {
  affiliate: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    phone_number: string | null;
    referral_code: string;
    status: AffiliateStatus;
    promotion_note: string | null;
    bank_name: string | null;
    account_number: string | null;
    account_name: string | null;
    createdAt: string;
    approvedAt: string | null;
    kind: AffiliateKind;
    partner_started_at: string | null;
    partner_ended_at: string | null;
    partner_end_reason: "normal" | "breach" | null;
    tail_bought_out_at: string | null;
  };
  referralList: Referral[];
  commissions: Commission[];
  payouts: Payout[];
  minPayout: number;
  // Growth partners only.
  partner: (PartnerSummary & { customerList: PartnerCustomer[] }) | null;
}

const toDateInput = (v: string | null | undefined) => (v ? new Date(v).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));

const ACTIONS: Record<AffiliateStatus, { to: AffiliateStatus; label: string; variant: "primary" | "secondary" | "danger" }[]> = {
  pending: [
    { to: "approved", label: "Approve", variant: "primary" },
    { to: "rejected", label: "Reject", variant: "danger" },
  ],
  approved: [{ to: "suspended", label: "Suspend", variant: "danger" }],
  suspended: [{ to: "approved", label: "Reinstate", variant: "primary" }],
  rejected: [{ to: "approved", label: "Approve", variant: "primary" }],
};

export default function AffiliateDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<Detail>("admin", `/platform-admin/affiliates/${id}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmPayout, setConfirmPayout] = useState(false);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setActionError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (error) return <ErrorNote message={error} />;
  if (loading && !data) return <Loading />;
  if (!data) return null;
  const a = data.affiliate;
  const p = data.partner;
  const owed = data.earnings.outstanding;
  const payoutReady = owed > 0 && owed >= data.minPayout && !!(a.bank_name && a.account_number && a.account_name);

  const setStatus = (status: AffiliateStatus) =>
    run(`status-${status}`, () => api("admin", `/platform-admin/affiliates/${a.id}/status`, { method: "PATCH", body: { status } }));

  const setCommission = (c: Commission, status: "withheld" | "earned") =>
    run(`c-${c.id}`, () => api("admin", `/platform-admin/commissions/${c.id}`, { method: "PATCH", body: { status } }));

  const pay = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run("payout", () =>
      api("admin", `/platform-admin/affiliates/${a.id}/payouts`, {
        method: "POST",
        body: { reference: f.get("reference"), note: f.get("note") },
      })
    ).then(() => setConfirmPayout(false));
  };

  return (
    <>
      <Link to="/admin/affiliates" className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900">
        <ArrowLeft size={14} /> Affiliates
      </Link>
      <PageHeader
        title={`${a.first_name} ${a.last_name}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge status={a.status} /> <KindChip kind={a.kind} ended={a.partner_ended_at} /> {a.email}
            {a.phone_number && ` · ${a.phone_number}`} · <span className="font-mono">{a.referral_code}</span> · joined {date(a.createdAt)}
          </span>
        }
        action={
          <div className="flex gap-2">
            {ACTIONS[a.status].map((act) => (
              <Button key={act.to} variant={act.variant} loading={busy === `status-${act.to}`} onClick={() => setStatus(act.to)}>
                {act.label}
              </Button>
            ))}
          </div>
        }
      />
      <div className="space-y-4">
        {actionError && <ErrorNote message={actionError} />}
        <PartnershipCard a={a} p={p} busy={busy} run={run} />
        {a.promotion_note && (
          <Card>
            <CardTitle>How they plan to promote</CardTitle>
            <p className="whitespace-pre-line text-sm text-gray-700">{a.promotion_note}</p>
          </Card>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label="Total earned"
            value={naira(data.earnings.lifetime)}
            hint={
              p
                ? `${naira(data.earnings.share)} at 30% · ${naira(data.earnings.tail)} at 10%${data.earnings.buyout ? ` · ${naira(data.earnings.buyout)} buyout` : ""}`
                : `${naira(data.earnings.monthly)} monthly · ${naira(data.earnings.annual)} annual · ${naira(data.earnings.milestones)} bonuses`
            }
          />
          <Kpi label="Owed now" value={naira(owed)} hint={data.earnings.withheld ? `${naira(data.earnings.withheld)} held` : undefined} />
          <Kpi label="Paid out" value={naira(data.earnings.paid)} hint={`${data.payouts.length} payout${data.payouts.length === 1 ? "" : "s"}`} />
          {p ? (
            <Kpi label="Paying customers" value={p.customers.active} hint={`${p.customers.atShareRate} at 30% · ${p.customers.atTailRate} at 10% · ${p.customers.registered} signed up`} />
          ) : (
            <Kpi label="Paying businesses" value={data.referrals.paying} hint={`${data.referrals.registered} referred · ${data.referrals.activeMonthly} monthly active`} />
          )}
        </div>
        {p ? (
          <EarningsChart series={p.series} bars={PARTNER_BARS} title="Revenue share by month" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <div className="lg:col-span-3"><EarningsChart series={data.series} /></div>
            <div className="lg:col-span-2"><MilestoneProgress milestone={data.milestone} /></div>
          </div>
        )}

        <Card>
          <CardTitle>Payout</CardTitle>
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <div className="text-gray-500">Pays to</div>
              {a.bank_name ? (
                <div className="font-medium">{a.account_name} · {a.bank_name} · <span className="font-mono">{a.account_number}</span></div>
              ) : (
                <div className="text-amber-700">No payout details added yet</div>
              )}
            </div>
            <div>
              <div className="text-gray-500">Balance</div>
              <div className="font-semibold tabular-nums">{naira(owed)}</div>
              {data.minPayout > 0 && (
                <div className="text-xs text-gray-500">
                  Minimum payout {naira(data.minPayout)}
                  {p && owed > 0 && owed < data.minPayout && " · rolls over to next month"}
                </div>
              )}
            </div>
          </div>
          {confirmPayout ? (
            <form onSubmit={pay} className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <Field label="Transfer reference" name="reference" placeholder="Bank transfer reference" />
              <Field label="Note" name="note" placeholder="Optional" />
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setConfirmPayout(false)}>Cancel</Button>
                <Button type="submit" loading={busy === "payout"}>Record {naira(owed)}</Button>
              </div>
              <p className="text-xs text-gray-500 sm:col-span-3">Send the transfer first, then record it here. Every owed commission is marked paid.</p>
            </form>
          ) : (
            <Button className="mt-4" disabled={!payoutReady} onClick={() => setConfirmPayout(true)}>Record payout</Button>
          )}
        </Card>

        {p ? (
          <Card>
            <CardTitle>Customers</CardTitle>
            {p.customerList.length === 0 ? <Empty>No customers yet.</Empty> : <CustomersTable customers={p.customerList} />}
          </Card>
        ) : (
        <Card>
          <CardTitle>Referred businesses</CardTitle>
          {data.referralList.length === 0 ? (
            <Empty>No referrals yet.</Empty>
          ) : (
            <Table head={["Business", "Signed up", "Plan", "Status", "Paid", "Commission", "Milestone credit"]}>
              {data.referralList.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-4 font-medium">{r.business}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{date(r.signedUpAt)}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{r.plan ? `${planName(r.plan)} · ${intervalName(r.interval)}` : "—"}</td>
                  <td className="py-2.5 pr-4"><Badge status={r.status} /></td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.paidTotal)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.commissionEarned)}</td>
                  <td className="py-2.5 tabular-nums">{naira(r.milestoneCredit)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        )}

        {p && (
          <Card>
            <CardTitle>Monthly statements</CardTitle>
            <StatementView role="admin" base={`/platform-admin/affiliates/${a.id}/statements`} />
          </Card>
        )}

        <Card>
          <CardTitle>Commission ledger</CardTitle>
          {data.commissions.length === 0 ? (
            <Empty>No commissions yet.</Empty>
          ) : (
            <Table head={["Date", "Type", "Business", "Amount", "Status", ""]}>
              {data.commissions.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(c.createdAt)}</td>
                  <td className="py-2.5 pr-4">
                    {commissionLabel(c)}
                    {c.note && <div className="text-xs text-gray-500">{c.note}</div>}
                  </td>
                  <td className="py-2.5 pr-4 text-gray-600">{c.Tenant?.name ?? "—"}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(c.amount)}</td>
                  <td className="py-2.5 pr-4"><Badge status={c.status} /></td>
                  <td className="py-2.5 text-right">
                    {c.status === "earned" && (
                      <Button variant="secondary" className="px-2.5 py-1 text-xs" loading={busy === `c-${c.id}`} onClick={() => setCommission(c, "withheld")}>Hold</Button>
                    )}
                    {c.status === "withheld" && (
                      <Button variant="secondary" className="px-2.5 py-1 text-xs" loading={busy === `c-${c.id}`} onClick={() => setCommission(c, "earned")}>Release</Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card>
          <CardTitle>Payout history</CardTitle>
          {data.payouts.length === 0 ? (
            <Empty>No payouts yet.</Empty>
          ) : (
            <Table head={["Date", "Amount", "Paid to", "Reference", "Note"]}>
              {data.payouts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 text-gray-600">{date(p.paidAt)}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(p.amount)}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{p.account_name} · {p.bank_name} {p.account_number}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-gray-500">{p.reference ?? "—"}</td>
                  <td className="py-2.5 text-gray-600">{p.note ?? "—"}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}

type Run = (key: string, fn: () => Promise<unknown>) => Promise<void>;

// Make someone a growth partner, set the Start Date, end the partnership,
// buy out the 10%.
function PartnershipCard({ a, p, busy, run }: { a: Detail["affiliate"]; p: Detail["partner"]; busy: string | null; run: Run }) {
  const [start, setStart] = useState(toDateInput(a.partner_started_at ?? a.approvedAt));
  const [ending, setEnding] = useState<"normal" | "breach" | null>(null);
  const [buying, setBuying] = useState(false);
  const base = `/platform-admin/affiliates/${a.id}`;
  const setPartner = (body: object) => run("partner", () => api("admin", `${base}/partner`, { method: "PATCH", body }));

  if (a.kind !== "partner" || !p) {
    return (
      <Card>
        <CardTitle>Growth partnership</CardTitle>
        <p className="text-sm text-gray-600">
          Growth partners earn 30% of net revenue for 36 months per customer, then 10% for as long as the customer pays, from month 6 of the
          partnership. No milestones. Payments recorded from now on follow these terms.
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Start Date" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <Button loading={busy === "partner"} onClick={() => setPartner({ kind: "partner", partner_started_at: start })}>Make growth partner</Button>
        </div>
      </Card>
    );
  }

  const t = p.terms;
  const ended = !!a.partner_ended_at;
  return (
    <Card>
      <CardTitle>Growth partnership</CardTitle>
      <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-gray-500">Start Date</dt>
          <dd className="font-medium">{date(t.startedAt)}{!t.startDateSet && <span className="text-xs text-amber-700"> (approval date; set one)</span>}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Revenue share from</dt>
          <dd className="font-medium">{date(t.shareStartsAt)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">The 10%</dt>
          <dd className="font-medium">{t.tailBoughtOutAt ? `Bought out ${date(t.tailBoughtOutAt)}` : "Running"}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Partnership</dt>
          <dd className="font-medium">
            {ended ? `Ended ${date(a.partner_ended_at)} (${a.partner_end_reason === "breach" ? "serious breach" : "normal"})` : "Active"}
          </dd>
        </div>
      </dl>

      {!ended && (
        <div className="mt-4 flex flex-col gap-3 border-t border-gray-50 pt-4 sm:flex-row sm:items-end">
          <Field label="Change Start Date" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <Button variant="secondary" loading={busy === "partner"} onClick={() => setPartner({ partner_started_at: start })}>Save date</Button>
          <Button variant="secondary" onClick={() => setEnding("normal")}>End partnership</Button>
          <Button variant="danger" onClick={() => setEnding("breach")}>End for serious breach</Button>
        </div>
      )}
      {ending && (
        <div className="mt-3 rounded-xl bg-gray-50 p-4 text-sm">
          <p className="text-gray-700">
            {ending === "normal"
              ? "They'll keep earning on customers already brought in (30% to 36 months, then 10%). New sign-ups through their link won't be credited to them."
              : "Nothing more will be paid, and everything owed but not yet paid out is cancelled. This can't be undone here."}
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" onClick={() => setEnding(null)}>Cancel</Button>
            <Button
              variant={ending === "breach" ? "danger" : "primary"}
              loading={busy === "end"}
              onClick={() => run("end", () => api("admin", `${base}/partner/end`, { method: "POST", body: { reason: ending } })).then(() => setEnding(null))}
            >
              Confirm end
            </Button>
          </div>
        </div>
      )}

      {!t.tailBoughtOutAt && a.partner_end_reason !== "breach" && p.buyout && (
        <div className="mt-4 border-t border-gray-50 pt-4 text-sm">
          <div className="font-medium text-gray-900">Buyout of the 10%</div>
          <p className="mt-1 text-gray-600">
            {t.buyoutMonths} × {naira(p.buyout.monthlyAverage)} average a month ({date(p.buyout.from)} to {date(p.buyout.to)}) ={" "}
            <span className="font-semibold text-gray-900">{naira(p.buyout.amount)}</span>. It's added to what they're owed, and no 10% is earned after it.
          </p>
          {buying ? (
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" onClick={() => setBuying(false)}>Cancel</Button>
              <Button
                loading={busy === "buyout"}
                onClick={() => run("buyout", () => api("admin", `${base}/buyout`, { method: "POST" })).then(() => setBuying(false))}
              >
                Confirm buyout of {naira(p.buyout.amount)}
              </Button>
            </div>
          ) : (
            <Button className="mt-3" variant="secondary" disabled={p.buyout.amount <= 0} onClick={() => setBuying(true)}>
              {p.buyout.amount > 0 ? "Buy out the 10%" : "Nothing to buy out yet"}
            </Button>
          )}
        </div>
      )}

      {!ended && (
        <button
          type="button"
          className="mt-4 text-xs text-gray-500 underline hover:text-gray-900"
          onClick={() => setPartner({ kind: "affiliate" })}
        >
          Switch back to affiliate terms
        </button>
      )}
    </Card>
  );
}
