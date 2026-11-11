import { FormEvent, useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Button, Card, CardTitle, ErrorNote, Field, PageHeader } from "../../components/ui";

export default function Settings() {
  const { affiliate, refreshAffiliate } = useAuth();
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  if (!affiliate) return null;

  const save = (section: string, keys: string[]) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSaving(section);
    setError(null);
    setSaved(null);
    try {
      await api("affiliate", "/affiliates/me", {
        method: "PATCH",
        body: Object.fromEntries(keys.map((k) => [k, f.get(k) ?? ""])),
      });
      await refreshAffiliate();
      setSaved(section);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle={affiliate.email} />
      <div className="grid max-w-3xl grid-cols-1 gap-4">
        {error && <ErrorNote message={error} />}
        <Card>
          <CardTitle>Payout details</CardTitle>
          <p className="mb-4 text-sm text-gray-500">Where your commissions are sent. Required before a payout can be made.</p>
          <form onSubmit={save("payout", ["bank_name", "account_number", "account_name"])} className="space-y-4">
            <Field label="Bank" name="bank_name" defaultValue={affiliate.bank_name ?? ""} required />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Account number" name="account_number" defaultValue={affiliate.account_number ?? ""} inputMode="numeric" pattern="\d{10}" title="10 digits" required />
              <Field label="Account name" name="account_name" defaultValue={affiliate.account_name ?? ""} required />
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" loading={saving === "payout"}>Save payout details</Button>
              {saved === "payout" && <span className="text-sm text-green-700">Saved</span>}
            </div>
          </form>
        </Card>
        <Card>
          <CardTitle>Profile</CardTitle>
          <form onSubmit={save("profile", ["first_name", "last_name", "phone_number"])} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="First name" name="first_name" defaultValue={affiliate.first_name} required />
              <Field label="Last name" name="last_name" defaultValue={affiliate.last_name} required />
            </div>
            <Field label="Phone number" name="phone_number" type="tel" defaultValue={affiliate.phone_number ?? ""} />
            <div className="flex items-center gap-3">
              <Button type="submit" loading={saving === "profile"}>Save profile</Button>
              {saved === "profile" && <span className="text-sm text-green-700">Saved</span>}
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
