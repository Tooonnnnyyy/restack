/**
 * [INPUT]: depends on supabase/isCloud from ./supabase and LOCAL_USER_ID from ./entities; reads VITE_GOOGLE_SIGNIN
 * [OUTPUT]: provides AuthProvider, useAuth() and PulseUser — session state plus every sign-in path PULSE offers
 * [POS]: identity boundary of web/src/data. Pages read the user here and never touch supabase.auth directly.
 *        Cloud mode: email + password, "try without an account" (anonymous, upgradable), Google OAuth redirect.
 *        Local mode: the device itself is the account — no sign-in screen, the student starts immediately.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isCloud, supabase } from "./supabase";
import { LOCAL_USER_ID } from "./entities";

export interface PulseUser {
  id: string;
  email: string | null;
  full_name: string | null;
  is_anonymous: boolean;
}

interface AuthContextValue {
  mode: "cloud" | "local";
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

const LOCAL_USER: PulseUser = { id: LOCAL_USER_ID, email: null, full_name: null, is_anonymous: true };
const cloudOnly = () => Promise.reject(new Error("Accounts need PULSE Cloud. This copy keeps everything on your device."));

function cloud() {
  if (!supabase) throw new Error("Accounts need PULSE Cloud. This copy keeps everything on your device.");
  return supabase;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isCloud);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    check((await cloud().auth.signInWithPassword({ email, password })).error);
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    const { data, error } = await cloud().auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName || null }, emailRedirectTo: appUrl("/") },
    });
    check(error);
    return { needsConfirmation: !data.session };
  }, []);

  const signInAnonymously = useCallback(async () => {
    check((await cloud().auth.signInAnonymously()).error);
  }, []);

  const signInWithGoogle = useCallback(async (returnTo = "/") => {
    check(
      (
        await cloud().auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: appUrl(returnTo), queryParams: { prompt: "select_account" } },
        })
      ).error,
    );
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    check((await cloud().auth.resetPasswordForEmail(email, { redirectTo: appUrl("/reset-password") })).error);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    check((await cloud().auth.updateUser({ password })).error);
  }, []);

  const signOut = useCallback(async () => {
    if (!isCloud) return cloudOnly();
    check((await cloud().auth.signOut()).error);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      mode: isCloud ? "cloud" : "local",
      user: isCloud ? toPulseUser(session?.user) : LOCAL_USER,
      session,
      loading,
      googleEnabled: isCloud && import.meta.env.VITE_GOOGLE_SIGNIN === "1",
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
