import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DEVICE_INFO } from "@/lib/devices";
import { challengeTarget } from "@/lib/challenge";
import { env } from "@/lib/env";

type Props = { params: Promise<{ username: string }> };

// Rich preview in WhatsApp / iMessage / Instagram DMs.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const t = await challengeTarget(username);
  const who = t ? (t.username === "a friend" ? "Your friend" : `@${t.username}`) : "";
  const title = t ? `${who} slept ${t.score}. Think you slept better?` : "Who slept best?";
  const image = `${env.siteUrl()}/api/og/challenge/${encodeURIComponent(username)}`;
  return { title, description: "Snap your sleep score and see who wins. Free, no sign-up.", openGraph: { title, images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", images: [image] } };
}

export default async function Challenge({ params }: Props) {
  const { username } = await params;
  const t = await challengeTarget(username);
  if (!t) notFound();
  return (
    <main className="sky flex min-h-dvh flex-col items-center justify-center px-8 text-center">
      <p className="font-serif text-[24px]">SleepScores</p>
      <p className="eyebrow mt-12">You&apos;ve been challenged</p>
      <h1 className="display mt-4 text-[54px]">{t.username === "a friend" ? "Your friend" : `@${t.username}`} slept</h1>
      <p className="display text-[150px] leading-none">{t.score}</p>
      <p className="mt-2 text-[16px] text-ink-soft">{DEVICE_INFO[t.device].metric} · {DEVICE_INFO[t.device].name}</p>
      <p className="mt-8 max-w-xs text-[17px] text-ink-soft">Think you slept better? Snap your score and find out. Free, no sign-up.</p>
      <Link href={`/?vs=${t.username === "a friend" ? username : t.username}&ref=${t.username === "a friend" ? "" : t.username}&src=challenge`} className="btn mt-8 w-full max-w-xs">Beat {t.score}</Link>
    </main>
  );
}
