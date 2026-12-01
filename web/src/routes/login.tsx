/**
 * [INPUT]: depends on react, @tanstack/react-router (useNavigate), lucide-react (Lock, LogIn, Mail), useAuth from @/data/auth, ui/input, ui/label, and components/auth
 * [OUTPUT]: provides LoginPage
 * [POS]: sign-in route of web/src/routes, ported from login-CzZ_hRuU.js (MFA skipped); mounted at /login in router.tsx
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Lock, LogIn, Mail } from "lucide-react";
import { useAuth } from "@/data/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthDivider, AuthError, AuthLink, SocialAuthButtons, SubmitButton } from "@/components/auth/AuthParts";
import { getReturnTo } from "@/components/auth/returnTo";

export function LoginPage() {
  const { signInWithPassword } = useAuth();
  const navigate = useNavigate();
  const returnTo = getReturnTo();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signInWithPassword(email, password);
      await navigate({ to: "/", href: returnTo, replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
      setBusy(false);
    }
  }

  return (
    <AuthCard icon={LogIn} title="Welcome back" subtitle="Log in to your account">
      <SocialAuthButtons returnTo={returnTo} onError={setError} />
      <AuthDivider />
      <AuthError>{error}</AuthError>
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="login-email">Email</Label>
          <div className="relative">
            <Mail
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <AuthLink to="/forgot-password" returnTo={returnTo} className="text-xs text-primary hover:underline">
              Forgot password?
            </AuthLink>
          </div>
          <div className="relative">
            <Lock
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel="Logging in...">
          Log in
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account? <AuthLink to="/register" returnTo={returnTo}>Create one</AuthLink>
      </p>
    </AuthCard>
  );
}
