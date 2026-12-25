import { notFound } from "next/navigation";
import { Page, PageHeader } from "@/components/Board";
import { supabaseAdmin } from "@/lib/supabase/server";
import { profileStats } from "@/lib/profile";
import { dateInTz } from "@/lib/time";

export default async function PublicProfile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const { data: p } = await supabaseAdmin().from("profiles").select("id, username, timezone").eq("username", username.toLowerCase()).maybeSingle();
  if (!p) notFound();
  const stats = await profileStats(p.id, dateInTz(new Date(), p.timezone));
  return (
    <main>
      <PageHeader eyebrow="Sleeper" title={`@${p.username}`} sub={`${stats.streak}-night streak · best ${stats.longest}`} />
      <Page>
        {stats.badges.length > 0 && <div className="flex flex-wrap gap-2 px-1">{stats.badges.map((b) => <span key={b} className="chip bg-surface">{b}</span>)}</div>}
        {stats.titles.length > 0 && (
          <div className="card">
            <p className="eyebrow">Hall of fame</p>
            <ul className="mt-3 space-y-2 text-[15px]">{stats.titles.map((t) => <li key={t}>👑 {t}</li>)}</ul>
          </div>
        )}
      </Page>
    </main>
  );
}
