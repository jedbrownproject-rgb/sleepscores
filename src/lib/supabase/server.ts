import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "../env";

/** Per-request client acting as the signed-in user (RLS applies). */
export async function supabaseUser() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl(), env.supabaseAnonKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component; proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Service-role client: bypasses RLS. Server only, after our own checks. */
export function supabaseAdmin() {
  return createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Signed-in user (verified with the auth server), including guests, or null. */
export async function currentUser(): Promise<{ id: string; isGuest: boolean } | null> {
  const sb = await supabaseUser();
  const { data } = await sb.auth.getUser();
  return data.user ? { id: data.user.id, isGuest: data.user.is_anonymous === true } : null;
}

/** Signed-in user id (verified with the auth server) or null. */
export async function currentUserId(): Promise<string | null> {
  const sb = await supabaseUser();
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

export async function currentProfile() {
  const id = await currentUserId();
  if (!id) return null;
  const { data } = await supabaseAdmin().from("profiles").select("*").eq("id", id).maybeSingle();
  return data as Profile | null;
}

export type Profile = {
  id: string;
  username: string;
  timezone: string;
  country: string | null;
  is_admin: boolean;
  consented_at: string | null;
  feature_opt_in: boolean;
};

/** Signed-in user with a profile, or redirect to login / onboarding (then back to `next`). */
export async function requireProfile(next: string): Promise<Profile> {
  const id = await currentUserId();
  if (!id) redirect(`/login?next=${encodeURIComponent(next)}`);
  const profile = await currentProfile();
  if (!profile) redirect(`/onboarding?next=${encodeURIComponent(next)}`);
  return profile;
}
