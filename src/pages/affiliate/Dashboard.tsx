import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Hourglass, Ban } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useApi } from "../../lib/useApi";
import type { Referral, Summary } from "../../lib/types";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Card, CardTitle, Empty, ErrorNote, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import EarningsChart from "../../components/EarningsChart";
import MilestoneProgress from "../../components/MilestoneProgress";

function ReferralLink({ link, code }: { link: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <Card>
      <CardTitle>Your referral link</CardTitle>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input readOnly value={link} aria-label="Referral link" className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700" onFocus={(e) => e.target.select()} />
        <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Referral code <span className="font-mono font-semibold text-gray-900">{code}</span>. Businesses must sign up through this link to be credited to you.
      </p>
    </Card>
  );
}

function NotApproved({ status }: { status: string }) {
  const pending = status === "pending";
  return (
    <Card className="flex items-start gap-3">
      <div className={pending ? "text-amber-600" : "text-red-600"}>{pending ? <Hourglass size={20} /> : <Ban size={20} />}</div>
      <div className="text-sm">
        <div className="font-semibold text-gray-900">
          {pending ? "Your application is being reviewed" : status === "suspended" ? "Your account is suspended" : "Your application wasn't approved"}
        </div>
        <p className="mt-1 text-gray-600">
          {pending
            ? "Your referral link will be ready as soon as an administrator approves you. You can add your payout details in the meantime."
            : status === "suspended"
              ? "Commissions earned while suspended are held until the review is complete. Contact the programme administrator for details."
              : "Contact the programme administrator if you think this is a mistake."}
        </p>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { affiliate } = useAuth();
  const { data, error, loading } = useApi<Summary & { recentReferrals: Referral[] }>("affiliate", "/affiliates/dashboard");
  if (!affiliate) return null;

  return (
    <>
      <PageHeader title={`Welcome, ${affiliate.first_name}`} subtitle="Your affiliate performance at a glance" />
      <div className="space-y-4">
        {affiliate.status === "approved" ? <ReferralLink link={affiliate.referral_link} code={affiliate.referral_code} /> : <NotApproved status={affiliate.status} />}
        {error && <ErrorNote message={error} />}
        {loading || !data ? (
          !error && <Loading />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Total earned" value={naira(data.earnings.lifetime)} hint={`${naira(data.thisMonth)} this month`} />
              <Kpi
                label="Balance owed to you"
                value={naira(data.earnings.outstanding)}
                hint={data.earnings.withheld > 0 ? `${naira(data.earnings.withheld)} held for review` : "Paid out on the programme schedule"}
              />
              <Kpi label="Paid out" value={naira(data.earnings.paid)} hint={<Link to="/earnings" className="text-indigo-600">Payout history →</Link>} />
              <Kpi
                label="Paying businesses"
                value={data.referrals.paying}
                hint={`${data.referrals.activeMonthly} monthly · ${data.referrals.activeAnnual} yearly active · ${data.referrals.registered} referred`}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <EarningsChart series={data.series} />
              </div>
              <div className="lg:col-span-2">
                <MilestoneProgress milestone={data.milestone} />
              </div>
            </div>
            <Card>
              <CardTitle action={<Link to="/referrals" className="text-xs font-medium text-indigo-600">View all</Link>}>Recent referrals</CardTitle>
              {data.recentReferrals.length === 0 ? (
                <Empty>No businesses have signed up through your link yet.</Empty>
              ) : (
                <Table head={["Business", "Signed up", "Plan", "Status", "Your commission"]}>
                  {data.recentReferrals.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-medium">{r.business}</td>
                      <td className="py-2.5 pr-4 text-gray-600">{date(r.signedUpAt)}</td>
                      <td className="py-2.5 pr-4 text-gray-600">{r.plan ? `${planName(r.plan)} · ${intervalName(r.interval)}` : "—"}</td>
                      <td className="py-2.5 pr-4"><Badge status={r.status} /></td>
                      <td className="py-2.5 tabular-nums">{naira(r.commissionEarned)}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
            <HowYouEarn />
          </>
        )}
      </div>
    </>
  );
}

function HowYouEarn() {
  const rows = [
    ["Registration only / no payment", "No commission"],
    ["Monthly payments, first 12 months", "25% of each payment"],
    ["Monthly payments after 12 months", "No commission"],
    ["First annual subscription, paid in full", "20%, credited immediately"],
    ["Every ₦300,000 of those subscription payments", "₦50,000 bonus"],
    ["Annual renewals or instalments", "No commission"],
    ["Refunded or reversed payment", "Commission reversed"],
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
    </Card>
  );
}
