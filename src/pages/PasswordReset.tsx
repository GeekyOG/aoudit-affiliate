import { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { api } from "../lib/api";
import AuthCard from "../components/AuthCard";
import { Button, ErrorNote, Field } from "../components/ui";

// Forgot / reset password for affiliates, growth partners, Programme
// Managers and platform admins (POST /affiliates/forgot-password and /affiliates/reset-password).

type Who = "affiliate" | "admin" | "manager";
const loginPath = (who: Who) => (who === "admin" ? "/admin/login" : who === "manager" ? "/manager/login" : "/login");

export function ForgotPassword({ who }: { who: Who }) {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") || "");
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ message: string }>("affiliate", "/affiliates/forgot-password", { method: "POST", body: { email, role: who } });
      setSent(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter the email you sign in with and we'll send you a link to choose a new password."
      footer={<Link to={loginPath(who)} className="font-medium text-indigo-600">Back to sign in</Link>}
    >
      {sent ? (
        <div className="flex items-start gap-3 rounded-xl bg-green-50 p-4 text-sm text-green-800">
          <CheckCircle2 size={18} className="mt-0.5 flex-none" />
          <div>
            <p>{sent}</p>
            <p className="mt-1 text-green-700">The link works for 30 minutes. Check your spam folder if it doesn't arrive in a few minutes.</p>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Button type="submit" loading={loading} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPassword({ who }: { who: Who }) {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") || "");
    if (password !== String(f.get("confirm") || "")) {
      setError("The two passwords don't match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api("affiliate", "/affiliates/reset-password", { method: "POST", body: { token, password } });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const forgot = who === "affiliate" ? "/forgot-password" : `/${who}/forgot-password`;
  return (
    <AuthCard title="Choose a new password" subtitle="Use at least 8 characters.">
      {done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-green-50 p-4 text-sm text-green-800">
            <CheckCircle2 size={18} className="mt-0.5 flex-none" />
            Your password has been reset. You can now sign in with it.
          </div>
          <Link to={loginPath(who)} className="block">
            <Button className="w-full">Sign in</Button>
          </Link>
        </div>
      ) : !token ? (
        <div className="space-y-4 text-sm">
          <ErrorNote message="This reset link is incomplete. Open the link from your email again, or request a new one." />
          <Link to={forgot} className="font-medium text-indigo-600">Request a new link</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && (
            <div className="space-y-2">
              <ErrorNote message={error} />
              {/expired|invalid/i.test(error) && (
                <Link to={forgot} className="block text-sm font-medium text-indigo-600">Request a new link</Link>
              )}
            </div>
          )}
          <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          <Button type="submit" loading={loading} className="w-full">Reset password</Button>
        </form>
      )}
    </AuthCard>
  );
}
