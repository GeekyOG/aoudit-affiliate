import { useState } from "react";
import { useApi } from "../../lib/useApi";
import type { Commission, Payout } from "../../lib/types";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Loading, PageHeader, Table } from "../../components/ui";

export const commissionLabel = (c: Commission) =>
  ({
    milestone: `Milestone bonus #${c.milestone_number}`,
    adjustment: "Clawback (refund)",
    annual: "Annual commission (20%)",
    monthly: "Monthly commission (25%)",
    partner_share: "Revenue share (30%)",
    partner_tail: "Revenue share (10%)",
    buyout: "Buyout of the 10%",
  })[c.type];

const fromPayment = (c: Commission) => c.type === "monthly" || c.type === "annual" || c.type === "partner_share" || c.type === "partner_tail";

export default function Earnings() {
  const [page, setPage] = useState(1);
  const commissions = useApi<{ commissions: Commission[]; total: number; pageSize: number }>(
    "affiliate",
    `/affiliates/commissions?page=${page}&pageSize=25`
  );
  const payouts = useApi<{ payouts: Payout[] }>("affiliate", "/affiliates/payouts");
  const pages = commissions.data ? Math.max(1, Math.ceil(commissions.data.total / commissions.data.pageSize)) : 1;

  return (
    <>
      <PageHeader title="Earnings" subtitle="Every commission, bonus and payout" />
      <div className="space-y-4">
        <Card>
          <CardTitle>Commission ledger</CardTitle>
          {commissions.error && <ErrorNote message={commissions.error} />}
          {commissions.loading && !commissions.data ? (
            <Loading />
          ) : !commissions.data?.commissions.length ? (
            <Empty>No commissions yet. They appear as soon as a referred business pays.</Empty>
          ) : (
            <>
              <Table head={["Date", "Type", "Business", "From payment", "Amount", "Status"]}>
                {commissions.data.commissions.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 text-gray-600">{date(c.createdAt)}</td>
                    <td className="py-2.5 pr-4">
                      {commissionLabel(c)}
                      {c.note && <div className="text-xs text-gray-500">{c.note}</div>}
                    </td>
                    <td className="py-2.5 pr-4 text-gray-600">{c.Tenant?.name ?? "—"}</td>
                    <td className="py-2.5 pr-4 text-gray-600">
                      {c.SubscriptionPayment && fromPayment(c)
                        ? `${naira(c.SubscriptionPayment.amount)} · ${planName(c.SubscriptionPayment.plan)} ${intervalName(c.SubscriptionPayment.interval)}${c.net_amount != null ? ` · net ${naira(c.net_amount)}` : ""}`
                        : "—"}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(c.amount)}</td>
                    <td className="py-2.5"><Badge status={c.status} /></td>
                  </tr>
                ))}
              </Table>
              {pages > 1 && (
                <div className="mt-4 flex items-center justify-end gap-2 text-sm">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <span className="text-gray-500">Page {page} of {pages}</span>
                  <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              )}
            </>
          )}
        </Card>
        <Card>
          <CardTitle>Payouts</CardTitle>
          {payouts.error && <ErrorNote message={payouts.error} />}
          {payouts.loading ? (
            <Loading />
          ) : !payouts.data?.payouts.length ? (
            <Empty>No payouts yet.</Empty>
          ) : (
            <Table head={["Date", "Amount", "Paid to", "Reference"]}>
              {payouts.data.payouts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 text-gray-600">{date(p.paidAt)}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(p.amount)}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{p.bank_name} ····{p.account_number?.slice(-4)}</td>
                  <td className="py-2.5 font-mono text-xs text-gray-500">{p.reference ?? "—"}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
