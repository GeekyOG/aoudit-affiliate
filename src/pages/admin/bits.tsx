import { cx } from "../../components/ui";
import { date, intervalName, naira, planName } from "../../lib/format";
import type { BusinessPlan, BusinessRow } from "./types";
import type { Milestone } from "../../lib/types";

// What plan a business is on, as a chip with words (never colour alone).
export function PlanChip({ b }: { b: BusinessPlan }) {
  if (b.state === "none") {
    return <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-200">No plan</span>;
  }
  const lapsed = b.state === "lapsed";
  return (
    <span
      className={cx(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        lapsed ? "bg-amber-50 text-amber-700 ring-amber-200" : "bg-indigo-50 text-indigo-700 ring-indigo-200"
      )}
    >
      {planName(b.plan)}
      {lapsed ? " · lapsed" : ` · ${intervalName(b.interval)}`}
    </span>
  );
}

// "Renews 3 Dec 2026", "Ends 3 Dec 2026", "Lapsed 3 Dec 2026".
export function PlanTiming({ b }: { b: BusinessPlan }) {
  if (b.state === "none" || !b.periodEnd) return <span className="text-gray-400">—</span>;
  const when = date(b.periodEnd);
  if (b.state === "lapsed") return <span className="text-amber-700">Lapsed {when}</span>;
  if (b.subscriptionStatus === "cancelled") return <span className="text-gray-600">Ends {when}</span>;
  if (b.subscriptionStatus === "past_due") return <span className="text-red-600">Payment due · {when}</span>;
  return <span className="text-gray-600">{b.autoRenews ? "Renews" : "Paid to"} {when}</span>;
}

export const TENANT_STATUS: Record<string, string> = {
  active: "Live",
  provisioning: "Setting up",
  suspended: "Suspended",
};

// Progress toward the affiliate's next milestone bonus.
export function MilestoneBar({ m, compact }: { m: Milestone; compact?: boolean }) {
  const pct = Math.max(0, Math.min(100, ((m.qualifyingRevenue - m.reached * m.step) / m.step) * 100));
  return (
    <div className={compact ? "w-40" : ""}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="tabular-nums text-gray-900">
          {naira(m.qualifyingRevenue)} <span className="text-gray-400">/ {naira(m.nextTarget)}</span>
        </span>
        <span className="tabular-nums text-gray-500">{Math.round(pct)}%</span>
      </div>
      <div
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-label="Progress to next milestone"
      >
        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
      </div>
      {!compact && (
        <div className="mt-1 text-[11px] text-gray-500">
          {m.reached} milestone{m.reached === 1 ? "" : "s"} reached · {naira(m.toNext)} to the next
        </div>
      )}
    </div>
  );
}

// The owner's email and phone, then the business's own (from its Settings)
// where they differ. Compact, for the Businesses table.
export function ContactLines({ b }: { b: BusinessRow }) {
  const email = b.ownerEmail;
  const phone = b.ownerPhone;
  const otherEmail = b.businessEmail && b.businessEmail !== email ? b.businessEmail : null;
  const otherPhone = b.businessPhone && b.businessPhone !== phone ? b.businessPhone : null;
  if (!email && !phone && !otherEmail && !otherPhone) return <span className="text-gray-400">—</span>;
  const link = "text-gray-700 hover:text-indigo-600";
  return (
    <div className="space-y-0.5">
      {email && <a href={`mailto:${email}`} className={cx(link, "block break-all")}>{email}</a>}
      {phone && <a href={`tel:${phone}`} className={cx(link, "block whitespace-nowrap")}>{phone}</a>}
      {(otherEmail || otherPhone) && (
        <div className="text-gray-500">
          Business: {[otherPhone, otherEmail].filter(Boolean).join(" · ")}
        </div>
      )}
    </div>
  );
}

// "Growth partner" / "Affiliate", with the partnership's state.
export function KindChip({ kind, ended }: { kind: "affiliate" | "partner"; ended?: string | null }) {
  if (kind !== "partner") return <span className="text-xs text-gray-500">Affiliate</span>;
  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-fuchsia-50 px-2 py-0.5 text-xs font-medium text-fuchsia-700 ring-1 ring-inset ring-fuchsia-200">
      Growth partner{ended ? " · ended" : ""}
    </span>
  );
}
