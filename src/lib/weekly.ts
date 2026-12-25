import "server-only";
import { supabaseAdmin } from "./supabase/server";
import { DEVICES } from "./devices";
import { approvedEntries } from "./data";
import { mostImproved, NINETY_CLUB, weeklyTable } from "./scoring";
import { addDays } from "./time";

/** Writes final standings + badges for a locked week. Idempotent (upsert). */
export async function snapshotWeek(ws: string) {
  const db = supabaseAdmin();
  const { entries } = await approvedEntries({ weekStart: ws });
  const { entries: prevEntries } = await approvedEntries({ weekStart: addDays(ws, -7) });
  const rows: { week_start: string; board: string; user_id: string; rank: number | null; nights: number; average: number; badges: string[] }[] = [];

  for (const device of DEVICES) {
    const table = weeklyTable(entries.filter((e) => e.device === device));
    const improved = mostImproved(table, weeklyTable(prevEntries.filter((e) => e.device === device)));
    for (const r of table) {
      const badges: string[] = [];
      if (r.rank === 1) badges.push("weekly_champ");
      if (r.qualified && r.exactAverage >= NINETY_CLUB) badges.push("ninety_club");
      if (improved?.userId === r.userId) badges.push("most_improved");
      rows.push({ week_start: ws, board: `device:${device}`, user_id: r.userId, rank: r.rank, nights: r.nights, average: Math.round(r.exactAverage * 100) / 100, badges });
    }
  }

  const { data: crews } = await db.from("crew_members").select("crew_id, user_id");
  const byCrew = new Map<string, Set<string>>();
  for (const m of crews ?? []) {
    if (!byCrew.has(m.crew_id)) byCrew.set(m.crew_id, new Set());
    byCrew.get(m.crew_id)!.add(m.user_id);
  }
  for (const [crewId, members] of byCrew) {
    for (const r of weeklyTable(entries.filter((e) => members.has(e.userId)))) {
      rows.push({ week_start: ws, board: `crew:${crewId}`, user_id: r.userId, rank: r.rank, nights: r.nights, average: Math.round(r.exactAverage * 100) / 100, badges: r.rank === 1 ? ["crew_champ"] : [] });
    }
  }

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("weekly_results").upsert(rows.slice(i, i + 500));
    if (error) throw error;
  }
  return { rows: rows.length };
}
