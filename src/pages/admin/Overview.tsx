import { Link } from "react-router-dom";
import { useApi } from "../../lib/useApi";
import { date, naira, planName } from "../../lib/format";
import { KindChip, MilestoneBar, PlanChip } from "./bits";
import { Badge, Card, CardTitle, Empty, ErrorNote, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import EarningsChart from "../../components/EarningsChart";
import FreePeriodCard from "../../components/FreePeriodCard";
import type { Overview as OverviewData } from "./types";

export default function Overview() {
  const { data, error, loading } = useApi<OverviewData>("admin", "/platform-admin/overview");
  if (error) return <ErrorNote message={error} />;
  if (loading || !data) return <Loading />;

  return (
    <>
      <PageHeader title="Platform overview" subtitle="Businesses on the platform, their plans, and the affiliate programme" />
      <div className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Businesses</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Registered businesses" value={data.businesses.total} hint={`${data.businesses.referredAll} came through affiliates or partners`} />
          <Kpi
            label="On a paid plan"
            value={data.platform.onPlan}
            hint={`${data.platform.lapsed} lapsed · ${data.platform.neverPaid} never paid`}
          />
          <Kpi label="Monthly recurring revenue" value={naira(data.platform.mrr)} hint="Live plans; yearly plans counted ÷ 12" />
          <Kpi label="Subscription revenue" value={naira(data.platform.revenue)} hint={`${data.platform.payments} successful payments, all time`} />
        </div>
        <FreePeriodCard />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card>
            <CardTitle action={<Link to="/admin/businesses" className="text-xs font-medium text-indigo-600">All businesses</Link>}>Businesses by plan</CardTitle>
            <PlanBreakdown data={data} />
          </Card>
          <Card className="lg:col-span-2">
            <CardTitle action={<Link to="/admin/businesses" className="text-xs font-medium text-indigo-600">View all</Link>}>Newest businesses</CardTitle>
            {data.recentBusinesses.length === 0 ? (
              <Empty>No businesses yet.</Empty>
            ) : (
              <Table head={["Business", "Plan", "Registered"]}>
                {data.recentBusinesses.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4">
                      <Link to={`/admin/businesses/${b.id}`} className="font-medium text-gray-900 hover:text-indigo-600">{b.name}</Link>
                      <div className="font-mono text-xs text-gray-500">{b.subdomain}</div>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4"><PlanChip b={b} /></td>
                    <td className="whitespace-nowrap py-2.5 text-gray-600">{date(b.createdAt)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>

        <PartnersSection data={data} />

        <h2 className="pt-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Affiliate programme</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Active affiliates" value={data.affiliates.approved} hint={`${data.affiliates.pending} awaiting review · ${data.affiliates.suspended} suspended`} />
          <Kpi label="Referred businesses" value={data.businesses.referred} hint={`${data.businesses.paying} paying · ${data.businesses.total} businesses on the platform`} />
          <Kpi label="Revenue from referrals" value={naira(data.referredRevenue)} hint="Successful subscription payments" />
          <Kpi
            label="Owed to affiliates"
            value={naira(data.commissions.outstanding)}
            hint={`${naira(data.commissions.paid)} paid out${data.commissions.withheld ? ` · ${naira(data.commissions.withheld)} held` : ""}`}
          />
        </div>
        <EarningsChart series={data.series} title="Commissions earned by month" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardTitle action={<Link to="/admin/affiliates" className="text-xs font-medium text-indigo-600">All affiliates</Link>}>Top affiliates</CardTitle>
            {data.topAffiliates.length === 0 ? (
              <Empty>No approved affiliates yet.</Empty>
            ) : (
              <Table head={["Affiliate", "Paying", "Milestone progress", "Revenue", "Earned"]}>
                {data.topAffiliates.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4">
                      <Link to={`/admin/affiliates/${a.id}`} className="font-medium text-gray-900 hover:text-indigo-600">{a.name}</Link>
                      <div className="font-mono text-xs text-gray-500">{a.referral_code}</div>
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">{a.paying} <span className="text-gray-400">/ {a.registered}</span></td>
                    <td className="py-2.5 pr-4"><MilestoneBar m={a.milestone} compact /></td>
                    <td className="py-2.5 pr-4 tabular-nums">{naira(a.referredRevenue)}</td>
                    <td className="py-2.5 font-semibold tabular-nums">{naira(a.earnings.lifetime)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <Card>
            <CardTitle action={<Link to="/admin/affiliates?status=pending" className="text-xs font-medium text-indigo-600">Review</Link>}>Awaiting review</CardTitle>
            {data.pendingApplications.length === 0 ? (
              <Empty>No applications waiting.</Empty>
            ) : (
              <ul className="divide-y divide-gray-50">
                {data.pendingApplications.map((a) => (
                  <li key={a.id}>
                    <Link to={`/admin/affiliates/${a.id}`} className="block py-2.5 hover:text-indigo-600">
                      <div className="text-sm font-medium">{a.name}</div>
                      <div className="truncate text-xs text-gray-500">{a.email}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

// One row per plan (live subscriptions), then lapsed and never paid, with a
// bar showing each one's share of all businesses.
function PlanBreakdown({ data }: { data: OverviewData }) {
  const total = data.businesses.total || 1;
  const rows = [
    ...Object.entries(data.platform.plans).map(([key, n]) => ({ label: planName(key), n, tone: "bg-indigo-600" })),
    { label: "Lapsed", n: data.platform.lapsed, tone: "bg-amber-500" },
    { label: "No plan", n: data.platform.neverPaid, tone: "bg-gray-300" },
  ];
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-gray-700">{r.label}</span>
            <span className="font-semibold tabular-nums">{r.n}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full ${r.tone}`} style={{ width: `${(r.n / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Growth partners: tracked apart from affiliates, since they earn 30% / 10%
// on their own terms rather than commissions and milestones.
function PartnersSection({ data }: { data: OverviewData }) {
  const p = data.partners;
  return (
    <>
      <h2 className="pt-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Growth partners</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Active partners" value={p.active} hint={`${p.count} in total`} />
        <Kpi label="Paying customers from partners" value={p.payingBusinesses} hint={`${p.registered} signed up through partners`} />
        <Kpi label="Revenue from partner customers" value={naira(p.revenue)} hint="Successful subscription payments" />
        <Kpi
          label="Owed to partners"
          value={naira(p.outstanding)}
          hint={`${naira(p.paid)} paid out${p.withheld ? ` · ${naira(p.withheld)} held` : ""}`}
        />
      </div>
      <Card>
        <CardTitle action={<Link to="/admin/affiliates?kind=partner" className="text-xs font-medium text-indigo-600">All partners</Link>}>Partners</CardTitle>
        {p.list.length === 0 ? (
          <Empty>No growth partners yet. Open an affiliate and choose “Make growth partner”.</Empty>
        ) : (
          <Table head={["Partner", "Started", "Status", "Customers", "Revenue", "Earned", "Owed"]}>
            {p.list.map((a) => (
              <tr key={a.id}>
                <td className="py-2.5 pr-4">
                  <Link to={`/admin/affiliates/${a.id}`} className="font-medium text-gray-900 hover:text-indigo-600">{a.name}</Link>
                  <div className="font-mono text-xs text-gray-500">{a.referral_code}</div>
                </td>
                <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(a.partner_started_at)}</td>
                <td className="py-2.5 pr-4">{a.partner_ended_at ? <KindChip kind="partner" ended={a.partner_ended_at} /> : <Badge status={a.status} />}</td>
                <td className="py-2.5 pr-4 tabular-nums">{a.paying} <span className="text-gray-400">/ {a.registered}</span></td>
                <td className="py-2.5 pr-4 tabular-nums">{naira(a.referredRevenue)}</td>
                <td className="py-2.5 pr-4 tabular-nums">{naira(a.earnings.lifetime)}</td>
                <td className="py-2.5 font-semibold tabular-nums">{naira(a.earnings.outstanding)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
