// Pure mapping from Oura's daily_sleep response to our nightly entries (tested).
export type OuraDailySleep = { day?: unknown; score?: unknown };

export function mapOuraDailySleep(data: OuraDailySleep[]): { wakeDate: string; score: number }[] {
  const out = new Map<string, number>();
  for (const d of data) {
    if (typeof d.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.day)) continue;
    if (typeof d.score !== "number" || !Number.isInteger(d.score) || d.score < 0 || d.score > 100) continue;
    out.set(d.day, d.score); // one per day; last wins
  }
  return [...out.entries()].map(([wakeDate, score]) => ({ wakeDate, score })).sort((a, b) => a.wakeDate.localeCompare(b.wakeDate));
}
