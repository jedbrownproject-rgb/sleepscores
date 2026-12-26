import { redirect } from "next/navigation";
import { currentProfile, currentUser } from "@/lib/supabase/server";
import { Capture } from "./capture/Capture";

// Home is the camera: open the app, point, snap.
export default async function Home({ searchParams }: { searchParams: Promise<{ vs?: string }> }) {
  const { vs } = await searchParams;
  const user = await currentUser();
  const profile = user ? await currentProfile() : null;
  if (user && !user.isGuest && !profile) redirect("/onboarding?next=/");
  return <Capture guest={!profile} vs={vs && /^[a-z0-9_]{3,20}$/i.test(vs) ? vs.toLowerCase() : undefined} me={profile?.username} />;
}
