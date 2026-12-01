/**
 * [INPUT]: depends on react, @tanstack/react-router (Link, useNavigate), lucide-react (LoaderCircle), useAuth from @/data/auth, Button from @/components/ui/button, GoogleIcon, and returnToSearch
 * [OUTPUT]: provides AuthError, SubmitButton, SocialAuthButtons, AuthDivider, AuthLink
 * [POS]: shared form primitives of web/src/components/auth, ported from parts-Ci3yDtxy.js; renders Google OAuth (when enabled) and anonymous guest entry
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/data/auth";
import { Button, type ButtonProps } from "@/components/ui/button";
import { GoogleIcon } from "./GoogleIcon";
import { returnToSearch } from "./returnTo";

export function AuthError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
      {children}
    </div>
  );
}

export interface SubmitButtonProps extends ButtonProps {
  busy: boolean;
  busyLabel: string;
}

export function SubmitButton({ busy, busyLabel, children, ...props }: SubmitButtonProps) {
  return (
    <Button type="submit" className="h-12 w-full font-medium" disabled={busy} {...props}>
      {busy ? (
        <>
          <LoaderCircle className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export function SocialAuthButtons({
  returnTo,
  onError,
}: {
  returnTo: string;
  onError: (message: string) => void;
}) {
  const { googleEnabled, signInWithGoogle, signInAnonymously } = useAuth();
  const navigate = useNavigate();
  const [guestBusy, setGuestBusy] = useState(false);

  async function handleGoogleSignIn() {
    onError("");
    try {
      await signInWithGoogle(returnTo);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Unable to sign in with Google");
    }
  }

  async function handleAnonymousSignIn() {
    onError("");
    setGuestBusy(true);
    try {
      await signInAnonymously();
      await navigate({ to: "/", href: returnTo, replace: true });
    } catch (error) {
      onError(error instanceof Error ? error.message : "Unable to continue without an account");
      setGuestBusy(false);
    }
  }

  return (
    <div className="mb-6 space-y-3">
      {googleEnabled && (
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full text-sm font-medium"
          onClick={() => void handleGoogleSignIn()}
          disabled={guestBusy}
        >
          <GoogleIcon className="mr-2 h-5 w-5" />
          Continue with Google
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className="h-12 w-full text-sm font-medium"
        onClick={() => void handleAnonymousSignIn()}
        disabled={guestBusy}
      >
        {guestBusy ? (
          <>
            <LoaderCircle className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Starting guest session...
          </>
        ) : (
          "Try PULSE without an account"
        )}
      </Button>
    </div>
  );
}

export function AuthDivider() {
  return (
    <div className="relative mb-6">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-xs uppercase">
        <span className="bg-card px-3 text-muted-foreground">or</span>
      </div>
    </div>
  );
}

export function AuthLink({
  to,
  returnTo,
  className = "font-medium text-primary hover:underline",
  children,
}: {
  to: string;
  returnTo: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} search={returnToSearch(returnTo)} className={className}>
      {children}
    </Link>
  );
}
