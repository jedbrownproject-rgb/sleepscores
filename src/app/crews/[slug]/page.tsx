import { notFound } from "next/navigation";
import { Rows } from "@/components/Board";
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
  const { data: crew } = await supabaseAdmin().from("crews").select("id, name, invite_code, owner_id").eq("slug", slug).maybeSingle();
  if (!crew) notFound();
  const members = await crewMemberIds(crew.id);
  if (!members.includes(me.id)) notFound();

  const ws = weekStart(dateInTz(new Date(), LOCK_TZ));
  const rows = await weeklyBoard(ws, { userIds: members });
  const invite = `${env.siteUrl()}/join/${crew.invite_code}`;

  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">{crew.name}</h1>
      <p className="mt-1 text-zinc-400">This week · {members.length} members</p>
      <CopyLink url={invite} />
      <div className="mt-4">
        <Rows
          highlight={me.username}
          rows={rows.map((r) => ({
            key: r.userId,
            rank: r.rank,
            name: r.username,
            value: r.average.toFixed(1),
            sub: `${DEVICE_INFO[r.device].name} · ${r.qualified ? `${r.nights} nights` : `${r.nights}/${MIN_NIGHTS}`}`,
          }))}
        />
      </div>
      <p className="mt-3 text-xs text-zinc-500">Just for fun: devices score sleep differently, so a crew board mixes apples and Ouras.</p>
      {crew.owner_id !== me.id && (
        <form action={leaveCrew.bind(null, crew.id)} className="mt-8"><button className="text-sm text-zinc-500 underline">Leave crew</button></form>
      )}
    </main>
  );
}
