import "server-only";
import { supabaseAdmin } from "./supabase/server";
import type { Device } from "./devices";

export type ChallengeTarget = { userId: string; username: string; score: number; device: Device; wakeDate: string };

/** The challenger's most recent public (approved) score. */
export async function challengeTarget(username: string): Promise<ChallengeTarget | null> {
  const db = supabaseAdmin();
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
