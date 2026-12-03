import { Link } from "react-router-dom";
import { Ban, CalendarClock, Inbox } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { useApi } from "../../lib/useApi";
import type { ManagerSummary } from "../../lib/types";
import { date, naira } from "../../lib/format";
import { Badge, Card, CardTitle, Empty, ErrorNote, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import EarningsChart, { MANAGER_BARS } from "../../components/EarningsChart";
import { ActivationChip, MilestoneLadder, RecruitLink } from "../../components/ManagerBits";

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function ManagerOverview({ data, admin = false }: { data: ManagerSummary; admin?: boolean }) {
  const t = data.terms;
  const m = data.thisMonth;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Managed revenue this month" value={naira(m.managedRevenue)} hint={`${naira(m.lastMonthRevenue)} last month`} />
        <Kpi
          label="Earned this month"
          value={naira(m.earned)}
          hint={m.advanceApplies && m.earned < t.advanceFloor ? `Topped up to ${naira(t.advanceFloor)} at month-end (month ${m.monthNo} of ${t.advanceMonths})` : `Month ${m.monthNo} in the role`}
        />
        <Kpi label="Owed" value={naira(data.earnings.outstanding)} hint={`${naira(data.earnings.paid)} paid out so far`} />
        <Kpi
          label="Advance balance"
          value={naira(data.advanceBalance)}
          hint={data.advanceBalance > 0 ? `Repaid from earnings above ${naira(t.advanceFloor)} a month` : "Nothing to repay"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <EarningsChart series={data.series} bars={MANAGER_BARS} title="Earnings by month" />
        </div>
        <div className="space-y-4 lg:col-span-2">
          <MilestoneLadder
            title="Revenue milestones"
            steps={data.milestones.revenue}
            value={Math.min(m.managedRevenue, m.lastMonthRevenue)}
            format={naira}
            hint="Paid once each, when Managed Revenue reaches a level and holds it the next month."
          />
          <MilestoneLadder
            title={`Active affiliates, ${data.activeAffiliates.quarter}`}
            steps={data.milestones.affiliates}
            value={data.activeAffiliates.count}
            format={(n) => `${n} affiliates`}
            hint="An affiliate is active when one of their businesses pays in the quarter."
          />
        </div>
      </div>

      <Card>
        <CardTitle action={!admin && <Link to="/manager/affiliates" className="text-xs font-medium text-indigo-600">All affiliates</Link>}>
          {admin ? "Their affiliates" : "Your affiliates"} ({data.affiliates.total})
        </CardTitle>
        {data.affiliates.list.length === 0 ? (
          <Empty>No affiliates yet. {admin ? "Assign some below, or they sign up through the recruitment link." : "Share your recruitment link to bring some in."}</Empty>
        ) : (
          <Table head={["Affiliate", "Status", "Businesses", "Revenue this month", "Active this quarter", "Activation"]}>
            {data.affiliates.list.slice(0, admin ? 100 : 8).map((a) => (
              <tr key={a.id}>
                <td className="py-2.5 pr-4">
                  <div className="font-medium">{a.name}</div>
                  <div className="font-mono text-xs text-gray-500">{a.referral_code}</div>
                </td>
                <td className="py-2.5 pr-4"><Badge status={a.status} /></td>
                <td className="py-2.5 pr-4 tabular-nums">{a.paying} <span className="text-gray-400">/ {a.referred}</span></td>
                <td className="py-2.5 pr-4 tabular-nums">{naira(a.revenueThisMonth)}</td>
                <td className="py-2.5 pr-4">{a.activeThisQuarter ? <Badge status="active" /> : <span className="text-xs text-gray-400">Not yet</span>}</td>
                <td className="py-2.5"><ActivationChip a={a} threshold={t.activationThreshold} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card>
        <CardTitle>How you earn</CardTitle>
        <dl className="grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2">
          {[
            ["Override", `${pct(t.overrideRate)} of what your affiliates' businesses pay in their first 12 months`],
            ["Second year", `${pct(t.secondYearRate)} of those businesses' payments in months 13–24`],
            ["Monthly minimum", `${naira(t.advanceFloor)} for your first ${t.advanceMonths} months, repaid from later earnings`],
            ["Activation", `${naira(t.activationBonus)} per recruited affiliate reaching ${naira(t.activationThreshold)} in ${t.activationWithinDays} days`],
            ["Quality", `Up to ${naira(t.qualityPerCriterion * t.qualityCriteria.length)} a quarter`],
            ["Milestones", `One-off, up to ${naira([...t.revenueMilestones, ...t.affiliateMilestones].reduce((s, x) => s + x.bonus, 0))} in all`],
            ["Paid", `By the 10th of each month; balances under ${naira(t.minPayout)} roll over`],
            ["Affiliates", "Their own commission never changes: you're paid on top"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-gray-50 py-2">
              <dt className="text-gray-600">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

export default function ManagerDashboard() {
  const { manager } = useAuth();
  const { data, error, loading } = useApi<ManagerSummary>("manager", "/managers/dashboard");
  if (!manager) return null;
  return (
    <>
      <PageHeader title={`Welcome, ${manager.first_name}`} subtitle="Your affiliate programme at a glance" />
      <div className="space-y-4">
        {manager.status === "active" && <RecruitLink link={manager.recruit_link} code={manager.code} />}
        {manager.status === "suspended" && (
          <Card className="flex items-start gap-3">
            <Ban size={20} className="text-red-600" />
            <p className="text-sm text-gray-700">Your account is on hold. You can see your affiliates and earnings, but not review applications. Contact AOUDIT for details.</p>
          </Card>
        )}
        {manager.status === "ended" && (
          <Card className="flex items-start gap-3">
            <CalendarClock size={20} className="text-indigo-600" />
            <p className="text-sm text-gray-700">
              Your role ended on {date(manager.ended_at)}.{" "}
              {manager.end_reason === "normal" ? "You keep earning for 6 months on businesses referred before then." : "No further earnings are paid."}
            </p>
          </Card>
        )}
        {error && <ErrorNote message={error} />}
        {loading || !data ? (
          !error && <Loading />
        ) : (
          <>
            {data.pendingApplications > 0 && manager.status === "active" && (
              <Card className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-sm">
                  <Inbox size={18} className="text-amber-600" />
                  <span>
                    <b>{data.pendingApplications}</b> application{data.pendingApplications === 1 ? "" : "s"} waiting for review
                  </span>
                </div>
                <Link to="/manager/applications" className="text-sm font-medium text-indigo-600">Review →</Link>
              </Card>
            )}
            <ManagerOverview data={data} />
          </>
        )}
      </div>
    </>
  );
}
