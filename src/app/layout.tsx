import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "SleepScores — who slept best?",
  description: "A free daily sleep score competition. Upload your Oura, WHOOP, Garmin, Apple or Fitbit score and see where you rank.",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#09090b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh pb-20">
        {children}
        <nav className="fixed inset-x-0 bottom-0 flex justify-around border-t border-zinc-800 bg-zinc-950/95 py-3 text-sm backdrop-blur">
          <Link href="/">Today</Link>
          <Link href="/week">Week</Link>
          <Link href="/upload" className="font-bold text-lime-400">＋ Upload</Link>
          <Link href="/crews">Crews</Link>
          <Link href="/me">Me</Link>
        </nav>
      </body>
    </html>
  );
}
