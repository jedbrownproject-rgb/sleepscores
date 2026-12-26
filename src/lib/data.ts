import "server-only";
import { supabaseAdmin } from "./supabase/server";
import type { Device } from "./devices";
import { type Entry, weeklyTable, currentStreak } from "./scoring";

type Row = { user_id: string; device: Device; wake_date: string; score: number; confirmed_at: string; source: string };

const toEntry = (r: Row): Entry & { verified: boolean } => ({ userId: r.user_id, device: r.device, wakeDate: r.wake_date, score: r.score, submittedAt: r.confirmed_at, verified: r.source !== "photo" });

export async function approvedEntries(filter: { weekStart?: string; fromDate?: string; toDate?: string; device?: Device; userIds?: string[] }) {
  let q = supabaseAdmin()
    .from("submissions")
    .select("user_id, device, wake_date, score, confirmed_at, source")
    .eq("status", "approved");
  if (filter.weekStart) q = q.eq("week_start", filter.weekStart);
  if (filter.fromDate) q = q.gte("wake_date", filter.fromDate);
  if (filter.toDate) q = q.lte("wake_date", filter.toDate);
  if (filter.device) q = q.eq("device", filter.device);
  if (filter.userIds) q = q.in("user_id", filter.userIds);
  const { data, error } = await q.limit(10000);
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  const names = await usernames(rows.map((r) => r.user_id));
  return { entries: rows.map(toEntry), names };
}

export async function weeklyBoard(weekStart: string, opts: { device?: Device; userIds?: string[] }) {
  const { entries, names } = await approvedEntries({ weekStart, ...opts });
  return weeklyTable(entries).map((r) => ({ ...r, username: names.get(r.userId) ?? "?" }));
}

export async function dailyBoard(date: string, device: Device) {
  const { entries, names } = await approvedEntries({ fromDate: date, toDate: date, device });
  return entries
    .sort((a, b) => b.score - a.score || a.submittedAt.localeCompare(b.submittedAt))
    .map((e) => ({ ...e, username: names.get(e.userId) ?? "?" }));
}

export async function userStreak(userId: string, today: string) {
  const { data } = await supabaseAdmin()
    .from("submissions")
    .select("wake_date")
    .eq("user_id", userId)
    .in("status", ["approved", "review"])
    .order("wake_date", { ascending: false })
    .limit(400);
  return currentStreak((data ?? []).map((d) => d.wake_date as string), today);
}

export async function crewMemberIds(crewId: string) {
  const { data } = await supabaseAdmin().from("crew_members").select("user_id").eq("crew_id", crewId);
  return (data ?? []).map((d) => d.user_id as string);
}

export async function userCrews(userId: string) {
  const { data } = await supabaseAdmin().from("crew_members").select("crews(id, name, slug, invite_code, owner_id)").eq("user_id", userId);
  return (data ?? []).map((d) => d.crews as unknown as { id: string; name: string; slug: string; invite_code: string; owner_id: string });
}

/** user id → username (no join: guests' submissions have no profile row). */
export async function usernames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  const out = new Map<string, string>();
  for (let i = 0; i < unique.length; i += 500) {
    const { data } = await supabaseAdmin().from("profiles").select("id, username").in("id", unique.slice(i, i + 500));
    for (const p of data ?? []) out.set(p.id as string, p.username as string);
  }
  return out;
}

/** Opt-in Rough Night Club: people who ticked "Rough night", lowest score first. */
export async function roughNightClub(date: string) {
  const { data } = await supabaseAdmin()
    .from("submissions")
    .select("user_id, device, score")
    .eq("status", "approved")
    .eq("rough_night", true)
    .eq("wake_date", date)
    .order("score", { ascending: true })
    .limit(10);
  const rows = (data ?? []) as { user_id: string; device: Device; score: number }[];
  const names = await usernames(rows.map((r) => r.user_id));
  return rows.map((r) => ({ userId: r.user_id, device: r.device, score: r.score, username: names.get(r.user_id) ?? "?" }));
}
