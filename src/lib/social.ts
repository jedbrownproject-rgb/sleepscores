import "server-only";
import { supabaseAdmin } from "./supabase/server";
import { DEVICES, DEVICE_INFO } from "./devices";
import { dailyBoard, weeklyBoard } from "./data";
import { env } from "./env";
import { addDays, zonedTime } from "./time";

/** Users who opted in to being named in brand posts. */
export async function featureableUserIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data } = await supabaseAdmin().from("profiles").select("id").in("id", ids).eq("feature_opt_in", true);
  return new Set((data ?? []).map((d) => d.id as string));
}

/** Posting time: the biggest timezone group's local slot. v1: Sydney until another region grows. */
export async function postingZone(): Promise<string> {
  const { data } = await supabaseAdmin().from("profiles").select("timezone").limit(5000);
  const counts = new Map<string, number>();
  for (const r of data ?? []) counts.set(r.timezone as string, (counts.get(r.timezone as string) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Australia/Sydney";
}

/** Creates (idempotently) today's daily draft: one image per device that has scores. */
export async function draftDailyPost(date: string) {
  const parts: string[] = [];
  const images: string[] = [];
  for (const device of DEVICES) {
    const board = await dailyBoard(date, device);
    if (board.length === 0) continue;
    images.push(`${env.siteUrl()}/api/graphics/daily?date=${date}&device=${device}`);
    parts.push(`${DEVICE_INFO[device].name}: top score ${board[0].score} (${board.length} sleepers)`);
  }
  if (images.length === 0) return null;
  const caption = `Who slept best last night? 😴\n\n${parts.join("\n")}\n\nUpload yours and join a crew. Link in bio.\n#sleepscore #oura #whoop #garmin #sleep`;
  const tz = await postingZone();
  return upsertDraft("daily", date, images, caption, zonedTime(date, 12, tz));
}

/** Weekly champions draft for a locked week, scheduled for Monday 18:00. */
export async function draftWeeklyPost(weekStartDate: string) {
  const lines: string[] = [];
  for (const device of DEVICES) {
    const top = (await weeklyBoard(weekStartDate, { device })).find((r) => r.rank === 1);
    if (top) lines.push(`${DEVICE_INFO[device].name}: ${top.average.toFixed(1)} average`);
  }
  if (lines.length === 0) return null;
  const caption = `👑 This week's sleep champions are in!\n\n${lines.join("\n")}\n\nNew week starts now. Who's taking the crown?\n#sleepscore #sleep #oura #whoop`;
  const tz = await postingZone();
  return upsertDraft("weekly", weekStartDate, [`${env.siteUrl()}/api/graphics/weekly?week=${weekStartDate}`], caption, zonedTime(addDays(weekStartDate, 7), 18, tz));
}

async function upsertDraft(kind: string, forDate: string, images: string[], caption: string, scheduledFor: Date) {
  const db = supabaseAdmin();
  const { data: existing } = await db.from("social_posts").select("id, status").eq("kind", kind).eq("for_date", forDate).maybeSingle();
  if (existing && existing.status !== "draft") return existing; // never touch approved/posted ones
  const row = { kind, for_date: forDate, image_url: images.join("\n"), caption, scheduled_for: scheduledFor.toISOString() };
  const { data } = existing
    ? await db.from("social_posts").update(row).eq("id", existing.id).select().single()
    : await db.from("social_posts").insert(row).select().single();
  return data;
}
