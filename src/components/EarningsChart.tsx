import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SeriesPoint } from "../lib/types";
import { compactNaira, monthLabel, naira } from "../lib/format";
import { Card, CardTitle, cx } from "./ui";

// Commission earned per month, split into the programme's three earning
// types. Stacked bars on one axis; legend + table view so identity is
// never color alone.
// Validated categorical slots 1–3, in order.
const SERIES = [
  { key: "monthly", label: "Monthly commission", color: "#2a78d6" },
  { key: "annual", label: "Annual commission", color: "#1baf7a" },
  { key: "milestone", label: "Milestone bonus", color: "#eb6834" },
] as const;

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { payload: SeriesPoint }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-gray-900">{label && monthLabel(label)}</div>
      {SERIES.map((s) => (
        <div key={s.key} className="flex items-center justify-between gap-4 text-gray-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
          <span className="font-medium tabular-nums text-gray-900">{naira(p[s.key])}</span>
        </div>
      ))}
    </div>
  );
}

export default function EarningsChart({ series, title = "Earnings by month" }: { series: SeriesPoint[]; title?: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const total = (p: SeriesPoint) => p.monthly + p.annual + p.milestone;
  const empty = series.every((p) => total(p) === 0);
  return (
    <Card>
      <CardTitle
        action={
          <div className="flex rounded-lg border border-gray-200 p-0.5 text-xs" role="group" aria-label="View">
            {(["chart", "table"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cx("rounded-md px-2 py-1 capitalize", view === v ? "bg-gray-900 text-white" : "text-gray-600")}
              >
                {v}
              </button>
            ))}
          </div>
        }
      >
        {title}
      </CardTitle>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-gray-600">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      {view === "chart" ? (
        <div className="relative h-64">
          {empty && (
            <div className="absolute inset-0 z-10 flex items-center justify-center text-sm text-gray-500">
              No earnings in the last 12 months yet
            </div>
          )}
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke="#f0efec" />
              <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#52514e" }} />
              <YAxis domain={[0, (max: number) => Math.max(max, 10000)]} tickFormatter={compactNaira} tickLine={false} axisLine={false} width={52} tick={{ fontSize: 12, fill: "#52514e" }} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
              {/* 2px surface gap between stacked segments */}
              {SERIES.map((s, i) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  stackId="e"
                  fill={s.color}
                  stroke="#fff"
                  strokeWidth={2}
                  radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : undefined}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500">
                <th className="py-1.5 font-medium">Month</th>
                <th className="py-1.5 text-right font-medium">Monthly</th>
                <th className="py-1.5 text-right font-medium">Annual</th>
                <th className="py-1.5 text-right font-medium">Milestone</th>
                <th className="py-1.5 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 tabular-nums">
              {[...series].reverse().map((p) => (
                <tr key={p.month}>
                  <td className="py-1.5 text-gray-700">{monthLabel(p.month)} {p.month.slice(0, 4)}</td>
                  <td className="py-1.5 text-right">{naira(p.monthly)}</td>
                  <td className="py-1.5 text-right">{naira(p.annual)}</td>
                  <td className="py-1.5 text-right">{naira(p.milestone)}</td>
                  <td className="py-1.5 text-right font-semibold">{naira(total(p))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
