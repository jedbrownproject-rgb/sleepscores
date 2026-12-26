// Shared look for share cards and brand graphics (rendered free with next/og).
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";

export const INK = "#0b1633";
export const MUTED = "#6b7489";

const dir = () => join(process.cwd(), "src/assets/fonts");
let loaded: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }[]> | null = null;
/** Inter for text, Instrument Serif for big numbers and headlines (both SIL OFL). Inter listed first = default. */
export function fonts() {
  loaded ??= Promise.all([
    readFile(join(dir(), "Inter-400.woff")).then((data) => ({ name: "Inter", data, weight: 400 as const, style: "normal" as const })),
    readFile(join(dir(), "Inter-600.woff")).then((data) => ({ name: "Inter", data, weight: 600 as const, style: "normal" as const })),
    readFile(join(dir(), "InstrumentSerif-Regular.ttf")).then((data) => ({ name: "Serif", data, weight: 400 as const, style: "normal" as const })),
  ]);
  return loaded;
}

const SKY = "radial-gradient(120% 70% at 85% 0%, rgba(246,231,216,0.95) 0%, rgba(246,231,216,0) 60%), linear-gradient(180deg, #dbe4f1 0%, #eef2f7 60%, #f4f6f9 100%)";

export function Frame({ children, footer }: { children: ReactNode; footer?: string }) {
  footer ??= "sleepscores · who slept best?";
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", backgroundImage: SKY, color: INK, padding: 88, fontFamily: "Inter" }}>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: 52 }}>SleepScores</div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", fontSize: 30, color: MUTED, letterSpacing: 1 }}>{footer}</div>
    </div>
  );
}

export function TopList({ rows, ranked = true }: { rows: { name: string; value: string; label?: string }[]; ranked?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", background: "white", borderRadius: 48, padding: "16px 40px", boxShadow: "0 24px 60px -24px rgba(11,22,51,0.25)" }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", padding: "26px 0", borderTop: i === 0 ? "none" : "2px solid #e3e7ee" }}>
          {ranked && <div style={{ display: "flex", width: 72, fontFamily: "Serif", fontSize: 52, color: i === 0 ? INK : MUTED }}>{i + 1}</div>}
          <div style={{ display: "flex", flex: 1, fontSize: 40, fontWeight: 600 }}>{r.name}</div>
          {r.label && <div style={{ display: "flex", fontSize: 30, color: MUTED, marginRight: 28 }}>{r.label}</div>}
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 72, lineHeight: 1 }}>{r.value}</div>
        </div>
      ))}
    </div>
  );
}

export const STORY = { width: 1080, height: 1920 };
export const SQUARE = { width: 1080, height: 1350 }; // Instagram portrait
