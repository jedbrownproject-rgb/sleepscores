import { notFound } from "next/navigation";
import { Page, PageHeader, Rows } from "@/components/Board";
import { DEVICE_INFO } from "@/lib/devices";
import { crewMemberIds, weeklyBoard } from "@/lib/data";
import { MIN_NIGHTS } from "@/lib/scoring";
import { dateInTz, LOCK_TZ, weekStart } from "@/lib/time";
import { requireProfile, supabaseAdmin } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { leaveCrew } from "../actions";
import { CopyLink } from "./CopyLink";

export default async function CrewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const me = await requireProfile(`/crews/${slug}`);
  const { data: crew } = await supabaseAdmin().from("crews").select("id, name, invite_code, owner_id, brand_color, logo_url, is_paid").eq("slug", slug).maybeSingle();
  if (!crew) notFound();
  const members = await crewMemberIds(crew.id);
  if (!members.includes(me.id)) notFound();

  const ws = weekStart(dateInTz(new Date(), LOCK_TZ));
  const rows = await weeklyBoard(ws, { userIds: members });
  const invite = `${env.siteUrl()}/join/${crew.invite_code}`;

  return (
    <main>
      <PageHeader eyebrow={`This week · ${members.length} members${crew.is_paid ? " · Official crew" : ""}`} title={crew.name} accent={crew.brand_color as string | null}>
        <CopyLink url={invite} />
      </PageHeader>
      <Page>
        <Rows
          highlight={me.username}
          rows={rows.map((r) => ({
            key: r.userId,
            rank: r.rank,
            name: r.username,
            value: r.average.toFixed(1),
            sub: `${DEVICE_INFO[r.device].name} · ${r.qualified ? `${r.nights} nights` : `${r.nights} of ${MIN_NIGHTS}`}`,
          }))}
          empty="Nobody in this crew has posted yet this week."
        />
        <p className="px-4 pt-2 text-center text-[13px] text-muted">Just for fun: every device scores sleep a little differently.</p>
        {(crew.owner_id === me.id || me.is_admin) && (
          <a href={`/api/graphics/crew?crew=${slug}`} target="_blank" className="btn-secondary w-full">Champion of the Week graphic</a>
        )}
        {crew.owner_id !== me.id && (
          <form action={leaveCrew.bind(null, crew.id)} className="pt-4 text-center"><button className="text-[14px] text-muted underline-offset-4 hover:underline">Leave crew</button></form>
        )}
      </Page>
    </main>
  );
}
