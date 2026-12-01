/**
 * [INPUT]: depends on react, lucide-react (ArrowLeft, Mail), useAuth from @/data/auth, ui/input, ui/label, and components/auth
 * [OUTPUT]: provides ForgotPasswordPage
 * [POS]: password reset request route of web/src/routes, ported from forgot-password-Citb6WnG.js; mounted at /forgot-password in router.tsx
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState, type FormEvent } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { useAuth } from "@/data/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthLink, SubmitButton } from "@/components/auth/AuthParts";
import { getReturnTo } from "@/components/auth/returnTo";

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const returnTo = getReturnTo();

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await sendPasswordReset(email);
    } catch {
      // Match original privacy behavior: always show confirmation message.
    } finally {
      setBusy(false);
      setSent(true);
    }
  }

  return (
    <AuthCard icon={Mail} title="Reset password" subtitle="We'll send you a link to reset it">
      {sent ? (
        <p className="text-center text-sm text-foreground">
          If an account exists with that email, you&apos;ll receive a password reset link shortly.
        </p>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email">Email address</Label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="forgot-email"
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
          <SubmitButton busy={busy} busyLabel="Sending...">
            Send reset link
          </SubmitButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        <AuthLink to="/login" returnTo={returnTo}>
          <ArrowLeft className="mr-1 inline h-3 w-3" aria-hidden="true" />
          Back to log in
        </AuthLink>
      </p>
    </AuthCard>
  );
}
