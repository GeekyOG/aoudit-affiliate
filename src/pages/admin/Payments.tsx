import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Button, Card, Empty, ErrorNote, Loading, PageHeader, Table, cx } from "../../components/ui";

interface PaymentRow {
  id: number;
  reference: string;
  plan: string;
  interval: "monthly" | "annual";
  amount: string;
  status: "paid" | "refunded";
  first_annual: boolean;
  full_upfront: boolean;
  paidAt: string;
  Tenant: { name: string; subdomain: string } | null;
  Affiliate: { id: number; first_name: string; last_name: string; referral_code: string } | null;
}

export default function Payments() {
  const [affiliated, setAffiliated] = useState(true);
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { data, error, loading, reload } = useApi<{ payments: PaymentRow[]; total: number; pageSize: number }>(
    "admin",
    `/platform-admin/payments?page=${page}${affiliated ? "&affiliated=true" : ""}`
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const refund = async (p: PaymentRow) => {
    setBusy(p.id);
    setActionError(null);
    try {
      await api("admin", `/platform-admin/payments/${p.id}/refund`, { method: "POST" });
      setConfirm(null);
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader title="Subscription payments" subtitle="The payments every commission is calculated from" />
      <Card>
        <div className="mb-4 flex gap-2">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={affiliated === v}
              onClick={() => { setAffiliated(v); setPage(1); }}
              className={cx("rounded-full px-3 py-1 text-xs font-medium", affiliated === v ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600")}
            >
              {v ? "Referred businesses" : "All businesses"}
            </button>
          ))}
        </div>
        {(error || actionError) && <ErrorNote message={(error || actionError)!} />}
        {loading && !data ? (
          <Loading />
        ) : !data?.payments.length ? (
          <Empty>No payments yet.</Empty>
        ) : (
          <>
            <Table head={["Date", "Business", "Plan", "Amount", "Affiliate", "Status", ""]}>
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(p.paidAt)}</td>
                  <td className="py-2.5 pr-4">
                    <div className="font-medium">{p.Tenant?.name ?? "—"}</div>
                    <div className="font-mono text-xs text-gray-500">{p.reference}</div>
                  </td>
                  <td className="py-2.5 pr-4 text-gray-600">
                    {planName(p.plan)} · {intervalName(p.interval)}
                    {p.first_annual && p.full_upfront && <div className="text-xs text-gray-500">First annual, full upfront</div>}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(p.amount)}</td>
                  <td className="py-2.5 pr-4">
                    {p.Affiliate ? (
                      <Link to={`/admin/affiliates/${p.Affiliate.id}`} className="hover:text-indigo-600">
                        {p.Affiliate.first_name} {p.Affiliate.last_name}
                      </Link>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4"><Badge status={p.status} /></td>
                  <td className="whitespace-nowrap py-2.5 text-right">
                    {p.status === "paid" &&
                      (confirm === p.id ? (
                        <span className="inline-flex gap-1">
                          <Button variant="secondary" className="px-2.5 py-1 text-xs" onClick={() => setConfirm(null)}>Cancel</Button>
                          <Button variant="danger" className="px-2.5 py-1 text-xs" loading={busy === p.id} onClick={() => refund(p)}>Confirm refund</Button>
                        </span>
                      ) : (
                        <Button variant="secondary" className="px-2.5 py-1 text-xs" onClick={() => setConfirm(p.id)}>Mark refunded</Button>
                      ))}
                  </td>
                </tr>
              ))}
            </Table>
            <p className="mt-3 text-xs text-gray-500">
              Refunds made through Paystack are recorded automatically. Use “Mark refunded” only for refunds made some other way — it reverses the related commission or milestone.
            </p>
            {pages > 1 && (
              <div className="mt-4 flex items-center justify-end gap-2 text-sm">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>Previous</Button>
                <span className="text-gray-500">Page {page} of {pages}</span>
                <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((x) => x + 1)}>Next</Button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
