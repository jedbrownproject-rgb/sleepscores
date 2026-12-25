// Shared look for share cards and brand graphics (rendered free with next/og).
import type { ReactNode } from "react";

export const LIME = "#a3e635";
export const BG = "#09090b";

export function Frame({ children, footer = "sleepscores · who slept best?" }: { children: ReactNode; footer?: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG, color: "white", padding: 80, fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", fontSize: 44, fontWeight: 800, color: LIME }}>SleepScores</div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", fontSize: 32, color: "#a1a1aa" }}>{footer}</div>
    </div>
  );
}

export function TopList({ rows, ranked = true }: { rows: { name: string; value: string; label?: string }[]; ranked?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", fontSize: 46, background: i === 0 ? "#1a2e05" : "#18181b", borderRadius: 24, padding: "18px 32px" }}>
          {ranked && <div style={{ display: "flex", width: 80, color: i === 0 ? LIME : "#71717a", fontWeight: 800 }}>{i + 1}</div>}
          <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>{r.name}</div>
          {r.label && <div style={{ display: "flex", fontSize: 30, color: "#a1a1aa", marginRight: 24 }}>{r.label}</div>}
          <div style={{ display: "flex", fontWeight: 900 }}>{r.value}</div>
        </div>
      ))}
    </div>
  );
}

export const STORY = { width: 1080, height: 1920 };
export const SQUARE = { width: 1080, height: 1350 }; // Instagram portrait
