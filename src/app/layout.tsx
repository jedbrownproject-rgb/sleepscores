import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { Nav } from "@/components/Nav";
import "./globals.css";

const serif = localFont({ src: "../assets/fonts/InstrumentSerif-Regular.ttf", variable: "--font-instrument-serif", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "SleepScores: who slept best?",
  description: "A free daily sleep score competition. Snap your Oura, WHOOP, Garmin, Apple or Fitbit score and see where you rank.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SleepScores", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#f4f6f9", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body className="min-h-dvh pb-28">
        {children}
        <Nav />
      </body>
    </html>
  );
}
