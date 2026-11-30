import { useMemo, useState } from "react";
import { useApi } from "../../lib/useApi";
import type { PartnerCustomer } from "../../lib/types";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Card, Empty, ErrorNote, Loading, PageHeader, Table, cx } from "../../components/ui";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Paying" },
  { key: "registered", label: "Not paid yet" },
  { key: "lapsed", label: "Lapsed" },
] as const;

// The rate a customer's next payment earns, in words.
export function RateChip({ c }: { c: PartnerCustomer }) {
  if (c.rateNow === 0) return <span className="text-xs text-gray-500">Not earning</span>;
  const share = c.rateNow >= 0.3;
  return (
    <span className="whitespace-nowrap text-xs">
      <span className={cx("inline-flex rounded-full px-2 py-0.5 font-medium ring-1 ring-inset", share ? "bg-indigo-50 text-indigo-700 ring-indigo-200" : "bg-green-50 text-green-700 ring-green-200")}>
        {Math.round(c.rateNow * 100)}%
      </span>
      {share && c.shareEndsAt && <span className="ml-1.5 text-gray-500">until {date(c.shareEndsAt)}</span>}
      {!share && <span className="ml-1.5 text-gray-500">while they pay</span>}
    </span>
  );
}

export function CustomersTable({ customers }: { customers: PartnerCustomer[] }) {
  return (
    <Table head={["Business", "Signed up", "Plan", "Status", "Customer paid", "Net revenue", "Earning now", "You've earned"]}>
      {customers.map((c) => (
        <tr key={c.id}>
          <td className="py-2.5 pr-4 font-medium">{c.business}</td>
          <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(c.signedUpAt)}</td>
          <td className="py-2.5 pr-4 text-gray-600">{c.plan ? `${planName(c.plan)} · ${intervalName(c.interval)}` : "—"}</td>
          <td className="py-2.5 pr-4"><Badge status={c.status} /></td>
          <td className="py-2.5 pr-4 tabular-nums">{naira(c.paidTotal)}</td>
          <td className="py-2.5 pr-4 tabular-nums">{naira(c.netTotal)}</td>
          <td className="py-2.5 pr-4"><RateChip c={c} /></td>
          <td className="py-2.5 tabular-nums">
            <span className="font-semibold">{naira(c.earned)}</span>
            {c.earnedTail > 0 && <div className="text-xs text-gray-500">{naira(c.earnedShare)} at 30% · {naira(c.earnedTail)} at 10%</div>}
          </td>
        </tr>
      ))}
    </Table>
  );
}

export default function Customers() {
  const { data, error, loading } = useApi<{ customers: PartnerCustomer[] }>("affiliate", "/affiliates/referrals");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const rows = useMemo(() => (data?.customers ?? []).filter((c) => filter === "all" || c.status === filter), [data, filter]);

  return (
    <>
      <PageHeader title="Customers" subtitle="Businesses credited to you, and what each one earns you" />
      {error && <ErrorNote message={error} />}
      {loading ? (
        <Loading />
      ) : (
        <Card>
          <div className="tab-scroll mb-4 gap-2">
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
          {rows.length === 0 ? <Empty>No customers here yet.</Empty> : <CustomersTable customers={rows} />}
        </Card>
      )}
    </>
  );
}
