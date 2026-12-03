import { FormEvent, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Button, Card, CardTitle, ErrorNote, Field, PageHeader } from "../../components/ui";

export default function ManagerSettings() {
  const { manager, refreshManager } = useAuth();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  if (!manager) return null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      await api("manager", "/managers/me", {
        method: "PATCH",
        body: { phone_number: f.get("phone_number"), bank_name: f.get("bank_name"), account_number: f.get("account_number"), account_name: f.get("account_name") },
      });
      await refreshManager();
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle={`${manager.first_name} ${manager.last_name} · ${manager.email}`} />
      <Card className="max-w-xl">
        <CardTitle>Contact and payout details</CardTitle>
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          {saved && <div className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">Saved.</div>}
          <Field label="Phone number" name="phone_number" defaultValue={manager.phone_number ?? ""} />
          <Field label="Bank" name="bank_name" defaultValue={manager.bank_name ?? ""} />
          <Field label="Account number" name="account_number" inputMode="numeric" maxLength={10} defaultValue={manager.account_number ?? ""} hint="10 digits" />
          <Field label="Account name" name="account_name" defaultValue={manager.account_name ?? ""} />
          <Button type="submit" loading={loading}>Save</Button>
        </form>
      </Card>
    </>
  );
}
