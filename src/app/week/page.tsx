import Link from "next/link";
import { DeviceTabs, Page, PageHeader, Rows, parseDevice } from "@/components/Board";
import { DEVICE_INFO } from "@/lib/devices";
import { weeklyBoard } from "@/lib/data";
import { MIN_NIGHTS } from "@/lib/scoring";
import { addDays, dateInTz, isWeekLocked, LOCK_TZ, weekLockAt, weekStart } from "@/lib/time";
import { currentProfile } from "@/lib/supabase/server";

const short = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function Week({ searchParams }: { searchParams: Promise<{ device?: string; week?: string }> }) {
  const sp = await searchParams;
  const device = parseDevice(sp.device);
  const profile = await currentProfile();
  const ws = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? weekStart(sp.week) : weekStart(dateInTz(new Date(), LOCK_TZ));
  const rows = await weeklyBoard(ws, { device });
  const locked = isWeekLocked(ws);
  const lock = weekLockAt(ws).toLocaleString("en-AU", { timeZone: LOCK_TZ, weekday: "long", hour: "numeric", minute: "2-digit" });

  return (
    <main>
      <PageHeader eyebrow={`${short(ws)} – ${short(addDays(ws, 6))}`} title={<>The weekly<br />championship</>} sub={locked ? `Final results · ${DEVICE_INFO[device].name}` : `${DEVICE_INFO[device].name} · closes ${lock} (Sydney)`}>
        <DeviceTabs active={device} base="/week" extra={sp.week ? `&week=${ws}` : ""} />
      </PageHeader>
      <Page>
        <Rows
          highlight={profile?.username}
          rows={rows.map((r) => ({ key: r.userId, rank: r.rank, name: r.username, value: r.average.toFixed(1), sub: r.qualified ? `${r.nights} nights` : `${r.nights} of ${MIN_NIGHTS} nights` }))}
        />
        <p className="px-4 pt-2 text-center text-[13px] text-muted">Average over {MIN_NIGHTS}+ nights. Ties go to more nights, then steadier scores, then whoever finished first.</p>
        <div className="flex justify-between px-2 text-[14px] font-medium text-ink-soft">
          <Link href={`/week?device=${device}&week=${addDays(ws, -7)}`}>← Previous week</Link>
          {locked && <Link href={`/week?device=${device}&week=${addDays(ws, 7)}`}>Next week →</Link>}
        </div>
      </Page>
    </main>
  );
}
