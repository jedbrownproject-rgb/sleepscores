import { DeviceTabs, Rows, parseDevice } from "@/components/Board";
import { DEVICE_INFO } from "@/lib/devices";
import { weeklyBoard } from "@/lib/data";
import { MIN_NIGHTS } from "@/lib/scoring";
import { addDays, dateInTz, isWeekLocked, LOCK_TZ, weekLockAt, weekStart } from "@/lib/time";
import { currentProfile } from "@/lib/supabase/server";

export default async function Week({ searchParams }: { searchParams: Promise<{ device?: string; week?: string }> }) {
  const sp = await searchParams;
  const device = parseDevice(sp.device);
  const profile = await currentProfile();
  const ws = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? weekStart(sp.week) : weekStart(dateInTz(new Date(), LOCK_TZ));
  const rows = await weeklyBoard(ws, { device });
  const locked = isWeekLocked(ws);
  const lock = weekLockAt(ws).toLocaleString("en-AU", { timeZone: LOCK_TZ, weekday: "short", hour: "numeric", minute: "2-digit" });

  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">{DEVICE_INFO[device].name} Weekly Championship</h1>
      <p className="mt-1 text-zinc-400">
        {ws} to {addDays(ws, 6)} · {locked ? "Final results" : `Locks ${lock} Sydney time`}
      </p>
      <DeviceTabs active={device} base="/week" extra={sp.week ? `&week=${ws}` : ""} />
      <Rows
        highlight={profile?.username}
        rows={rows.map((r) => ({
          key: r.userId,
          rank: r.rank,
          name: r.username,
          value: r.average.toFixed(1),
          sub: r.qualified ? `${r.nights} nights` : `${r.nights}/${MIN_NIGHTS} nights`,
        }))}
      />
      <p className="mt-4 text-xs text-zinc-500">
        Ranked by average over {MIN_NIGHTS}+ nights. Ties go to more nights, then steadier scores, then whoever finished first.
      </p>
      <div className="mt-4 flex justify-between text-sm text-zinc-400">
        <a href={`/week?device=${device}&week=${addDays(ws, -7)}`}>← Last week</a>
        {!locked ? null : <a href={`/week?device=${device}&week=${addDays(ws, 7)}`}>Next →</a>}
      </div>
    </main>
  );
}
