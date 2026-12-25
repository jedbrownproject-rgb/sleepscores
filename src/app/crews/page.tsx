import Link from "next/link";
import { Page, PageHeader } from "@/components/Board";
import { requireProfile } from "@/lib/supabase/server";
import { userCrews } from "@/lib/data";
import { CreateCrew } from "./CreateCrew";

export default async function Crews({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireProfile("/crews");
  const crews = await userCrews(me.id);
  const { error } = await searchParams;
  return (
    <main>
      <PageHeader eyebrow="Private leagues" title="Your crews" sub="Mates, the office, the gym or the golf club. Everyone on one board, whatever they wear." />
      <Page>
        {error && <p className="card text-[15px] text-red-600">{error === "full" ? "That crew is full." : "That invite link doesn't work."}</p>}
        {crews.length > 0 && (
          <ul className="card divide-y divide-line p-2">
            {crews.map((c) => (
              <li key={c.id}>
                <Link href={`/crews/${c.slug}`} className="flex items-center justify-between rounded-2xl px-3 py-4">
                  <span className="text-[17px] font-medium">{c.name}</span>
                  <span className="text-muted">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <CreateCrew />
      </Page>
    </main>
  );
}
