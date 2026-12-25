import { redirect } from "next/navigation";
import { currentProfile, currentUserId } from "@/lib/supabase/server";
import { OnboardForm } from "./OnboardForm";

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!(await currentUserId())) redirect("/login?next=/onboarding");
  if (await currentProfile()) redirect("/upload");
  const { next } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <h1 className="text-3xl font-black">Pick your name</h1>
      <p className="mt-2 text-zinc-400">This is what shows on the leaderboards.</p>
      <OnboardForm next={next ?? "/upload"} />
    </main>
  );
}
