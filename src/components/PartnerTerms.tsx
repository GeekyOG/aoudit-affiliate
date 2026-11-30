import type { PartnerTerms as Terms } from "../lib/types";
import { date, naira } from "../lib/format";
import { Card, CardTitle } from "./ui";

const pct = (n: number) => `${Math.round(n * 100)}%`;

// How a growth partner earns, with their own dates filled in.
export default function PartnerTerms({ terms }: { terms: Terms }) {
  const rows: [string, string][] = [
    ["Revenue share", `${pct(terms.shareRate)} of net revenue from each customer you bring in`],
    ["How long", `${terms.shareMonths} months from each customer's first payment`],
    ["After that", `${pct(terms.tailRate)} for as long as the customer keeps paying`],
    ["Starts", `On payments from ${date(terms.shareStartsAt)} (month 6 of the partnership)`],
    ["Net revenue", "What the customer pays, less VAT and the payment fee"],
    ["Payment", "By the 10th of each month, for the month before"],
    ["Minimum payout", `${naira(terms.minPayout)}; smaller balances roll over to the next month`],
    ["Refunds", "Your share of a refund comes off your next payment"],
  ];
  return (
    <Card>
      <CardTitle>How you earn</CardTitle>
      <dl className="grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-gray-50 py-2">
            <dt className="text-gray-600">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {terms.tailBoughtOutAt && (
        <p className="mt-3 text-xs text-gray-500">Your 10% was bought out on {date(terms.tailBoughtOutAt)}. The 30% on customers still in their first {terms.shareMonths} months carries on.</p>
      )}
    </Card>
  );
}
