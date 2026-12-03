import { FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { ManagerSummary } from "../../lib/types";
import { date, naira } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Field, Loading, PageHeader, Table } from "../../components/ui";
import { ManagerOverview } from "../manager/Dashboard";
import { ManagerStatementView } from "../manager/Statements";
import { EARNING_LABEL, RecruitLink } from "../../components/ManagerBits";

interface Detail extends ManagerSummary {
  ledger: { id: number; type: string; amount: string | number; status: string; month: string; note: string | null; createdAt: string; Affiliate?: { first_name: string; last_name: string } | null; Tenant?: { name: string } | null }[];
  payouts: { id: number; amount: string | number; reference: string | null; note: string | null; paidAt: string; bank_name: string | null; account_number: string | null }[];
  months: { month: string; managed_revenue: string | number; summary: { earned: number; advance: number; recovered: number; advance_balance: number; awarded: string[] } }[];
  minPayout: number;
}

const lastMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const thisQuarter = () => {
  const d = new Date();
  return `${d.getFullYear()}-Q${Math.ceil((d.getMonth() + 1) / 3)}`;
};

export default function ManagerDetail() {
  const { id } = useParams();
  const base = `/platform-admin/managers/${id}`;
  const { data, error, loading, reload } = useApi<Detail>("admin", base);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");
  const pick = useApi<{ affiliates: { id: number; first_name: string; last_name: string; email: string; referral_code: string; status: string }[] }>("admin", `${base}/unassigned?q=${encodeURIComponent(q)}`);
  const [ending, setEnding] = useState<"normal" | "fraud" | null>(null);

  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ ok: true, text: ok });
      reload();
      pick.reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  if (error) return <ErrorNote message={error} />;
  if (loading && !data) return <Loading />;
  if (!data) return null;
  const m = data.manager;
  const ended = m.status === "ended";

  const closeMonth = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const month = String(new FormData(e.currentTarget).get("month"));
    run("close", () => api("admin", `${base}/close-month`, { method: "POST", body: { month } }), `Closed ${month}.`);
  };
  const quality = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run("quality", () => api("admin", `${base}/quality`, { method: "POST", body: { quarter: f.get("quarter"), criteria: f.getAll("criteria") } }), "Quality bonus awarded.");
  };
  const payout = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run("payout", () => api("admin", `${base}/payouts`, { method: "POST", body: { reference: f.get("reference"), note: f.get("note") } }), "Payout recorded and emailed.");
  };
  const owed = data.earnings.outstanding;
  const payoutReady = owed > 0 && owed >= data.minPayout && !!(m.bank_name && m.account_number && m.account_name);

  return (
    <>
      <Link to="/admin/managers" className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900"><ArrowLeft size={14} /> Managers</Link>
      <PageHeader
        title={`${m.first_name} ${m.last_name}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge status={ended ? "lapsed" : m.status === "active" ? "approved" : "suspended"} /> {m.email}
            {m.phone_number && ` · ${m.phone_number}`} · started {date(m.started_at)}
            {ended && ` · ended ${date(m.ended_at)} (${m.end_reason})`}
          </span>
        }
        action={
          !ended && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" loading={busy === "status"} onClick={() => run("status", () => api("admin", base, { method: "PATCH", body: { status: m.status === "active" ? "suspended" : "active" } }))}>
                {m.status === "active" ? "Put on hold" : "Reactivate"}
              </Button>
              <Button variant="secondary" onClick={() => setEnding("normal")}>End role</Button>
              <Button variant="danger" onClick={() => setEnding("fraud")}>End for fraud</Button>
            </div>
          )
        }
      />
      <div className="space-y-4">
        {msg && (msg.ok ? <div className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{msg.text}</div> : <ErrorNote message={msg.text} />)}
        {ending && (
          <Card>
            <p className="text-sm text-gray-700">
              {ending === "normal"
                ? "They keep earning for 6 months on businesses referred before today, plus bonuses already earned. Any advance balance is written off."
                : "Everything earned but not yet paid is cancelled, and nothing more is earned. Recover any advance balance separately."}
            </p>
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" onClick={() => setEnding(null)}>Cancel</Button>
              <Button variant={ending === "fraud" ? "danger" : "primary"} loading={busy === "end"} onClick={() => run("end", () => api("admin", `${base}/end`, { method: "POST", body: { reason: ending } })).then(() => setEnding(null))}>
                Confirm
              </Button>
            </div>
          </Card>
        )}
        {!ended && <RecruitLink link={m.recruit_link} code={m.code} />}

        <ManagerOverview data={data} admin />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardTitle>Assign an affiliate</CardTitle>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search unassigned affiliates by name, email or code" aria-label="Search affiliates" className="mb-3 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" />
            {!pick.data?.affiliates.length ? (
              <Empty>No unassigned affiliates match.</Empty>
            ) : (
              <ul className="divide-y divide-gray-50">
                {pick.data.affiliates.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                    <span>{a.first_name} {a.last_name} <span className="text-xs text-gray-500">· {a.email} · <span className="font-mono">{a.referral_code}</span></span></span>
                    <Button variant="secondary" className="px-2.5 py-1 text-xs" loading={busy === `as${a.id}`} onClick={() => run(`as${a.id}`, () => api("admin", `${base}/affiliates`, { method: "POST", body: { affiliateId: a.id } }))}>Assign</Button>
                  </li>
                ))}
              </ul>
            )}
            {data.affiliates.list.length > 0 && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-gray-600">Unassign someone</summary>
                <ul className="mt-2 divide-y divide-gray-50">
                  {data.affiliates.list.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2">
                      <span>{a.name}{a.recruited && <span className="ml-1 text-xs text-indigo-600">(recruited)</span>}</span>
                      <button type="button" className="text-xs text-red-600" onClick={() => run(`un${a.id}`, () => api("admin", `${base}/affiliates/${a.id}`, { method: "DELETE" }))}>Unassign</button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>

          <Card>
            <CardTitle>Month-end and bonuses</CardTitle>
            <form onSubmit={closeMonth} className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field label="Close a month" name="month" type="month" defaultValue={lastMonth()} hint="Settles milestones, activation bonuses and the advance. Runs nightly on its own." />
              <Button type="submit" variant="secondary" loading={busy === "close"}>Close month</Button>
            </form>
            <form onSubmit={quality} className="mt-4 space-y-2 border-t border-gray-50 pt-4">
              <Field label="Quality bonus for quarter" name="quarter" defaultValue={thisQuarter()} hint="e.g. 2026-Q4" />
              {data.terms.qualityCriteria.map((c) => (
                <label key={c.key} className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="criteria" value={c.key} className="mt-1" /> {c.label}
                </label>
              ))}
              <Button type="submit" variant="secondary" loading={busy === "quality"}>Award {naira(data.terms.qualityPerCriterion)} per tick</Button>
            </form>
            {!ended && (
              <label className="mt-4 flex items-center gap-2 border-t border-gray-50 pt-4 text-sm">
                <input type="checkbox" checked={m.advance_active} onChange={(e) => run("adv", () => api("admin", base, { method: "PATCH", body: { advance_active: e.target.checked } }))} />
                Monthly minimum ({naira(data.terms.advanceFloor)}) is on. Untick if the month-3 targets were missed.
              </label>
            )}
          </Card>
        </div>

        <Card>
          <CardTitle>Payout</CardTitle>
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <div className="text-gray-500">Pays to</div>
              {m.bank_name ? <div className="font-medium">{m.account_name} · {m.bank_name} · <span className="font-mono">{m.account_number}</span></div> : <div className="text-amber-700">No payout details added yet</div>}
            </div>
            <div>
              <div className="text-gray-500">Owed</div>
              <div className="font-semibold tabular-nums">{naira(owed)}</div>
              <div className="text-xs text-gray-500">Minimum payout {naira(data.minPayout)}; smaller balances roll over</div>
            </div>
          </div>
          <form onSubmit={payout} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Transfer reference" name="reference" placeholder="Bank transfer reference" />
            <Field label="Note" name="note" placeholder="Optional" />
            <Button type="submit" disabled={!payoutReady} loading={busy === "payout"}>Record {naira(owed)}</Button>
          </form>
        </Card>

        <Card>
          <CardTitle>Closed months</CardTitle>
          {!data.months.length ? (
            <Empty>No months closed yet.</Empty>
          ) : (
            <Table head={["Month", "Managed revenue", "Earned", "Advance top-up", "Repaid", "Advance balance", "Awarded"]}>
              {data.months.map((r) => (
                <tr key={r.month}>
                  <td className="py-2.5 pr-4 font-medium">{r.month}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.managed_revenue)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.summary?.earned)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.summary?.advance)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.summary?.recovered)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.summary?.advance_balance)}</td>
                  <td className="py-2.5 text-xs text-gray-600">{r.summary?.awarded?.join("; ") || "—"}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card>
          <CardTitle>Ledger (latest 50; the statements below have every line)</CardTitle>
          {!data.ledger.length ? (
            <Empty>Nothing yet.</Empty>
          ) : (
            <Table head={["Date", "Month", "What", "Affiliate · business", "Amount", "Status"]}>
              {data.ledger.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(l.createdAt)}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{l.month}</td>
                  <td className="py-2.5 pr-4">{EARNING_LABEL[l.type] ?? l.type}{l.note && <div className="text-xs text-gray-500">{l.note}</div>}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{[l.Affiliate && `${l.Affiliate.first_name} ${l.Affiliate.last_name}`, l.Tenant?.name].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(l.amount)}</td>
                  <td className="py-2.5"><Badge status={l.status} /></td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card>
          <CardTitle>Statements</CardTitle>
          <ManagerStatementView role="admin" base={`${base}/statements`} />
        </Card>
      </div>
    </>
  );
}
