import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { profileStats } from "@/lib/profile";
import { dateInTz } from "@/lib/time";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { deleteAccount, setFeatureOptIn, signOut } from "./actions";

export default async function Me({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile("/me");
  const stats = await profileStats(me.id, dateInTz(new Date(), me.timezone));
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">@{me.username}</h1>
      <p className="mt-1 text-zinc-400">🔥 {stats.streak}-night streak · best {stats.longest}</p>
      {stats.badges.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{stats.badges.map((b) => <span key={b} className="rounded-full bg-zinc-800 px-3 py-1 text-sm">{b}</span>)}</div>}
      {me.is_admin && <Link href="/admin" className="btn-secondary mt-4 block text-center">Admin</Link>}

      <h2 className="mt-8 font-bold">Your nights</h2>
      <ul className="mt-2 divide-y divide-zinc-800 rounded-2xl bg-zinc-900">
        {stats.subs.slice(0, 30).map((s) => (
          <li key={s.id} className="flex justify-between px-4 py-2 text-sm">
            <span>{s.wake_date} · {DEVICE_INFO[s.device as Device].name}</span>
            <span className="font-bold">{s.score}{s.status === "review" && <span className="ml-2 text-xs text-amber-400">checking</span>}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-bold">Settings</h2>
      <form action={setFeatureOptIn.bind(null, !me.feature_opt_in)} className="mt-2">
        <button className="btn-secondary w-full">{me.feature_opt_in ? "✓ You can be featured in social posts (tap to turn off)" : "Let SleepScores feature me in social posts"}</button>
      </form>
      <form action={signOut} className="mt-2"><button className="btn-secondary w-full">Sign out</button></form>
      <details className="mt-6 text-sm text-zinc-400">
        <summary>Delete my account</summary>
        <form action={deleteAccount} className="mt-3 space-y-2">
          <p>This permanently deletes your profile, scores and crews. Type your username to confirm.</p>
          <input name="confirm" className="input w-full" placeholder={me.username} />
          {error === "confirm" && <p className="text-red-400">That didn&apos;t match.</p>}
          <button className="w-full rounded-xl bg-red-600 px-4 py-3 font-bold text-white">Delete everything</button>
        </form>
      </details>
    </main>
  );
}
