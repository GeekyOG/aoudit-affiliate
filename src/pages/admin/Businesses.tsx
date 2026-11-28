import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { useApi } from "../../lib/useApi";
import { date, naira } from "../../lib/format";
import { Card, Empty, ErrorNote, Loading, PageHeader, Table, cx } from "../../components/ui";
import { ContactLines, PlanChip, PlanTiming, TENANT_STATUS } from "./bits";
import type { BusinessRow } from "./types";

// Every business registered on the platform and the plan it's on.
export default function Businesses() {
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") ?? "";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [query, setQuery] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Load everything once (filtered only by search) so the chip counts stay
  // accurate; plan/state chips filter on the client.
  const qs = query ? `?q=${encodeURIComponent(query)}` : "";
  const { data, error, loading } = useApi<{ businesses: BusinessRow[]; plans: { key: string; name: string }[] }>(
    "admin",
    `/platform-admin/businesses${qs}`
  );

  const all = data?.businesses ?? [];
  const chips = useMemo(() => {
    const list: { key: string; label: string; match: (b: BusinessRow) => boolean }[] = [
      { key: "", label: "All", match: () => true },
      ...(data?.plans ?? []).map((p) => ({
        key: `plan:${p.key}`,
        label: p.name,
        match: (b: BusinessRow) => b.state === "active" && b.plan === p.key,
      })),
      { key: "lapsed", label: "Lapsed", match: (b) => b.state === "lapsed" },
      { key: "none", label: "No plan", match: (b) => b.state === "none" },
      { key: "suspended", label: "Suspended", match: (b) => b.status === "suspended" },
      { key: "referred", label: "Referred", match: (b) => !!b.affiliate },
    ];
    return list.map((c) => ({ ...c, count: all.filter(c.match).length }));
  }, [all, data?.plans]);

  const active = chips.find((c) => c.key === filter) ?? chips[0];
  const rows = all.filter(active.match);

  return (
    <>
      <PageHeader title="Businesses" subtitle="Every registered business and the plan it's on" />
      <Card>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="tab-scroll gap-2">
            {chips.map((c) => (
              <button
                key={c.key || "all"}
                type="button"
                aria-pressed={active.key === c.key}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  if (c.key) next.set("filter", c.key);
                  else next.delete("filter");
                  setParams(next);
                }}
                className={cx(
                  "rounded-full px-3 py-1 text-xs font-medium",
                  active.key === c.key ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600"
                )}
              >
                {c.label} <span className="tabular-nums opacity-70">{c.count}</span>
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-sm lg:w-72">
            <Search size={14} className="text-gray-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, subdomain, email or phone"
              aria-label="Search businesses"
              className="min-w-0 flex-1 outline-none"
            />
          </label>
        </div>
        {error && <ErrorNote message={error} />}
        {loading && !data ? (
          <Loading />
        ) : !rows.length ? (
          <Empty>No businesses match.</Empty>
        ) : (
          <Table head={["Business", "Contact", "Plan", "Subscription", "Status", "Registered", "Referred by", "Total paid"]}>
            {rows.map((b) => (
              <tr key={b.id}>
                <td className="py-2.5 pr-4">
                  <Link to={`/admin/businesses/${b.id}`} className="font-medium hover:text-indigo-600">
                    {b.name}
                  </Link>
                  <div className="font-mono text-xs text-gray-500">{b.subdomain}</div>
                </td>
                <td className="py-2.5 pr-4 text-xs">
                  <ContactLines b={b} />
                </td>
                <td className="whitespace-nowrap py-2.5 pr-4"><PlanChip b={b} /></td>
                <td className="whitespace-nowrap py-2.5 pr-4 text-xs"><PlanTiming b={b} /></td>
                <td className={`whitespace-nowrap py-2.5 pr-4 ${b.status === "suspended" ? "font-medium text-red-600" : "text-gray-600"}`}>{TENANT_STATUS[b.status] ?? b.status}</td>
                <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(b.createdAt)}</td>
                <td className="whitespace-nowrap py-2.5 pr-4">
                  {b.affiliate ? (
                    <Link to={`/admin/affiliates/${b.affiliate.id}`} className="hover:text-indigo-600">
                      {b.affiliate.name}
                    </Link>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap py-2.5 font-semibold tabular-nums">{naira(b.totalPaid)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
