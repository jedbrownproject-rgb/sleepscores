import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "./supabase/server";
import { env } from "./env";

export const GUEST_UPLOADS_PER_IP_PER_DAY = 5;

export function ipHash(req: Request): string | null {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip");
  if (!ip) return null;
  return createHash("sha256").update(`${env.cronSecret()}:${ip}`).digest("hex");
}

/** Guests get one confirmed upload, and each network a few per day. */
export async function guestLimitError(userId: string, ip: string | null): Promise<string | null> {
  const db = supabaseAdmin();
  const { count: mine } = await db.from("submissions").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("status", "draft");
  if ((mine ?? 0) >= 1) return "claim";
  if (ip) {
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const { count } = await db.from("submissions").select("id", { count: "exact", head: true }).eq("guest_ip_hash", ip).gte("created_at", since);
    if ((count ?? 0) >= GUEST_UPLOADS_PER_IP_PER_DAY) return "Too many guest uploads from this network today. Sign up to keep going.";
  }
  return null;
}

/** Where a score would land on today's device board (approved entries only). */
export async function previewRank(device: string, wakeDate: string, score: number, excludeUserId: string) {
  const db = supabaseAdmin();
  const base = () => db.from("submissions").select("id", { count: "exact", head: true }).eq("status", "approved").eq("device", device).eq("wake_date", wakeDate).neq("user_id", excludeUserId);
  const { count: above } = await base().gt("score", score);
  const { count: total } = await base();
  return { rank: (above ?? 0) + 1, total: (total ?? 0) + 1 };
}
