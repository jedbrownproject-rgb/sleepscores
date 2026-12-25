import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { profileStats } from "@/lib/profile";
import { dateInTz } from "@/lib/time";

export default async function PublicProfile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const { data: p } = await supabaseAdmin().from("profiles").select("id, username, timezone").eq("username", username.toLowerCase()).maybeSingle();
  if (!p) notFound();
  const stats = await profileStats(p.id, dateInTz(new Date(), p.timezone));
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">@{p.username}</h1>
      <p className="mt-1 text-zinc-400">🔥 {stats.streak}-night streak · best {stats.longest}</p>
      <div className="mt-4 flex flex-wrap gap-2">{stats.badges.map((b) => <span key={b} className="rounded-full bg-zinc-800 px-3 py-1 text-sm">{b}</span>)}</div>
      {stats.titles.length > 0 && (
        <ul className="mt-6 space-y-1 text-sm">{stats.titles.map((t) => <li key={t}>👑 {t}</li>)}</ul>
      )}
    </main>
  );
}
