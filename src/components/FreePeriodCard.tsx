import { FormEvent, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { Button, Card, CardTitle, Field } from "./ui";

// The free period (full access, every feature) a newly registered business
// gets. Changing it affects signups from now on, not existing businesses.
export default function FreePeriodCard() {
  const { data, error, reload } = useApi<{ trialDays: number; maxTrialDays: number }>("admin", "/platform-admin/settings");
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data) setDays(String(data.trialDays));
  }, [data]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api("admin", "/platform-admin/settings", { method: "PATCH", body: { trialDays: Number(days) } });
      setMsg({ ok: true, text: "Saved. New signups get this from now on." });
      reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardTitle>Free period for new businesses</CardTitle>
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Field
              label="Days of full access"
              type="number"
              min={0}
              max={data?.maxTrialDays ?? 365}
              step={1}
              required
              value={days}
              disabled={!data}
              onChange={(e) => setDays(e.target.value)}
            />
          </div>
          <Button type="submit" loading={busy} disabled={!data || days === String(data.trialDays)}>Save</Button>
          <p className="basis-full text-xs text-gray-500">
            Every feature at the top plan's limits, from the day they register. 0 means no free period. Applies to new
            signups only; to change one business, open it from Businesses. An owner email that already has a workspace
            never gets a second free period.
          </p>
          {msg && <p className={`basis-full text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
        </form>
      )}
    </Card>
  );
}
