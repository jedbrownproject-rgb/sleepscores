import Link from "next/link";
import { Page, PageHeader } from "@/components/Board";
import { requireProfile } from "@/lib/supabase/server";
import { profileStats } from "@/lib/profile";
import { dateInTz } from "@/lib/time";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { cookies } from "next/headers";
import { Connections } from "./Connections";
import { deleteAccount, joinProWaitlist, setFeatureOptIn, setTheme, signOut } from "./actions";
import { supabaseAdmin } from "@/lib/supabase/server";
import { features } from "@/lib/features";

const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default async function Me({ searchParams }: { searchParams: Promise<{ error?: string; connect?: string }> }) {
  const me = await requireProfile("/me");
  const stats = await profileStats(me.id, dateInTz(new Date(), me.timezone));
  const { error, connect } = await searchParams;
  const theme = (await cookies()).get("theme")?.value ?? "system";
  return (
    <main>
      <PageHeader eyebrow="Your profile" title={`@${me.username}`}>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="card"><p className="eyebrow">Streak</p><p className="display mt-2 text-[44px]">{stats.streak}<span className="ml-1 font-sans text-[15px] text-muted">nights</span></p></div>
          <div className="card"><p className="eyebrow">Best</p><p className="display mt-2 text-[44px]">{stats.longest}<span className="ml-1 font-sans text-[15px] text-muted">nights</span></p></div>
        </div>
      </PageHeader>
      <Page>
        {stats.badges.length > 0 && <div className="flex flex-wrap gap-2 px-1">{stats.badges.map((b) => <span key={b} className="chip bg-surface">{b}</span>)}</div>}
        {me.is_admin && <Link href="/admin" className="btn-secondary w-full">Admin</Link>}

        <Connections userId={me.id} notice={connect} />

        {features.pro && <ProCard userId={me.id} />}

        <section className="card p-2">
          <p className="eyebrow px-3 pb-1 pt-3">Your nights</p>
          <ul className="divide-y divide-line">
            {stats.subs.slice(0, 30).map((s) => (
              <li key={s.id} className="flex items-center justify-between px-3 py-3">
                <span className="text-[15px]">{day(s.wake_date as string)}<span className="ml-2 text-muted">{DEVICE_INFO[s.device as Device].name}</span></span>
                <span className="font-serif text-[26px] leading-none">{s.score}{s.status === "review" && <span className="ml-2 align-middle font-sans text-[11px] text-warn">checking</span>}</span>
              </li>
            ))}
            {stats.subs.length === 0 && <li className="px-3 py-6 text-center text-muted">No nights yet. Snap your first score tomorrow morning.</li>}
          </ul>
        </section>

        <section className="card space-y-3">
          <p className="eyebrow">Settings</p>
          <div className="flex items-center justify-between rounded-2xl bg-paper px-4 py-2.5">
            <span className="text-[15px]">Appearance</span>
            <div className="segmented">
              {(["system", "light", "dark"] as const).map((t) => (
                <form key={t} action={setTheme.bind(null, t)}>
                  <button className={`segment px-3 py-1.5 ${theme === t ? "segment-active" : ""}`}>{t === "system" ? "Auto" : t === "light" ? "Light" : "Dark"}</button>
                </form>
              ))}
            </div>
          </div>
          <form action={setFeatureOptIn.bind(null, !me.feature_opt_in)}>
            <button className="flex w-full items-center justify-between rounded-2xl bg-paper px-4 py-3.5 text-left text-[15px]">
              <span>Feature me in SleepScores posts</span>
              <span className={`h-6 w-10 rounded-full p-0.5 transition ${me.feature_opt_in ? "bg-ink" : "bg-line"}`}><span className={`block h-5 w-5 rounded-full bg-white shadow transition ${me.feature_opt_in ? "translate-x-4" : ""}`} /></span>
            </button>
          </form>
          <form action={signOut}><button className="btn-secondary w-full">Sign out</button></form>
          <details className="text-[14px] text-muted">
            <summary className="cursor-pointer px-1 py-2">Delete my account</summary>
            <form action={deleteAccount} className="mt-2 space-y-2">
              <p>This permanently deletes your profile, scores and crews. Type your username to confirm.</p>
              <input name="confirm" className="input w-full" placeholder={me.username} />
              {error === "confirm" && <p className="text-red-600">That didn&apos;t match.</p>}
              <button className="w-full rounded-full bg-red-600 px-4 py-3.5 font-semibold text-white">Delete everything</button>
            </form>
          </details>
        </section>
      </Page>
    </main>
  );
}

async function ProCard({ userId }: { userId: string }) {
  const { data } = await supabaseAdmin().from("profiles").select("pro_waitlist_at").eq("id", userId).maybeSingle();
  const joined = !!data?.pro_waitlist_at;
  return (
    <section className="card space-y-3">
      <p className="eyebrow">SleepScores Pro · coming soon</p>
      <p className="text-[15px] text-ink-soft">Extra share-card designs, full history and trends, more streak freezes, multiple devices. The competition itself stays free, forever.</p>
      {joined ? (
        <p className="rounded-2xl bg-mist px-4 py-3 text-[14px]">You&apos;re on the list. Founding members get the best price.</p>
      ) : (
        <form action={joinProWaitlist}><button className="btn w-full">Join the Pro waitlist</button></form>
      )}
    </section>
  );
}
