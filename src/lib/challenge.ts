import "server-only";
import { supabaseAdmin } from "./supabase/server";
import type { Device } from "./devices";

export type ChallengeTarget = { userId: string; username: string; score: number; device: Device; wakeDate: string };

/** A challenge key is a username, or "s-<submission id>" so guests (no username yet) can challenge too. */
export const CHALLENGE_KEY = /^([a-z0-9_]{3,20}|s-[0-9a-f-]{36})$/;

/** The challenger's most recent public (approved) score. */
export async function challengeTarget(username: string): Promise<ChallengeTarget | null> {
  const db = supabaseAdmin();
  if (username.startsWith("s-")) {
    const { data: s } = await db.from("submissions").select("user_id, score, device, wake_date, status").eq("id", username.slice(2)).maybeSingle();
    if (!s || s.score === null || !s.device || !["approved", "review", "guest"].includes(s.status as string)) return null;
    const { data: p } = await db.from("profiles").select("username").eq("id", s.user_id).maybeSingle();
    return { userId: s.user_id as string, username: (p?.username as string) ?? "a friend", score: s.score as number, device: s.device as Device, wakeDate: s.wake_date as string };
  }
  const { data: p } = await db.from("profiles").select("id, username").eq("username", username.toLowerCase()).maybeSingle();
  if (!p) return null;
  const { data: s } = await db
    .from("submissions")
    .select("score, device, wake_date")
    .eq("user_id", p.id)
    .eq("status", "approved")
    .order("wake_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!s || s.score === null || !s.device) return null;
  return { userId: p.id as string, username: p.username as string, score: s.score as number, device: s.device as Device, wakeDate: s.wake_date as string };
}

export const challengeUrl = (site: string, username: string) => `${site}/c/${username}?ref=${username}&src=challenge`;
