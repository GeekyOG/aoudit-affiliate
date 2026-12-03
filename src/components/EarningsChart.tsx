import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ManagerSeriesPoint, PartnerSeriesPoint, SeriesPoint } from "../lib/types";
import { compactNaira, monthLabel, naira } from "../lib/format";
import { Card, CardTitle, cx } from "./ui";

// Commission earned per month, split into the programme's three earning
// types (or a growth partner's 30%, 10% and buyout — PARTNER_BARS). Stacked bars on one axis; legend + table view so identity is
// never color alone.
// Validated categorical slots 1–3, in order.
type Point = { month: string; [key: string]: number | string };
type Bars = readonly { key: string; label: string; short: string; color: string }[];

export const AFFILIATE_BARS: Bars = [
  { key: "monthly", label: "Monthly commission", short: "Monthly", color: "#2a78d6" },
  { key: "annual", label: "Annual commission", short: "Annual", color: "#1baf7a" },
  { key: "milestone", label: "Milestone bonus", short: "Milestone", color: "#eb6834" },
];

// A Programme Manager's override, second-year override, bonuses and advance.
export const MANAGER_BARS: Bars = [
  { key: "override", label: "10% override", short: "10%", color: "#2a78d6" },
  { key: "second_year", label: "5% second year", short: "5%", color: "#1baf7a" },
  { key: "bonuses", label: "Bonuses and milestones", short: "Bonuses", color: "#eb6834" },
  { key: "advance", label: "Advance (net of repayments)", short: "Advance", color: "#9a8fbf" },
];

// A growth partner's 30%, 10% and buyout.
export const PARTNER_BARS: Bars = [
  { key: "share", label: "30% revenue share", short: "30%", color: "#2a78d6" },
  { key: "tail", label: "10% after 36 months", short: "10%", color: "#1baf7a" },
  { key: "buyout", label: "Buyout of the 10%", short: "Buyout", color: "#eb6834" },
];

const val = (p: Point, key: string) => Number(p[key]) || 0;

function ChartTooltip({ active, payload, label, bars }: { active?: boolean; payload?: { payload: Point }[]; label?: string; bars: Bars }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-gray-900">{label && monthLabel(label)}</div>
      {bars.map((s) => (
        <div key={s.key} className="flex items-center justify-between gap-4 text-gray-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
          <span className="font-medium tabular-nums text-gray-900">{naira(val(p, s.key))}</span>
        </div>
      ))}
    </div>
  );
}

export default function EarningsChart({
  series,
  title = "Earnings by month",
  bars = AFFILIATE_BARS,
}: {
  series: SeriesPoint[] | PartnerSeriesPoint[] | ManagerSeriesPoint[];
  title?: string;
  bars?: Bars;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const points = series as unknown as Point[];
  const total = (p: Point) => bars.reduce((acc, b) => acc + val(p, b.key), 0);
  const empty = points.every((p) => total(p) === 0);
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
        {bars.map((s) => (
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
            <BarChart data={points} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke="#f0efec" />
              <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#52514e" }} />
              <YAxis domain={[0, (max: number) => Math.max(max, 10000)]} tickFormatter={compactNaira} tickLine={false} axisLine={false} width={52} tick={{ fontSize: 12, fill: "#52514e" }} />
              <Tooltip content={<ChartTooltip bars={bars} />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
              {/* 2px surface gap between stacked segments */}
              {bars.map((s, i) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  stackId="e"
                  fill={s.color}
                  stroke="#fff"
                  strokeWidth={2}
                  radius={i === bars.length - 1 ? [4, 4, 0, 0] : undefined}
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
                {bars.map((b) => (
                  <th key={b.key} className="py-1.5 text-right font-medium">{b.short}</th>
                ))}
                <th className="py-1.5 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 tabular-nums">
              {[...points].reverse().map((p) => (
                <tr key={p.month}>
                  <td className="py-1.5 text-gray-700">{monthLabel(p.month)} {p.month.slice(0, 4)}</td>
                  {bars.map((b) => (
                    <td key={b.key} className="py-1.5 text-right">{naira(val(p, b.key))}</td>
                  ))}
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
