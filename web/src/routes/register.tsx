/**
 * [INPUT]: depends on react, @tanstack/react-router (useNavigate), lucide-react (Lock, Mail, UserPlus), useAuth from @/data/auth, ui/input, ui/label, and components/auth
 * [OUTPUT]: provides RegisterPage
 * [POS]: account creation route of web/src/routes, ported from register-C_EmGA2b.js (MFA skipped, email-link confirmation replaces 6-digit OTP); mounted at /register in router.tsx
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Lock, Mail, UserPlus } from "lucide-react";
import { useAuth } from "@/data/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthDivider, AuthError, AuthLink, SocialAuthButtons, SubmitButton } from "@/components/auth/AuthParts";
import { getReturnTo } from "@/components/auth/returnTo";

export function RegisterPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const returnTo = getReturnTo();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(email, password);
      if (needsConfirmation) {
        setStep("confirm");
      } else {
        await navigate({ to: "/", href: returnTo, replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  if (step === "confirm") {
    return (
      <AuthCard icon={UserPlus} title="Create your account" subtitle="Sign up to get started">
        <p className="mb-4 text-sm text-muted-foreground">
          We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>. Check your email
          to finish creating your account.
        </p>
        <AuthLink
          to="/login"
          returnTo={returnTo}
          className="inline-flex h-12 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Sign in
        </AuthLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard icon={UserPlus} title="Create your account" subtitle="Sign up to get started">
      <SocialAuthButtons returnTo={returnTo} onError={setError} />
      <AuthDivider />
      <AuthError>{error}</AuthError>
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="register-email">Email</Label>
          <div className="relative">
            <Mail
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-12 pl-10"
              disabled={busy}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="register-password">Password</Label>
          <div className="relative">
            <Lock
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 pl-10"
              disabled={busy}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="register-confirm">Confirm password</Label>
          <div className="relative">
            <Lock
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="h-12 pl-10"
              disabled={busy}
              required
            />
          </div>
        </div>
        <SubmitButton busy={busy} busyLabel="Creating account...">
          Create account
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account? <AuthLink to="/login" returnTo={returnTo}>Log in</AuthLink>
      </p>
    </AuthCard>
  );
}
