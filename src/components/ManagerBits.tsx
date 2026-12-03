import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { ManagedAffiliate, MilestoneStep } from "../lib/types";
import { date, naira } from "../lib/format";
import { Card, CardTitle, cx } from "./ui";

// Pieces shared by the manager's dashboard and the admin's view of a manager.

export function RecruitLink({ link, code }: { link: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <Card>
      <CardTitle>Your recruitment link</CardTitle>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input readOnly value={link} aria-label="Recruitment link" className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700" onFocus={(e) => e.target.select()} />
        <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Code <span className="font-mono font-semibold text-gray-900">{code}</span>. Affiliates who apply through this link are yours, and earn you the activation bonus.
      </p>
    </Card>
  );
}

// A milestone ladder: each step, whether it's earned, and progress to the next.
export function MilestoneLadder({
  title,
  steps,
  value,
  format,
  hint,
}: {
  title: string;
  steps: MilestoneStep[];
  value: number;
  format: (n: number) => string;
  hint: string;
}) {
  const next = steps.find((s) => !s.earned);
  const prevLevel = [...steps].reverse().find((s) => s.earned)?.level ?? 0;
  const pct = next ? Math.max(0, Math.min(100, ((value - prevLevel) / (next.level - prevLevel)) * 100)) : 100;
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {next ? (
        <>
          <div className="flex items-baseline justify-between text-sm">
            <span className="tabular-nums text-gray-900">
              {format(value)} <span className="text-gray-400">/ {format(next.level)}</span>
            </span>
            <span className="text-xs text-gray-500">Next: {naira(next.bonus)} bonus</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={`${title} progress`}>
            <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
          </div>
        </>
      ) : (
        <p className="text-sm font-medium text-green-700">Every milestone reached.</p>
      )}
      <ul className="mt-4 space-y-1.5">
        {steps.map((s) => (
          <li key={s.level} className="flex items-center justify-between text-sm">
            <span className={cx("flex items-center gap-2", s.earned ? "text-gray-900" : "text-gray-500")}>
              <span className={cx("flex h-4 w-4 items-center justify-center rounded-full text-[10px]", s.earned ? "bg-green-600 text-white" : "border border-gray-300")}>
                {s.earned ? "✓" : ""}
              </span>
              {format(s.level)}
            </span>
            <span className="flex items-center gap-2">
              {s.reached && !s.earned && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">Due at month-end</span>
              )}
              <span className={cx("tabular-nums", s.earned ? "font-semibold text-green-700" : "text-gray-500")}>{naira(s.bonus)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-gray-500">{hint}</p>
    </Card>
  );
}

export function ActivationChip({ a, threshold }: { a: ManagedAffiliate; threshold: number }) {
  if (!a.activation) return <span className="text-xs text-gray-400">Assigned</span>;
  const s = a.activation;
  const tone =
    s.state === "earned" || s.state === "due"
      ? "bg-green-50 text-green-700 ring-green-200"
      : s.state === "missed"
        ? "bg-gray-100 text-gray-500 ring-gray-200"
        : "bg-amber-50 text-amber-700 ring-amber-200";
  const text =
    s.state === "earned"
      ? "Bonus earned"
      : s.state === "due"
        ? "Bonus at month-end"
        : s.state === "missed"
          ? "Window passed"
          : s.state === "not_approved"
            ? "Not approved yet"
            : `${naira(s.progress)} / ${naira(threshold)}${s.until ? ` by ${date(s.until)}` : ""}`;
  return <span className={cx("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tone)}>{text}</span>;
}

export const EARNING_LABEL: Record<string, string> = {
  override: "10% override",
  second_year: "5% second year",
  activation: "Activation bonus",
  quality: "Quality bonus",
  milestone: "Milestone bonus",
  advance: "Advance top-up",
  advance_recovery: "Advance repaid",
  adjustment: "Clawback (refund)",
};
