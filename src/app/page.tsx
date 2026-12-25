import Link from "next/link";
import { DeviceTabs, Rows, parseDevice } from "@/components/Board";
import { DEVICE_INFO } from "@/lib/devices";
import { approvedEntries, dailyBoard } from "@/lib/data";
import { biggestBounceBack } from "@/lib/scoring";
import { addDays, dateInTz, LOCK_TZ } from "@/lib/time";
import { currentProfile } from "@/lib/supabase/server";

export default async function Today({ searchParams }: { searchParams: Promise<{ device?: string; date?: string }> }) {
  const sp = await searchParams;
  const device = parseDevice(sp.device);
  const profile = await currentProfile();
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : dateInTz(new Date(), profile?.timezone ?? LOCK_TZ);
  const board = await dailyBoard(date, device);
  const { entries, names } = await approvedEntries({ fromDate: addDays(date, -1), toDate: date, device });
  const bounce = biggestBounceBack(entries, date);

  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-4xl font-black">Who slept best?</h1>
      <p className="mt-1 text-zinc-400">Last night · {date} · {DEVICE_INFO[device].metric}</p>
      {!profile && (
        <Link href="/upload" className="btn mt-4 block text-center">Upload your score</Link>
      )}
      <DeviceTabs active={device} base="/" extra={sp.date ? `&date=${date}` : ""} />
      {bounce && (
        <p className="card mb-3 text-sm">📈 Biggest bounce-back: <b>{names.get(bounce.userId)}</b> {bounce.from} → {bounce.to}</p>
      )}
      <Rows highlight={profile?.username} rows={board.map((e, i) => ({ key: e.userId, rank: i + 1, name: e.username, value: String(e.score) }))} />
      <p className="mt-4 text-center text-xs text-zinc-500">The daily board is just for fun. The weekly average (5+ nights) decides the champion.</p>
    </main>
  );
}
