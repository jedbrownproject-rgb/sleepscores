import { requireProfile } from "@/lib/supabase/server";
import { Uploader } from "./Uploader";

export default async function UploadPage() {
  await requireProfile("/upload");
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-3xl font-black">Last night&apos;s score</h1>
      <p className="mt-1 text-zinc-400">Screenshot from Oura, WHOOP, Garmin, Apple or Fitbit, or a photo of your watch.</p>
      <Uploader />
    </main>
  );
}
