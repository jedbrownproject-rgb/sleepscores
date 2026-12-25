import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { userCrews } from "@/lib/data";
import { CreateCrew } from "./CreateCrew";

export default async function Crews({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile("/crews");
  const crews = await userCrews(me.id);
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">Your crews</h1>
      <p className="mt-1 text-zinc-400">Private leagues for your mates, gym, office or golf club. Everyone&apos;s on one board, whatever device they use.</p>
      {error && <p className="mt-3 text-red-400">{error === "full" ? "That crew is full." : "That invite link doesn't work."}</p>}
      <ul className="mt-6 space-y-2">
        {crews.map((c) => (
          <li key={c.id}><Link href={`/crews/${c.slug}`} className="card block font-semibold">{c.name}</Link></li>
        ))}
      </ul>
      <CreateCrew />
    </main>
  );
}
