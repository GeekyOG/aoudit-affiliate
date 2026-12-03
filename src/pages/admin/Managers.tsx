import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { Manager } from "../../lib/types";
import { date, naira } from "../../lib/format";
import { Badge, Button, Card, CardTitle, Empty, ErrorNote, Field, Loading, PageHeader, Table } from "../../components/ui";

interface ManagerRow extends Manager {
  affiliates: number;
  managedRevenueThisMonth: number;
  earnings: { outstanding: number; paid: number; lifetime: number };
  advanceBalance: number;
}

export default function Managers() {
  const { data, error, loading, reload } = useApi<{ managers: ManagerRow[] }>("admin", "/platform-admin/managers");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setFormError(null);
    try {
      const res = await api<{ manager: Manager }>("admin", "/platform-admin/managers", {
        method: "POST",
        body: { first_name: f.get("first_name"), last_name: f.get("last_name"), email: f.get("email"), phone_number: f.get("phone_number"), started_at: f.get("started_at") },
      });
      setNotice(`${res.manager.first_name} was emailed a link to set their password and sign in.`);
      setAdding(false);
      reload();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Programme Managers"
        subtitle="People who recruit and look after affiliates, paid on top of affiliates' commission"
        action={!adding && <Button onClick={() => setAdding(true)}><UserPlus size={14} /> Add manager</Button>}
      />
      <div className="space-y-4">
        {notice && <div className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</div>}
        {adding && (
          <Card>
            <CardTitle>New manager</CardTitle>
            <form onSubmit={add} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {formError && <div className="sm:col-span-2"><ErrorNote message={formError} /></div>}
              <Field label="First name" name="first_name" required />
              <Field label="Last name" name="last_name" required />
              <Field label="Email" name="email" type="email" required />
              <Field label="Phone" name="phone_number" />
              <Field label="Start date" name="started_at" type="date" defaultValue={new Date().toISOString().slice(0, 10)} hint="Month 1 of the advance and the trial counts from here" />
              <div className="flex items-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
                <Button type="submit" loading={busy}>Create and email them</Button>
              </div>
            </form>
          </Card>
        )}
        <Card>
          {error && <ErrorNote message={error} />}
          {loading && !data ? (
            <Loading />
          ) : !data?.managers.length ? (
            <Empty>No managers yet.</Empty>
          ) : (
            <Table head={["Manager", "Status", "Started", "Affiliates", "Managed revenue this month", "Earned", "Owed", "Advance balance"]}>
              {data.managers.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-4">
                    <Link to={`/admin/managers/${m.id}`} className="font-medium hover:text-indigo-600">{m.first_name} {m.last_name}</Link>
                    <div className="text-xs text-gray-500">{m.email} · <span className="font-mono">{m.code}</span></div>
                  </td>
                  <td className="py-2.5 pr-4"><Badge status={m.status === "ended" ? "lapsed" : m.status === "active" ? "approved" : "suspended"} /></td>
                  <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(m.started_at)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{m.affiliates}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(m.managedRevenueThisMonth)}</td>
                  <td className="py-2.5 pr-4 tabular-nums">{naira(m.earnings.lifetime)}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(m.earnings.outstanding)}</td>
                  <td className="py-2.5 tabular-nums">{naira(m.advanceBalance)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
