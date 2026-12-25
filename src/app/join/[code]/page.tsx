import { notFound } from "next/navigation";
import { joinCrew } from "@/app/crews/actions";
import { supabaseAdmin } from "@/lib/supabase/server";

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const db = supabaseAdmin();
  const { data: crew } = await db.from("crews").select("id, name").eq("invite_code", code).maybeSingle();
  if (!crew) notFound();
  const { count } = await db.from("crew_members").select("user_id", { count: "exact", head: true }).eq("crew_id", crew.id);
  return (
    <main className="sky flex min-h-dvh flex-col items-center justify-center px-8 text-center">
      <p className="eyebrow">You&apos;re invited to</p>
      <h1 className="display mt-4 text-[60px]">{crew.name}</h1>
      <p className="mt-5 max-w-xs text-[17px] text-ink-soft">
        A weekly sleep score competition with {count ?? 0} {count === 1 ? "member" : "members"}. Snap your score each morning and see who sleeps best.
      </p>
      <form action={joinCrew.bind(null, code)} className="mt-10 w-full max-w-xs"><button className="btn w-full">Join the crew</button></form>
      <p className="mt-6 text-[13px] text-muted">Free. No prizes, just bragging rights.</p>
    </main>
  );
}
