import { FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { date, intervalName, naira, planName } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Field, Kpi, Loading, PageHeader, Table } from "../../components/ui";
import { PlanChip, PlanTiming, TENANT_STATUS } from "./bits";
import type { BusinessPayment, BusinessRow } from "./types";

export default function BusinessDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<{ business: BusinessRow; payments: BusinessPayment[] }>(
    "admin",
    `/platform-admin/businesses/${id}`
  );
  if (error) return <ErrorNote message={error} />;
  if (loading || !data) return <Loading />;
  const b = data.business;

  return (
    <>
      <Link to="/admin/businesses" className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900">
        <ArrowLeft size={13} /> All businesses
      </Link>
      <PageHeader
        title={b.name}
        subtitle={
          <>
            <span className="font-mono">{b.subdomain}</span>
            {b.ownerEmail && <> · {b.ownerEmail}</>} · registered {date(b.createdAt)}
          </>
        }
        action={<PlanChip b={b} />}
      />
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label="Plan"
            value={b.state === "none" ? "No plan" : planName(b.plan)}
            hint={b.state === "none" ? "Has never paid" : <PlanTiming b={b} />}
          />
          <Kpi label="Billing" value={b.state === "none" ? "—" : intervalName(b.interval)} hint={b.autoRenews ? "Renews automatically" : b.state === "active" ? "Renews manually" : undefined} />
          <Kpi label="Total paid" value={naira(b.totalPaid)} hint={`${b.paymentsCount} payment${b.paymentsCount === 1 ? "" : "s"}${b.lastPaidAt ? ` · last ${date(b.lastPaidAt)}` : ""}`} />
          <Kpi
            label="Workspace"
            value={TENANT_STATUS[b.status] ?? b.status}
            hint={`${b.maxBranches} branch${b.maxBranches === 1 ? "" : "es"} allowed`}
          />
        </div>

        <ContactCard b={b} />

        <FreeAccessCard b={b} onChanged={reload} />

        <AccessCard b={b} onChanged={reload} />

        <Card>
          <CardTitle>Referred by</CardTitle>
          {b.affiliate ? (
            <Link to={`/admin/affiliates/${b.affiliate.id}`} className="text-sm font-medium hover:text-indigo-600">
              {b.affiliate.name} <span className="font-mono text-xs text-gray-500">{b.affiliate.referral_code}</span>
            </Link>
          ) : (
            <p className="text-sm text-gray-500">Signed up directly, not through an affiliate.</p>
          )}
        </Card>

        <Card>
          <CardTitle>Subscription payments</CardTitle>
          {data.payments.length === 0 ? (
            <Empty>No payments yet.</Empty>
          ) : (
            <Table head={["Date", "Plan", "Billing", "Amount", "Status", "Reference"]}>
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(p.paidAt)}</td>
                  <td className="py-2.5 pr-4">{planName(p.plan)}</td>
                  <td className="py-2.5 pr-4">{intervalName(p.interval)}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(p.amount)}</td>
                  <td className="py-2.5 pr-4"><Badge status={p.status} /></td>
                  <td className="py-2.5 font-mono text-xs text-gray-500">{p.reference}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}

