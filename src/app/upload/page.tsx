import { redirect } from "next/navigation";
import { currentProfile, currentUser } from "@/lib/supabase/server";
import { Uploader } from "./Uploader";

export default async function UploadPage() {
  const user = await currentUser();
  const profile = user ? await currentProfile() : null;
  // Signed in with email/Google but never picked a username: finish that first.
  if (user && !user.isGuest && !profile) redirect("/onboarding?next=/upload");
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">Last night&apos;s score</h1>
      <p className="mt-1 text-zinc-400">Screenshot from Oura, WHOOP, Garmin, Apple or Fitbit, or a photo of your watch.</p>
      {!profile && <p className="mt-2 text-sm text-lime-400">No sign-up needed. See where you rank first.</p>}
      <Uploader guest={!profile} />
    </main>
  );
}
