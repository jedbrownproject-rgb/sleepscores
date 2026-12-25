import { joinCrew } from "@/app/crews/actions";
import { supabaseAdmin } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { data: crew } = await supabaseAdmin().from("crews").select("name").eq("invite_code", code).maybeSingle();
  if (!crew) notFound();
  return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <p className="text-zinc-400">You&apos;ve been invited to</p>
      <h1 className="mt-2 text-4xl font-black">{crew.name}</h1>
      <p className="mt-4 text-zinc-300">A weekly sleep score competition. Upload your score each morning and see who sleeps best.</p>
      <form action={joinCrew.bind(null, code)} className="mt-8"><button className="btn w-full">Join the crew</button></form>
    </main>
  );
}
