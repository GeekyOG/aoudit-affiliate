import { FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { AffiliateStatus, Commission, Payout, Referral, Summary } from "../../lib/types";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Field, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import EarningsChart from "../../components/EarningsChart";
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
  };
  referralList: Referral[];
  commissions: Commission[];
  payouts: Payout[];
  minPayout: number;
}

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
            <Badge status={a.status} /> {a.email}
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
        {a.promotion_note && (
          <Card>
            <CardTitle>How they plan to promote</CardTitle>
            <p className="whitespace-pre-line text-sm text-gray-700">{a.promotion_note}</p>
          </Card>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Total earned" value={naira(data.earnings.lifetime)} hint={`${naira(data.earnings.monthly)} monthly · ${naira(data.earnings.annual)} annual · ${naira(data.earnings.milestones)} bonuses`} />
          <Kpi label="Owed now" value={naira(owed)} hint={data.earnings.withheld ? `${naira(data.earnings.withheld)} held` : undefined} />
          <Kpi label="Paid out" value={naira(data.earnings.paid)} hint={`${data.payouts.length} payout${data.payouts.length === 1 ? "" : "s"}`} />
          <Kpi label="Paying businesses" value={data.referrals.paying} hint={`${data.referrals.registered} referred · ${data.referrals.activeMonthly} monthly active`} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3"><EarningsChart series={data.series} /></div>
          <div className="lg:col-span-2"><MilestoneProgress milestone={data.milestone} /></div>
        </div>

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
              {data.minPayout > 0 && <div className="text-xs text-gray-500">Minimum payout {naira(data.minPayout)}</div>}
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