// Suspend or reactivate the workspace. Suspending locks its admin app and
// online store straight away; its data is kept and comes back on reactivation.
function AccessCard({ b, onChanged }: { b: BusinessRow; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (b.status === "provisioning") return null;

  const setStatus = async (status: "suspended" | "active") => {
    setBusy(true);
    setErr(null);
    try {
      await api("admin", `/platform-admin/businesses/${b.id}/status`, {
        method: "PATCH",
        body: { status, reason: status === "suspended" ? reason : undefined },
      });
      setConfirming(false);
      setReason("");
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setStatus("suspended");
  };

  return (
    <Card>
      <CardTitle>Access</CardTitle>
      {b.status === "suspended" ? (
        <div className="space-y-3">
          <p className="text-sm text-gray-700">
            <span className="font-medium text-red-600">Suspended</span>
            {b.suspendedAt && <> on {date(b.suspendedAt)}</>}. Its staff can't sign in and its online store is offline.
          </p>
          {b.suspensionReason && (
            <p className="text-sm text-gray-500">
              Reason shown to the business: <span className="text-gray-700">{b.suspensionReason}</span>
            </p>
          )}
          <Button loading={busy} onClick={() => setStatus("active")}>Reactivate workspace</Button>
        </div>
      ) : confirming ? (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-gray-700">
            Suspending <span className="font-medium">{b.name}</span> signs out its staff and takes its online store
            offline until you reactivate it. No data is deleted, and its subscription is not cancelled.
          </p>
          <Field
            label="Reason (optional)"
            hint="Shown to the business's users when they try to sign in."
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busy}>Suspend workspace</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-500">The workspace is live. Suspend it to block all access without deleting anything.</p>
          <Button variant="danger" onClick={() => setConfirming(true)}>Suspend</Button>
        </div>
      )}
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
    </Card>
  );
}

// Full access (every feature, top-plan limits) until a date: the free trial
// a business gets on signup, which the operator can extend, shorten or end.
function FreeAccessCard({ b, onChanged }: { b: BusinessRow; onChanged: () => void }) {
  const [days, setDays] = useState("30");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (b.status === "provisioning") return null;

  const end = b.trialEndsAt ? new Date(b.trialEndsAt) : null;
  const running = !!end && end > new Date();
  const daysLeft = running ? Math.ceil((end!.getTime() - Date.now()) / 86400000) : 0;

  const save = async (value: number) => {
    setBusy(true);
    setErr(null);
    try {
      await api("admin", `/platform-admin/businesses/${b.id}/trial`, { method: "PATCH", body: { days: value } });
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save(Number(days));
  };

  return (
    <Card>
      <CardTitle>Free access</CardTitle>
      <p className="mb-3 text-sm text-gray-700">
        {running ? (
          <>
            <span className="font-medium text-green-700">Full access until {date(b.trialEndsAt!)}</span> ({daysLeft} day
            {daysLeft === 1 ? "" : "s"} left).
          </>
        ) : end ? (
          <>Free access ended {date(b.trialEndsAt!)}.</>
        ) : (
          <>No free access.</>
        )}{" "}
        {b.state === "active" && <span className="text-gray-500">Its paid plan applies while that runs.</span>}
      </p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Field
            label="Days from today"
            type="number"
            min={1}
            max={365}
            step={1}
            required
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </div>
        <Button type="submit" loading={busy}>{running ? "Set new end date" : "Give free access"}</Button>
        {running && (
          <Button type="button" variant="danger" disabled={busy} onClick={() => save(0)}>End free access now</Button>
        )}
      </form>
      <p className="mt-2 text-xs text-gray-500">Every feature at the top plan's limits. Takes effect within 30 seconds.</p>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
    </Card>
  );
}

// How to reach the business: its owner's account, and the phone and email it
// put in its own Settings (shown on its receipts and online store).
function ContactCard({ b }: { b: BusinessRow }) {
  const row = (label: string, value: string | null, href?: string) => (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-0.5 break-all text-sm">
        {value ? (
          href ? <a href={href} className="font-medium text-gray-900 hover:text-indigo-600">{value}</a> : <span className="font-medium text-gray-900">{value}</span>
        ) : (
          <span className="text-gray-400">Not set</span>
        )}
      </dd>
    </div>
  );
  const whatsapp = (phone: string | null) => {
    if (!phone) return null;
    const digits = phone.replace(/\D/g, "");
    const intl = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
    return intl ? `https://wa.me/${intl}` : null;
  };
  const wa = whatsapp(b.ownerPhone || b.businessPhone);
  return (
    <Card>
      <CardTitle
        action={
          wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className="text-xs font-medium text-indigo-600">Open WhatsApp chat</a>
          ) : undefined
        }
      >
        Contact
      </CardTitle>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {row("Owner", b.ownerName)}
        {row("Owner email", b.ownerEmail, b.ownerEmail ? `mailto:${b.ownerEmail}` : undefined)}
        {row("Owner phone", b.ownerPhone, b.ownerPhone ? `tel:${b.ownerPhone}` : undefined)}
        {row("Business phone", b.businessPhone, b.businessPhone ? `tel:${b.businessPhone}` : undefined)}
        {row("Business email", b.businessEmail, b.businessEmail ? `mailto:${b.businessEmail}` : undefined)}
      </dl>
    </Card>
  );
}
