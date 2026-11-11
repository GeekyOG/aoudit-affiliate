import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { date, naira } from "../../lib/format";
import { Badge, Card, Empty, ErrorNote, Loading, PageHeader, Table, cx } from "../../components/ui";
import type { AffiliateRow } from "./types";
import { MilestoneBar } from "./bits";

const STATUSES = ["", "pending", "approved", "suspended", "rejected"];

export default function Affiliates() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [query, setQuery] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const qs = new URLSearchParams({ ...(status && { status }), ...(query && { q: query }) }).toString();
  const { data, error, loading } = useApi<{ affiliates: AffiliateRow[] }>("admin", `/platform-admin/affiliates${qs ? `?${qs}` : ""}`);

  return (
    <>
      <PageHeader title="Affiliates" subtitle="Every partner and how they're performing" />
      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <button
                key={s || "all"}
                type="button"
                aria-pressed={status === s}
                onClick={() => setParams(s ? { status: s } : {})}
                className={cx("rounded-full px-3 py-1 text-xs font-medium capitalize", status === s ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600")}
              >
                {s || "All"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-sm sm:w-64">
            <Search size={14} className="text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or code" aria-label="Search affiliates" className="min-w-0 flex-1 outline-none" />
          </label>
        </div>
        {error && <ErrorNote message={error} />}
        {loading && !data ? (
          <Loading />
        ) : !data?.affiliates.length ? (
          <Empty>No affiliates match.</Empty>
        ) : (
          <Table head={["Affiliate", "Status", "Joined", "Referred", "Paying", "Milestone progress", "Revenue", "Owed", "Paid out"]}>
            {data.affiliates.map((a) => (
              <tr key={a.id}>
                <td className="py-2.5 pr-4">
                  <Link to={`/admin/affiliates/${a.id}`} className="font-medium hover:text-indigo-600">{a.name}</Link>
                  <div className="text-xs text-gray-500">{a.email} · <span className="font-mono">{a.referral_code}</span></div>
                </td>
                <td className="py-2.5 pr-4"><Badge status={a.status} /></td>
                <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(a.createdAt)}</td>
                <td className="py-2.5 pr-4 tabular-nums">{a.registered}</td>
                <td className="py-2.5 pr-4 tabular-nums">{a.paying}</td>
                <td className="py-2.5 pr-4"><MilestoneBar m={a.milestone} compact /></td>
                <td className="py-2.5 pr-4 tabular-nums">{naira(a.referredRevenue)}</td>
                <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(a.earnings.outstanding)}</td>
                <td className="py-2.5 tabular-nums">{naira(a.earnings.paid)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
