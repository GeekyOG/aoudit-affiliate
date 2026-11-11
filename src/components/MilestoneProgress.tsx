import { CheckCircle2, Circle } from "lucide-react";
import type { Milestone } from "../lib/types";
import { compactNaira, naira } from "../lib/format";
import { Card, CardTitle, cx } from "./ui";

// Progress toward the next milestone bonus — every ₦300,000 of referred
// businesses' subscription payments — and the milestone ladder.
export default function MilestoneProgress({ milestone }: { milestone: Milestone }) {
  const { qualifyingRevenue, qualifyingBusinesses, step, nextTarget, toNext, bonus, reached } = milestone;
  const pct = Math.min(100, ((qualifyingRevenue - reached * step) / step) * 100);
  return (
    <Card>
      <CardTitle>Milestone bonus</CardTitle>
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-2xl font-bold tabular-nums">
          {naira(qualifyingRevenue)}
          <span className="text-sm font-medium text-gray-400"> / {naira(nextTarget)}</span>
        </div>
        <div className="text-right text-xs text-gray-500">
          {naira(toNext)} more to unlock
          <div className="font-semibold text-gray-900">{naira(bonus)}</div>
        </div>
      </div>
      <div
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-label="Progress to the next milestone bonus"
      >
        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Subscription payments from {qualifyingBusinesses} referred business{qualifyingBusinesses === 1 ? "" : "es"}: monthly
        payments in their first 12 months and first annual subscriptions. Every {naira(step)} earns {naira(bonus)}.
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {milestone.ladder.map((rung) => (
          <li key={rung.target} className={cx("flex items-center gap-1.5 whitespace-nowrap", rung.reached ? "text-gray-900" : "text-gray-500")}>
            {rung.reached ? <CheckCircle2 size={14} className="text-green-600" /> : <Circle size={14} className="text-gray-300" />}
            <span className="tabular-nums">{compactNaira(rung.target)}</span>
            <span className="text-xs">→ {naira(rung.reward)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
