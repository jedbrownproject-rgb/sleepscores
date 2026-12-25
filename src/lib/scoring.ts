// Deterministic competition rules. AI only reads screenshots; everything
// here is plain code so results are reproducible and testable.
import type { Device } from "./devices";
import { addDays, daysBetween } from "./time";

export const MIN_NIGHTS = 5;
export const NINETY_CLUB = 90;
export const STREAK_BADGES = [7, 30, 100] as const;

export type Entry = {
  userId: string;
  device: Device;
  wakeDate: string; // YYYY-MM-DD
  score: number;
  submittedAt: string; // ISO instant
};

export type WeeklyRow = {
  userId: string;
  device: Device;
  nights: number;
  average: number; // rounded to 1 dp for display; ranking uses exact
  exactAverage: number;
  stdDev: number;
  lastSubmittedAt: string;
  qualified: boolean;
  rank: number | null; // only qualified rows are ranked
};

function stats(scores: number[]) {
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length;
  return { mean, sd: Math.sqrt(variance) };
}

/**
 * Weekly table. One entry per user per night is enforced upstream; if
 * duplicates slip through, only the earliest submission for a night counts.
 * Ties: higher average → more nights → lower std dev → earliest final submission.
 */
export function weeklyTable(entries: Entry[]): WeeklyRow[] {
  const byUser = new Map<string, Entry[]>();
  for (const e of entries) {
    const list = byUser.get(e.userId) ?? [];
    list.push(e);
    byUser.set(e.userId, list);
  }
  const rows: WeeklyRow[] = [];
  for (const [userId, list] of byUser) {
    const perNight = new Map<string, Entry>();
    for (const e of [...list].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))) {
      if (!perNight.has(e.wakeDate)) perNight.set(e.wakeDate, e);
    }
    const nightsList = [...perNight.values()];
    const { mean, sd } = stats(nightsList.map((e) => e.score));
    const last = nightsList.map((e) => e.submittedAt).sort().at(-1)!;
    rows.push({
      userId,
      device: nightsList[nightsList.length - 1].device,
      nights: nightsList.length,
      exactAverage: mean,
      average: Math.round(mean * 10) / 10,
      stdDev: sd,
      lastSubmittedAt: last,
      qualified: nightsList.length >= MIN_NIGHTS,
      rank: null,
    });
  }
  rows.sort(compareRows);
  let rank = 0;
  for (const r of rows) if (r.qualified) r.rank = ++rank;
  return rows;
}

function compareRows(a: WeeklyRow, b: WeeklyRow): number {
  if (a.qualified !== b.qualified) return a.qualified ? -1 : 1;
  return (
    b.exactAverage - a.exactAverage ||
    b.nights - a.nights ||
    a.stdDev - b.stdDev ||
    a.lastSubmittedAt.localeCompare(b.lastSubmittedAt) ||
    a.userId.localeCompare(b.userId)
  );
}

/** Current streak: consecutive nights ending today or yesterday (user's local date). */
export function currentStreak(wakeDates: string[], today: string): number {
  const set = new Set(wakeDates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function longestStreak(wakeDates: string[]): number {
  const sorted = [...new Set(wakeDates)].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && daysBetween(sorted[i - 1], sorted[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export type Badge = "streak_7" | "streak_30" | "streak_100" | "ninety_club" | "weekly_champ" | "most_improved";

export const BADGE_LABELS: Record<Badge, string> = {
  streak_7: "🔥 7-night streak",
  streak_30: "🔥 30-night streak",
  streak_100: "🔥 100-night streak",
  ninety_club: "90 Club",
  weekly_champ: "👑 Weekly Champ",
  most_improved: "📈 Most Improved",
};

export function streakBadges(longest: number): Badge[] {
  return STREAK_BADGES.filter((n) => longest >= n).map((n) => `streak_${n}` as Badge);
}

/** Most improved per device: biggest rise in weekly average; both weeks must qualify. */
export function mostImproved(thisWeek: WeeklyRow[], lastWeek: WeeklyRow[]): { userId: string; delta: number } | null {
  const prev = new Map(lastWeek.filter((r) => r.qualified).map((r) => [r.userId, r.exactAverage]));
  let best: { userId: string; delta: number } | null = null;
  for (const r of thisWeek) {
    if (!r.qualified || !prev.has(r.userId)) continue;
    const delta = r.exactAverage - prev.get(r.userId)!;
    if (delta > 0 && (!best || delta > best.delta)) best = { userId: r.userId, delta: Math.round(delta * 10) / 10 };
  }
  return best;
}

/** Biggest bounce-back for a date: largest jump from the user's previous night. */
export function biggestBounceBack(entries: Entry[], date: string): { userId: string; device: Device; from: number; to: number } | null {
  const key = (e: Entry) => `${e.userId}|${e.wakeDate}`;
  const map = new Map(entries.map((e) => [key(e), e]));
  let best: { userId: string; device: Device; from: number; to: number } | null = null;
  for (const e of entries) {
    if (e.wakeDate !== date) continue;
    const prev = map.get(`${e.userId}|${addDays(date, -1)}`);
    if (!prev || prev.device !== e.device) continue;
    const jump = e.score - prev.score;
    if (jump > 0 && (!best || jump > best.to - best.from)) best = { userId: e.userId, device: e.device, from: prev.score, to: e.score };
  }
  return best;
}

/** Top score per device for one night (ties → earliest submission). */
export function topByDevice(entries: Entry[], date: string): Map<Device, Entry> {
  const out = new Map<Device, Entry>();
  for (const e of entries) {
    if (e.wakeDate !== date) continue;
    const cur = out.get(e.device);
    if (!cur || e.score > cur.score || (e.score === cur.score && e.submittedAt < cur.submittedAt)) out.set(e.device, e);
  }
  return out;
}
