import { FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import AuthCard from "../../components/AuthCard";
import { Button, ErrorNote, Field } from "../../components/ui";

export default function Signup() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // A Programme Manager's recruitment link (?mgr=CODE) makes them this
  // affiliate's manager.
  const [params] = useSearchParams();
  const managerCode = params.get("mgr")?.trim().toUpperCase() || null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("confirm")) {
      setError("Passwords don't match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ token: string }>("affiliate", "/affiliates/signup", {
        method: "POST",
        body: {
          first_name: f.get("first_name"),
          last_name: f.get("last_name"),
          email: f.get("email"),
          phone_number: f.get("phone_number"),
          password: f.get("password"),
          promotion_note: f.get("promotion_note"),
          ...(managerCode ? { manager_code: managerCode } : {}),
        },
      });
      await signIn("affiliate", res.token);
      navigate("/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Become an affiliate partner"
      subtitle="Earn 25% of monthly subscriptions for a business's first year, 20% of annual subscriptions, plus ₦50,000 for every ₦300,000 in subscriptions you bring in."
      footer={<>Already a partner? <Link to="/login" className="font-medium text-indigo-600">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="First name" name="first_name" required autoComplete="given-name" />
          <Field label="Last name" name="last_name" required autoComplete="family-name" />
        </div>
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Phone number" name="phone_number" type="tel" autoComplete="tel" />
        <label className="block text-sm">
          <span className="font-medium text-gray-700">How will you introduce businesses?</span>
          <textarea
            name="promotion_note"
            rows={3}
            className="mt-1 block w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            placeholder="e.g. I'm a business consultant working with retail shops in Lagos"
          />
        </label>
        <Field label="Password" name="password" type="password" minLength={8} required autoComplete="new-password" hint="At least 8 characters" />
        <Field label="Confirm password" name="confirm" type="password" required autoComplete="new-password" />
        <Button type="submit" loading={loading} className="w-full">Apply</Button>
        <p className="text-xs text-gray-500">
          Applications are reviewed before your referral link goes live. Commissions are paid only on successful
          subscription payments — never for registrations alone.
        </p>
      </form>
    </AuthCard>
  );
}
