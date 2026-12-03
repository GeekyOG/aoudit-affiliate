import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { useApi } from "../../lib/useApi";
import { date } from "../../lib/format";
import { Button, Card, Empty, ErrorNote, Loading, PageHeader } from "../../components/ui";

interface Application {
  id: number;
  name: string;
  email: string;
  phone_number: string | null;
  promotion_note: string | null;
  appliedAt: string;
  yours: boolean;
  recruited: boolean;
}

// Applications waiting for review. The applicant is emailed the decision.
export default function ManagerApplications() {
  const { manager } = useAuth();
  const { data, error, loading, reload } = useApi<{ applications: Application[] }>("manager", "/managers/applications");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const decide = async (id: number, decision: "approve" | "reject") => {
    setBusy(`${id}-${decision}`);
    setActionError(null);
    try {
      await api("manager", `/managers/applications/${id}`, { method: "PATCH", body: { decision } });
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const canReview = manager?.status === "active";
  return (
    <>
      <PageHeader title="Applications" subtitle="Check each applicant is a real person with an honest plan, then approve or reject. Aim for within 48 hours." />
      {error && <ErrorNote message={error} />}
      {actionError && <div className="mb-4"><ErrorNote message={actionError} /></div>}
      {loading && !data ? (
        <Loading />
      ) : !data?.applications.length ? (
        <Card><Empty>No applications waiting. Nice work.</Empty></Card>
      ) : (
        <div className="space-y-3">
          {data.applications.map((a) => {
            const waitingHours = Math.round((Date.now() - new Date(a.appliedAt).getTime()) / 3600000);
            return (
              <Card key={a.id}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="text-sm">
                    <div className="font-semibold text-gray-900">
                      {a.name}
                      {a.recruited && <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">Your recruit</span>}
                    </div>
                    <div className="text-gray-500">
                      {a.email}
                      {a.phone_number && ` · ${a.phone_number}`} · applied {date(a.appliedAt)}
                      <span className={waitingHours > 48 ? " font-medium text-red-600" : ""}> ({waitingHours} h ago)</span>
                    </div>
                    {a.promotion_note && <p className="mt-2 whitespace-pre-line text-gray-700">“{a.promotion_note}”</p>}
                  </div>
                  {canReview && (
                    <div className="flex flex-none gap-2">
                      <Button variant="danger" loading={busy === `${a.id}-reject`} onClick={() => decide(a.id, "reject")}>Reject</Button>
                      <Button loading={busy === `${a.id}-approve`} onClick={() => decide(a.id, "approve")}>Approve</Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
