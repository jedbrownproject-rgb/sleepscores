import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { Nav } from "@/components/Nav";
import "./globals.css";

const serif = localFont({ src: "../assets/fonts/InstrumentSerif-Regular.ttf", variable: "--font-instrument-serif", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "SleepScores: who slept best?",
  description: "A free daily sleep score competition. Snap your Oura, WHOOP, Garmin, Apple or Fitbit score and see where you rank.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SleepScores", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f9" },
    { media: "(prefers-color-scheme: dark)", color: "#070b16" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // "light" | "dark" pins the theme; anything else follows the phone's setting.
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`} data-theme={theme === "light" || theme === "dark" ? theme : undefined}>
      <body className="min-h-dvh pb-28">
        {children}
        <Nav />
      </body>
    </html>
  );
}
