import { useState } from "react";
import { Link } from "react-router-dom";
import { Ban, CalendarClock, Check, Copy, Hourglass } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useApi } from "../../lib/useApi";
import type { PartnerCustomer, PartnerSummary } from "../../lib/types";
import { date, naira } from "../../lib/format";
import { Badge, Card, CardTitle, Empty, ErrorNote, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import EarningsChart, { PARTNER_BARS } from "../../components/EarningsChart";
import PartnerTerms from "../../components/PartnerTerms";
import { RateChip } from "./Customers";

function LinkCard({ link, code }: { link: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <Card>
      <CardTitle>Your partner link</CardTitle>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input readOnly value={link} aria-label="Partner link" className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700" onFocus={(e) => e.target.select()} />
        <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Code <span className="font-mono font-semibold text-gray-900">{code}</span>. A visitor who arrives through your link keeps your code for 90 days, or a business can type it on the sign-up form.
      </p>
    </Card>
  );
}

// What stage the partnership is at: waiting for month 6, ended, or running.
function StageNote({ data }: { data: PartnerSummary }) {
  const t = data.terms;
  if (t.endedAt) {
    const breach = t.endReason === "breach";
    return (
      <Card className="flex items-start gap-3">
        <Ban size={20} className="text-red-600" />
        <div className="text-sm">
          <div className="font-semibold text-gray-900">Your partnership ended on {date(t.endedAt)}</div>
          <p className="mt-1 text-gray-600">
            {breach
              ? "No further revenue share is paid."
              : "You keep earning on the customers you brought in: 30% until each one's 36 months are up, then 10% for as long as they pay. New sign-ups are no longer credited to you."}
          </p>
        </div>
      </Card>
    );
  }
  if (new Date(t.shareStartsAt) > new Date()) {
    return (
      <Card className="flex items-start gap-3">
        <CalendarClock size={20} className="text-indigo-600" />
        <div className="text-sm">
          <div className="font-semibold text-gray-900">Revenue share starts on {date(t.shareStartsAt)}</div>
          <p className="mt-1 text-gray-600">Customers you bring in now still count: from that date you earn 30% of what each of them pays.</p>
        </div>
      </Card>
    );
  }
  return null;
}

function NotApproved({ status }: { status: string }) {
  const pending = status === "pending";
  return (
    <Card className="flex items-start gap-3">
      <div className={pending ? "text-amber-600" : "text-red-600"}>{pending ? <Hourglass size={20} /> : <Ban size={20} />}</div>
      <div className="text-sm">
        <div className="font-semibold text-gray-900">{pending ? "Your partnership is being set up" : "Your account is on hold"}</div>
        <p className="mt-1 text-gray-600">
          {pending
            ? "Your partner link will be ready as soon as it's approved. You can add your payout details in the meantime."
            : "Earnings are held until the review is complete. Contact aoudit for details."}
        </p>
      </div>
    </Card>
  );
}

export default function PartnerDashboard() {
  const { affiliate } = useAuth();
  const { data, error, loading } = useApi<PartnerSummary & { recentCustomers: PartnerCustomer[] }>("affiliate", "/affiliates/dashboard");
  if (!affiliate) return null;
  const active = affiliate.status === "approved" && !affiliate.partner_ended_at;

  return (
    <>
      <PageHeader title={`Welcome, ${affiliate.first_name}`} subtitle="Your growth partnership at a glance" />
      <div className="space-y-4">
        {active ? <LinkCard link={affiliate.referral_link} code={affiliate.referral_code} /> : affiliate.status !== "approved" && <NotApproved status={affiliate.status} />}
        {error && <ErrorNote message={error} />}
        {loading || !data ? (
          !error && <Loading />
        ) : (
          <>
            <StageNote data={data} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Total earned" value={naira(data.earnings.lifetime)} hint={`${naira(data.thisMonth)} this month`} />
              <Kpi
                label="Owed to you"
                value={naira(data.earnings.outstanding)}
                hint={
                  data.earnings.withheld > 0
                    ? `${naira(data.earnings.withheld)} held for review`
                    : data.earnings.outstanding > 0 && data.earnings.outstanding < data.terms.minPayout
                      ? `Rolls over until it reaches ${naira(data.terms.minPayout)}`
                      : "Paid by the 10th of each month"
                }
              />
              <Kpi label="Paid out" value={naira(data.earnings.paid)} hint={<Link to="/earnings" className="text-indigo-600">Payout history →</Link>} />
              <Kpi
                label="Paying customers"
                value={data.customers.active}
                hint={`${data.customers.atShareRate} at 30% · ${data.customers.atTailRate} at 10% · ${data.customers.registered} signed up`}
              />
            </div>
            <EarningsChart series={data.series} bars={PARTNER_BARS} title="Revenue share by month" />
            <Card>
              <CardTitle action={<Link to="/referrals" className="text-xs font-medium text-indigo-600">View all</Link>}>Recent customers</CardTitle>
              {data.recentCustomers.length === 0 ? (
                <Empty>No businesses have signed up through your link yet.</Empty>
              ) : (
                <Table head={["Business", "Signed up", "Status", "Earning now", "You've earned"]}>
                  {data.recentCustomers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-4 font-medium">{c.business}</td>
                      <td className="py-2.5 pr-4 text-gray-600">{date(c.signedUpAt)}</td>
                      <td className="py-2.5 pr-4"><Badge status={c.status} /></td>
                      <td className="py-2.5 pr-4"><RateChip c={c} /></td>
                      <td className="py-2.5 tabular-nums">{naira(c.earned)}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
            <div className="flex flex-wrap gap-3 text-sm">
              <Link to="/statements" className="font-medium text-indigo-600">See your monthly statements →</Link>
            </div>
            <PartnerTerms terms={data.terms} />
          </>
        )}
      </div>
    </>
  );
}
