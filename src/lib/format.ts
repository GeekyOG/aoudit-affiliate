export const naira = (value: number | string | null | undefined) => {
  const n = Number(value) || 0;
  const sign = n < 0 ? "−" : "";
  return `${sign}₦${Math.abs(n).toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
};

export const compactNaira = (value: number) => {
  const n = Math.abs(value);
  if (n >= 1_000_000) return `₦${Number((value / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1))}m`;
  if (n >= 1_000) return `₦${Math.round(value / 1_000)}k`;
  return `₦${value}`;
};

export const date = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "short" });
};

export const planName = (plan: string | null) =>
  plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : "—";

export const intervalName = (interval: string | null) =>
  interval === "annual" ? "Yearly" : interval === "monthly" ? "Monthly" : "—";
