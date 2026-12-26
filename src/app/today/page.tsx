import { DeviceTabs, Page, PageHeader, Rows, parseDevice } from "@/components/Board";
import { DEVICE_INFO } from "@/lib/devices";
import { approvedEntries, dailyBoard, roughNightClub } from "@/lib/data";
import { biggestBounceBack } from "@/lib/scoring";
import { addDays, dateInTz, LOCK_TZ } from "@/lib/time";
import Link from "next/link";
import { currentProfile, supabaseAdmin } from "@/lib/supabase/server";
import { ouraEnabled } from "@/lib/oura";
import { features } from "@/lib/features";

function nice(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

export default async function Today({ searchParams }: { searchParams: Promise<{ device?: string; date?: string }> }) {
  const sp = await searchParams;
  const device = parseDevice(sp.device);
  const profile = await currentProfile();
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : dateInTz(new Date(), profile?.timezone ?? LOCK_TZ);
  const board = await dailyBoard(date, device);
  const { entries, names } = await approvedEntries({ fromDate: addDays(date, -1), toDate: date, device });
  const bounce = biggestBounceBack(entries, date);
  const rough = features.rough ? await roughNightClub(date) : [];
  let offerConnect = false;
  if (profile && ouraEnabled()) {
    const { count } = await supabaseAdmin().from("wearable_connections").select("user_id", { count: "exact", head: true }).eq("user_id", profile.id);
    offerConnect = (count ?? 0) === 0;
  }

  return (
    <main>
      <PageHeader eyebrow={nice(date)} title={<>Who slept<br />best?</>} sub={`${DEVICE_INFO[device].metric}, last night`}>
        <DeviceTabs active={device} base="/today" extra={sp.date ? `&date=${date}` : ""} />
      </PageHeader>
      <Page>
        {offerConnect && (
          <Link href="/me" className="card flex items-center justify-between">
            <span><span className="eyebrow block">Wear an Oura?</span><span className="mt-1 block text-[15px]">Skip the photo tomorrow. Connect it once.</span></span>
            <span className="text-muted">→</span>
          </Link>
        )}
        {bounce && (
          <div className="card flex items-center justify-between">
            <div>
              <p className="eyebrow">Biggest bounce-back</p>
              <p className="mt-1 text-[16px] font-medium">{names.get(bounce.userId)}</p>
            </div>
            <p className="font-serif text-[28px]">{bounce.from} <span className="text-muted">→</span> {bounce.to}</p>
          </div>
        )}
        <Rows highlight={profile?.username} rows={board.map((e, i) => ({ key: e.userId, rank: i + 1, name: e.username, value: String(e.score), sub: e.verified ? "✓ Verified" : undefined }))} />
        {rough.length > 0 && (
          <section className="card">
            <p className="eyebrow">Rough Night Club 😴</p>
            <p className="mt-1 text-[14px] text-muted">Brave souls who owned it. Tick &ldquo;Rough night&rdquo; when you upload to join.</p>
            <ul className="mt-3 divide-y divide-line">
              {rough.map((r) => (
                <li key={r.userId} className="flex items-center justify-between py-2.5">
                  <span className="text-[15px] font-medium">{r.username}<span className="ml-2 text-[13px] text-muted">{DEVICE_INFO[r.device].name}</span></span>
                  <span className="font-serif text-[26px]">{r.score}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="px-4 pt-2 text-center text-[13px] text-muted">The daily board is just for fun. The weekly average over 5+ nights crowns the champion.</p>
      </Page>
    </main>
  );
}
