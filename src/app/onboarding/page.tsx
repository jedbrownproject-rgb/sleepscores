import { redirect } from "next/navigation";
import { currentProfile, currentUser } from "@/lib/supabase/server";
import { OnboardForm } from "./OnboardForm";

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/onboarding");
  if (await currentProfile()) redirect("/upload");
  const { next } = await searchParams;
  return (
    <main className="sky min-h-dvh px-5 pb-10 pt-[max(28px,env(safe-area-inset-top))]">
      <div className="mx-auto max-w-md">
        <p className="font-serif text-[22px]">SleepScores</p>
        <h1 className="display mt-8 text-[52px]">{user.isGuest ? <>Save your<br />spot</> : <>Pick your<br />name</>}</h1>
        <p className="mt-3 text-[16px] text-ink-soft">{user.isGuest ? "Your score goes on the board and your streak starts today." : "This is what shows on the leaderboards."}</p>
        <OnboardForm next={next ?? "/"} guest={user.isGuest} />
      </div>
    </main>
  );
}
