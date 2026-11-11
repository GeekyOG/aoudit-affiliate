import { useMemo, useState } from "react";
import { useApi } from "../../lib/useApi";
import type { Referral } from "../../lib/types";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Card, Empty, ErrorNote, Loading, PageHeader, Table, cx } from "../../components/ui";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "registered", label: "Not paid yet" },
  { key: "lapsed", label: "Lapsed" },
] as const;

export default function Referrals() {
  const { data, error, loading } = useApi<{ referrals: Referral[] }>("affiliate", "/affiliates/referrals");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const rows = useMemo(
    () => (data?.referrals ?? []).filter((r) => filter === "all" || r.status === filter),
    [data, filter]
  );

  return (
    <>
      <PageHeader title="Referrals" subtitle="Businesses that signed up through your link" />
      {error && <ErrorNote message={error} />}
      {loading ? (
        <Loading />
      ) : (
        <Card>
          <div className="mb-4 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={cx("rounded-full px-3 py-1 text-xs font-medium", filter === f.key ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600")}
              >
                {f.label}
              </button>
            ))}
          </div>
          {rows.length === 0 ? (
            <Empty>No referrals here yet.</Empty>
          ) : (
            <Table head={["Business", "Signed up", "Plan", "Status", "Payments", "Commission", "Milestone credit", "Earning until"]}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-4 font-medium">{r.business}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{date(r.signedUpAt)}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{r.plan ? `${planName(r.plan)} · ${intervalName(r.interval)}` : "—"}</td>
                  <td className="py-2.5 pr-4"><Badge status={r.status} /></td>
                  <td className="py-2.5 pr-4 tabular-nums">{r.paymentsCount}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.commissionEarned)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(r.milestoneCredit)}</td>
                  <td className="whitespace-nowrap py-2.5 text-gray-600">
                    {r.interval === "annual"
                      ? "—"
                      : r.commissionEndsAt
                        ? new Date(r.commissionEndsAt) > new Date() ? date(r.commissionEndsAt) : "Ended"
                        : "—"}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
    </>
  );
}
