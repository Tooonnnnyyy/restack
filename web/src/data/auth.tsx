/**
 * [INPUT]: depends on supabase from ./supabase; reads VITE_GOOGLE_SIGNIN to show Google sign-in
 * [OUTPUT]: provides AuthProvider, useAuth() and PulseUser — session state plus every sign-in path PULSE offers
 * [POS]: identity boundary of web/src/data. Pages read the user here and never touch supabase.auth directly.
 *        Paths: email + password, "try without an account" (anonymous, upgradable), Google OAuth redirect.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface PulseUser {
  id: string;
  email: string | null;
  full_name: string | null;
  is_anonymous: boolean;
}

interface AuthContextValue {
  user: PulseUser | null;
  session: Session | null;
  loading: boolean;
  googleEnabled: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ needsConfirmation: boolean }>;
  signInAnonymously: () => Promise<void>;
  signInWithGoogle: (returnTo?: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const toPulseUser = (user: User | null | undefined): PulseUser | null =>
  user
    ? {
        id: user.id,
        email: user.email ?? null,
        full_name: (user.user_metadata?.full_name as string) || (user.user_metadata?.name as string) || null,
        is_anonymous: !!user.is_anonymous,
      }
    : null;

const appUrl = (path = "/") => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    check((await supabase.auth.signInWithPassword({ email, password })).error);
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName || null }, emailRedirectTo: appUrl("/") },
    });
    check(error);
    return { needsConfirmation: !data.session };
  }, []);

  const signInAnonymously = useCallback(async () => {
    check((await supabase.auth.signInAnonymously()).error);
  }, []);

  const signInWithGoogle = useCallback(async (returnTo = "/") => {
    check(
      (
        await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: appUrl(returnTo), queryParams: { prompt: "select_account" } },
        })
      ).error,
    );
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    check((await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl("/reset-password") })).error);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    check((await supabase.auth.updateUser({ password })).error);
  }, []);

  const signOut = useCallback(async () => {
    check((await supabase.auth.signOut()).error);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: toPulseUser(session?.user),
      session,
      loading,
      googleEnabled: import.meta.env.VITE_GOOGLE_SIGNIN === "1",
      signInWithPassword,
      signUp,
      signInAnonymously,
      signInWithGoogle,
      sendPasswordReset,
      updatePassword,
      signOut,
    }),
    [session, loading, signInWithPassword, signUp, signInAnonymously, signInWithGoogle, sendPasswordReset, updatePassword, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
