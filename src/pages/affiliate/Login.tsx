import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import AuthCard from "../../components/AuthCard";
import { Button, ErrorNote, Field } from "../../components/ui";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ token: string }>("affiliate", "/affiliates/login", {
        method: "POST",
        body: { email: form.get("email"), password: form.get("password") },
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
      title="Sign in"
      subtitle="Track your referrals, commissions and milestone bonuses."
      footer={<>New partner? <Link to="/signup" className="font-medium text-indigo-600">Apply to join</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <div className="-mt-2 text-right text-sm">
          <Link to="/forgot-password" className="font-medium text-indigo-600">Forgot password?</Link>
        </div>
        <Button type="submit" loading={loading} className="w-full">Sign in</Button>
      </form>
    </AuthCard>
  );
}
