import { redirect } from "next/navigation";
import { currentProfile, currentUser } from "@/lib/supabase/server";
import { OnboardForm } from "./OnboardForm";

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/onboarding");
  if (await currentProfile()) redirect("/upload");
  const { next } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <h1 className="text-3xl font-black">{user.isGuest ? "Save your spot" : "Pick your name"}</h1>
      <p className="mt-2 text-zinc-400">{user.isGuest ? "Your score goes on the board and your streak starts today." : "This is what shows on the leaderboards."}</p>
      <OnboardForm next={next ?? "/upload"} guest={user.isGuest} />
    </main>
  );
}
