import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import type { Role } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { ManagerStatement as Statement } from "../../lib/types";
import { date, naira, planName } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Loading, PageHeader, Table } from "../../components/ui";
import { EARNING_LABEL } from "../../components/ManagerBits";
import { monthName } from "../../components/StatementView";

// A manager's month: every payment they earned on, bonuses, the advance and
// payouts. Shared with the admin's view of a manager.
export function ManagerStatementView({ role, base }: { role: Role; base: string }) {
  const months = useApi<{ months: string[] }>(role, base);
  const [month, setMonth] = useState<string | null>(null);
  useEffect(() => {
    if (!month && months.data?.months.length) setMonth(months.data.months[0]);
  }, [month, months.data]);
  const st = useApi<Statement>(role, month ? `${base}/${month}` : null);
  if (months.error) return <ErrorNote message={months.error} />;
  if (months.loading || !months.data) return <Loading />;
  const s = st.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">Month</span>
          <select value={month ?? ""} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm">
            {months.data.months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
        </label>
        <Button variant="secondary" onClick={() => window.print()} disabled={!s}><Printer size={14} /> Print or save as PDF</Button>
      </div>
      {st.error && <ErrorNote message={st.error} />}
      {st.loading || !s ? (
        !st.error && <Loading />
      ) : (
        <>
          <Card>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">Statement for {monthName(s.month)}</h2>
              <span className="text-xs text-gray-500">{s.closed ? "Month closed" : "Month still open: bonuses and the advance are settled at month-end"}</span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
              {[
                ["Managed revenue", naira(s.managedRevenue)],
                ["Overrides", naira(s.totals.override + s.totals.second_year)],
                ["Bonuses", naira(s.totals.bonuses)],
                ["Advance (net)", naira(s.totals.advance)],
                ["Paid out this month", naira(s.totals.paidOut)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardTitle>Lines</CardTitle>
            {s.lines.length === 0 ? (
              <Empty>Nothing this month.</Empty>
            ) : (
              <Table head={["Date", "What", "Affiliate · business", "Payment", "Amount", "Status"]}>
                {s.lines.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(l.payment?.paidAt ?? l.createdAt)}</td>
                    <td className="py-2.5 pr-4">
                      {EARNING_LABEL[l.type] ?? l.type}
                      {l.note && <div className="text-xs text-gray-500">{l.note}</div>}
                    </td>
                    <td className="py-2.5 pr-4 text-gray-600">{[l.affiliate, l.business].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="py-2.5 pr-4 text-gray-600">{l.payment ? `${naira(l.payment.amount)} · ${planName(l.payment.plan)}` : "—"}</td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(l.amount)}</td>
                    <td className="py-2.5"><Badge status={l.status} /></td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          {s.payouts.length > 0 && (
            <Card>
              <CardTitle>Payouts</CardTitle>
              <Table head={["Date", "Amount", "Reference"]}>
                {s.payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 text-gray-600">{date(p.paidAt)}</td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(p.amount)}</td>
                    <td className="py-2.5 font-mono text-xs text-gray-500">{p.reference ?? "—"}</td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

export default function ManagerStatements() {
  return (
    <>
      <PageHeader title="Statements" subtitle="Each month: what you earned on, bonuses, the advance and payouts" />
      <ManagerStatementView role="manager" base="/managers/statements" />
    </>
  );
}
