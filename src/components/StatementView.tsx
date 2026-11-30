import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import type { Role } from "../lib/api";
import { useApi } from "../lib/useApi";
import type { Statement, StatementPhase } from "../lib/types";
import { date, intervalName, naira, planName } from "../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Loading, Table } from "./ui";

// A growth partner's monthly statement: every payment their customers made
// in the month, its net revenue and the partner's share. The partner sees it
// at /statements, the admin on the partner's page — same numbers.

const PHASE: Record<StatementPhase, string> = {
  share: "30%",
  tail: "10%",
  before_start: "Before month 6",
  bought_out: "10% bought out",
  ended: "Partnership ended",
  refunded: "Refunded",
  none: "—",
};

export const monthName = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

export default function StatementView({ role, base }: { role: Role; base: string }) {
  const months = useApi<{ months: string[] }>(role, base);
  const [month, setMonth] = useState<string | null>(null);
  useEffect(() => {
    if (!month && months.data?.months.length) setMonth(months.data.months[0]);
  }, [month, months.data]);
  const st = useApi<Statement>(role, month ? `${base}/${month}` : null);

  if (months.error) return <ErrorNote message={months.error} />;
  if (months.loading || !months.data) return <Loading />;
  if (!months.data.months.length) return <Empty>No statements yet.</Empty>;

  const s = st.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">Month</span>
          <select
            value={month ?? ""}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm"
          >
            {months.data.months.map((m) => (
              <option key={m} value={m}>{monthName(m)}</option>
            ))}
          </select>
        </label>
        <Button variant="secondary" onClick={() => window.print()} disabled={!s}>
          <Printer size={14} /> Print or save as PDF
        </Button>
      </div>
      {st.error && <ErrorNote message={st.error} />}
      {st.loading || !s ? (
        !st.error && <Loading />
      ) : (
        <>
          <Card>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Statement for {monthName(s.month)}</h2>
                <p className="text-sm text-gray-500">
                  {s.partner.name} · <span className="font-mono">{s.partner.referral_code}</span>
                  {s.terms.startedAt && ` · partner since ${date(s.terms.startedAt)}`}
                </p>
              </div>
              <p className="text-xs text-gray-500">Revenue share applies from {date(s.terms.shareStartsAt)}</p>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              {[
                ["Customers paid", naira(s.totals.collected)],
                ["Net revenue", naira(s.totals.net)],
                ["Your revenue share", naira(s.totals.share)],
                ["Paid out this month", naira(s.totals.paidOut)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="text-lg font-semibold tabular-nums text-gray-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardTitle>Payments from your customers</CardTitle>
            {s.lines.length === 0 ? (
              <Empty>None of your customers paid this month.</Empty>
            ) : (
              <Table head={["Date", "Business", "Plan", "Paid", "Net revenue", "Rate", "Your share", "Status"]}>
                {s.lines.map((l) => (
                  <tr key={l.paymentId}>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(l.paidAt)}</td>
                    <td className="py-2.5 pr-4 font-medium">{l.business}</td>
                    <td className="py-2.5 pr-4 text-gray-600">{planName(l.plan)} · {intervalName(l.interval)}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{naira(l.amount)}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{naira(l.net)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{PHASE[l.phase]}</td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(l.share)}</td>
                    <td className="py-2.5">{l.commissionStatus ? <Badge status={l.commissionStatus} /> : l.status === "refunded" ? <Badge status="refunded" /> : "—"}</td>
                  </tr>
                ))}
              </Table>
            )}
            <p className="mt-3 text-xs text-gray-500">
              Net revenue is what the customer paid, less VAT and the payment fee. Refunds come off your next payment.
            </p>
          </Card>
          {(s.other.length > 0 || s.payouts.length > 0) && (
            <Card>
              <CardTitle>Other entries</CardTitle>
              <Table head={["Date", "Entry", "Amount"]}>
                {s.other.map((o) => (
                  <tr key={`o${o.id}`}>
                    <td className="py-2.5 pr-4 text-gray-600">{date(o.createdAt)}</td>
                    <td className="py-2.5 pr-4">
                      {o.type === "buyout" ? "Buyout of the 10%" : "Clawback (refund)"}
                      {o.note && <div className="text-xs text-gray-500">{o.note}</div>}
                    </td>
                    <td className="py-2.5 font-semibold tabular-nums">{naira(o.amount)}</td>
                  </tr>
                ))}
                {s.payouts.map((p) => (
                  <tr key={`p${p.id}`}>
                    <td className="py-2.5 pr-4 text-gray-600">{date(p.paidAt)}</td>
                    <td className="py-2.5 pr-4">
                      Payout to you{p.reference && <span className="ml-1 font-mono text-xs text-gray-500">{p.reference}</span>}
                    </td>
                    <td className="py-2.5 font-semibold tabular-nums">{naira(p.amount)}</td>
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
