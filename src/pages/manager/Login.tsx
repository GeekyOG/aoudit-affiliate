import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import AuthCard from "../../components/AuthCard";
import { Button, ErrorNote, Field } from "../../components/ui";

export default function ManagerLogin() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ token: string }>("manager", "/managers/login", {
        method: "POST",
        body: { email: f.get("email"), password: f.get("password") },
      });
      await signIn("manager", res.token);
      navigate("/manager");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Programme Manager" subtitle="Your affiliates, applications and earnings." footer={<Link to="/login" className="text-indigo-600">Affiliate sign-in</Link>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <div className="-mt-2 text-right text-sm">
          <Link to="/manager/forgot-password" className="font-medium text-indigo-600">Forgot password?</Link>
        </div>
        <Button type="submit" loading={loading} className="w-full">Sign in</Button>
      </form>
    </AuthCard>
  );
}
