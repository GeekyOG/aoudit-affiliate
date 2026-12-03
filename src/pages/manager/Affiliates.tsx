import { FormEvent, Fragment, useState } from "react";
import { Flag } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { ManagerSummary } from "../../lib/types";
import { date, naira } from "../../lib/format";
import { Badge, Button, Card, Empty, ErrorNote, Loading, PageHeader, Table } from "../../components/ui";
import { ActivationChip } from "../../components/ManagerBits";

// Every affiliate the manager looks after. A problem can be flagged to
// AOUDIT, which decides what to do (the manager can't suspend anyone).
export default function ManagerAffiliates() {
  const { data, error, loading } = useApi<ManagerSummary>("manager", "/managers/dashboard");
  const [flagging, setFlagging] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const flag = async (e: FormEvent<HTMLFormElement>, id: number) => {
    e.preventDefault();
    setBusy(true);
    setFlagError(null);
    try {
      const res = await api<{ message: string }>("manager", `/managers/affiliates/${id}/flag`, {
        method: "POST",
        body: { reason: new FormData(e.currentTarget).get("reason") },
      });
      setNotice(res.message);
      setFlagging(null);
    } catch (err) {
      setFlagError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Your affiliates" subtitle="Everyone you recruited or were assigned, and how they're doing" />
      {error && <ErrorNote message={error} />}
      {notice && <div className="mb-4 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</div>}
      {loading || !data ? (
        !error && <Loading />
      ) : (
        <Card>
          {data.affiliates.list.length === 0 ? (
            <Empty>No affiliates yet. Share your recruitment link from the dashboard.</Empty>
          ) : (
            <Table head={["Affiliate", "Contact", "Status", "Since", "Businesses (paying / signed up)", "This month", "Total", "You earned", "Activation", ""]}>
              {data.affiliates.list.map((a) => (
                <Fragment key={a.id}>
                  <tr>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium">{a.name}</div>
                      <div className="font-mono text-xs text-gray-500">{a.referral_code}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-gray-600">
                      <a href={`mailto:${a.email}`} className="block hover:text-indigo-600">{a.email}</a>
                      {a.phone_number && <a href={`tel:${a.phone_number}`} className="block hover:text-indigo-600">{a.phone_number}</a>}
                    </td>
                    <td className="py-2.5 pr-4"><Badge status={a.status} /></td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-gray-600">{date(a.approvedAt ?? a.joinedAt)}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{a.paying} / {a.referred}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{naira(a.revenueThisMonth)}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{naira(a.revenueTotal)}</td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">{naira(a.youEarned)}</td>
                    <td className="py-2.5 pr-4"><ActivationChip a={a} threshold={data.terms.activationThreshold} /></td>
                    <td className="py-2.5 text-right">
                      <button type="button" onClick={() => setFlagging(flagging === a.id ? null : a.id)} className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-600">
                        <Flag size={12} /> Flag
                      </button>
                    </td>
                  </tr>
                  {flagging === a.id && (
                    <tr>
                      <td colSpan={10} className="pb-4">
                        <form onSubmit={(e) => flag(e, a.id)} className="space-y-2 rounded-xl bg-gray-50 p-3">
                          {flagError && <ErrorNote message={flagError} />}
                          <label className="block text-sm">
                            <span className="font-medium text-gray-700">What did you notice about {a.name}?</span>
                            <textarea name="reason" required minLength={10} rows={3} className="mt-1 block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm" placeholder="e.g. several sign-ups from the same phone number, or misleading promises in their ads" />
                          </label>
                          <div className="flex gap-2">
                            <Button type="button" variant="secondary" onClick={() => setFlagging(null)}>Cancel</Button>
                            <Button type="submit" loading={busy}>Send to AOUDIT</Button>
                          </div>
                          <p className="text-xs text-gray-500">AOUDIT reviews it and decides whether to hold commissions or suspend. The affiliate isn't told who flagged them.</p>
                        </form>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </Table>
          )}
        </Card>
      )}
    </>
  );
}
