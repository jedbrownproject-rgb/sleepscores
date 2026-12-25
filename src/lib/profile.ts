import "server-only";
import { supabaseAdmin } from "./supabase/server";
import { BADGE_LABELS, currentStreak, longestStreak, streakBadges, type Badge } from "./scoring";

export async function profileStats(userId: string, today: string) {
  const db = supabaseAdmin();
  const { data: subs } = await db
    .from("submissions")
    .select("id, device, score, wake_date, status")
    .eq("user_id", userId)
    .in("status", ["approved", "review"])
    .order("wake_date", { ascending: false })
    .limit(400);
  const dates = (subs ?? []).map((s) => s.wake_date as string);
  const { data: results } = await db.from("weekly_results").select("week_start, board, badges").eq("user_id", userId);
  const earned = new Set<Badge>(streakBadges(longestStreak(dates)));
  const titles: string[] = [];
  for (const r of results ?? []) {
    for (const b of r.badges as string[]) if (b in BADGE_LABELS) earned.add(b as Badge);
    if ((r.badges as string[]).includes("weekly_champ")) titles.push(`${(r.board as string).replace("device:", "")} champion, week of ${r.week_start}`);
  }
  return {
    subs: subs ?? [],
    streak: currentStreak(dates, today),
    longest: longestStreak(dates),
    badges: [...earned].map((b) => BADGE_LABELS[b]),
    titles,
  };
}
