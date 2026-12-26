// Personal share cards. Designed from what gets shared: one big number, a brag line
// (rank / percentile), a streak, and a challenge to friends. Three styles:
//  - night:   9:16 Story card, dark night sky (default: reads well on any feed)
//  - dawn:    9:16 Story card, light dawn sky
//  - sticker: transparent PNG to drop over your own photo (the Strava trick)
// Story cards keep text out of Instagram's top ~250px and bottom ~340px.
import "server-only";
import { DEVICE_INFO, type Device } from "./devices";
import { dailyBoard, userStreak } from "./data";
import { previewRank } from "./guest";
import { supabaseAdmin } from "./supabase/server";
import { addDays } from "./time";
import type { Outcome } from "./versusLogic";

export type CardStyle = "night" | "dawn" | "sticker" | "vs";
export const CARD_STYLES: CardStyle[] = ["night", "dawn", "sticker", "vs"];

export type CardData = {
  userId: string;
  username: string | null;
  device: Device;
  score: number;
  rank: number | null;
  total: number;
  better: number | null; // % of today's same-device sleepers you beat
  streak: number;
  week: (number | null)[]; // last 7 nights, oldest first, today last
  weekLabels: string[];
  wakeDate: string;
};

export async function loadCard(submissionId: string, viewerId: string | null): Promise<CardData | null> {
  const db = supabaseAdmin();
  const { data: s } = await db.from("submissions").select("user_id, device, score, wake_date, status").eq("id", submissionId).maybeSingle();
  if (!s || !s.device || s.score === null) return null;
  if (s.status !== "approved" && viewerId !== s.user_id) return null;
  const device = s.device as Device;
  const { data: owner } = await db.from("profiles").select("username").eq("id", s.user_id).maybeSingle();

  const board = await dailyBoard(s.wake_date, device);
  const pos = board.findIndex((e) => e.userId === s.user_id);
  let rank: number | null = null;
  let total = board.length;
  if (pos >= 0) rank = pos + 1;
  else {
    const p = await previewRank(device, s.wake_date, s.score, s.user_id);
    rank = p.rank;
    total = p.total;
  }
  const better = total >= 5 && rank ? Math.round(((total - rank) / (total - 1)) * 100) : null;

  const from = addDays(s.wake_date, -6);
  const { data: hist } = await db.from("submissions").select("wake_date, score").eq("user_id", s.user_id).in("status", ["approved", "review", "guest"]).gte("wake_date", from).lte("wake_date", s.wake_date);
  const byDate = new Map((hist ?? []).map((h) => [h.wake_date as string, h.score as number]));
  const week = Array.from({ length: 7 }, (_, i) => byDate.get(addDays(from, i)) ?? null);
  const weekLabels = Array.from({ length: 7 }, (_, i) => "SMTWTFS"[new Date(addDays(from, i) + "T12:00:00Z").getUTCDay()]);

  return { userId: s.user_id as string, username: owner?.username ?? null, device, score: s.score, rank, total, better, streak: await userStreak(s.user_id, s.wake_date), week, weekLabels, wakeDate: s.wake_date };
}

type Palette = { bg: string; ink: string; muted: string; panel: string; line: string; ringTrack: string; ring: string; bar: string; barToday: string };
const NIGHT: Palette = {
  bg: "radial-gradient(90% 55% at 80% 8%, rgba(129,120,214,0.45) 0%, rgba(129,120,214,0) 60%), radial-gradient(70% 45% at 10% 30%, rgba(70,110,200,0.25) 0%, rgba(70,110,200,0) 70%), linear-gradient(180deg, #0d1534 0%, #080d20 55%, #05070f 100%)",
  ink: "#eef1f8", muted: "#8f99b3", panel: "rgba(255,255,255,0.06)", line: "rgba(255,255,255,0.10)", ringTrack: "rgba(255,255,255,0.12)", ring: "#e9e3ff", bar: "rgba(255,255,255,0.22)", barToday: "#e9e3ff",
};
const DAWN: Palette = {
  bg: "radial-gradient(110% 60% at 85% 0%, rgba(246,222,200,0.95) 0%, rgba(246,222,200,0) 60%), linear-gradient(180deg, #d9e3f1 0%, #eef2f7 60%, #f6f7fa 100%)",
  ink: "#0b1633", muted: "#6b7489", panel: "rgba(255,255,255,0.85)", line: "#e3e7ee", ringTrack: "rgba(11,22,51,0.10)", ring: "#0b1633", bar: "rgba(11,22,51,0.16)", barToday: "#0b1633",
};

function Ring({ score, size, stroke, p }: { score: number; size: number; stroke: number; p: Palette }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, score / 100));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", top: 0, left: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.ringTrack} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.ring} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

function Week({ week, labels, p, height = 120, width = 560 }: { week: (number | null)[]; labels: string[]; p: Palette; height?: number; width?: number }) {
  const vals = week.filter((v): v is number => v !== null);
  const lo = Math.min(...vals, 100) - 8;
  const hi = Math.max(...vals, 0);
  const h = (v: number) => Math.max(14, ((v - lo) / Math.max(1, hi - lo)) * height);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 18, height: height + 44, width }}>
      {week.map((v, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, gap: 12 }}>
          <div style={{ display: "flex", width: "100%", height: v === null ? 8 : h(v), borderRadius: 10, background: i === 6 ? p.barToday : v === null ? p.line : p.bar }} />
          <div style={{ display: "flex", fontSize: 24, color: p.muted }}>{labels[i]}</div>
        </div>
      ))}
    </div>
  );
}

const brag = (d: CardData) => (d.rank ? (d.rank === 1 ? "Best sleeper today" : `#${d.rank} of ${d.total} today`) : "Ranked once checked");

export function StoryCard({ d, style }: { d: CardData; style: "night" | "dawn" }) {
  const p = style === "night" ? NIGHT : DAWN;
  const info = DEVICE_INFO[d.device];
  const sub = [d.better !== null && d.rank !== 1 ? `Better than ${d.better}% of ${info.name} sleepers` : `${info.name} sleepers`, d.streak > 1 ? `🔥 ${d.streak} nights` : null].filter(Boolean).join("   ·   ");
  return (
    // 1080×1920. Content sits between y≈260 and y≈1560 so Instagram's top/bottom UI never covers it.
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", backgroundImage: p.bg, color: p.ink, fontFamily: "Inter", padding: "260px 90px 360px" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 60 }}>SleepScores</div>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: p.muted }}>
          {d.username ? `@${d.username}` : "Last night"}  ·  {info.name}
        </div>
      </div>

      <div style={{ display: "flex", position: "relative", width: 560, height: 560, marginTop: 70, alignItems: "center", justifyContent: "center" }}>
        <Ring score={d.score} size={560} stroke={20} p={p} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 300, lineHeight: 0.9, letterSpacing: -10 }}>{d.score}</div>
          <div style={{ display: "flex", fontSize: 28, color: p.muted, marginTop: 10 }}>{info.metric}</div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 64, gap: 22 }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 88, lineHeight: 1, letterSpacing: -1 }}>{brag(d)}</div>
        <div style={{ display: "flex", fontSize: 30, color: p.muted }}>{sub}</div>
      </div>

      <div style={{ display: "flex", marginTop: 60 }}>
        <Week week={d.week} labels={d.weekLabels} p={p} height={110} width={520} />
      </div>

      <div style={{ display: "flex", marginTop: "auto", fontSize: 32, color: p.ink, background: p.panel, border: `2px solid ${p.line}`, borderRadius: 999, padding: "22px 44px" }}>
        Think you slept better? Prove it.
      </div>
    </div>
  );
}

/** Transparent sticker: drop it on your own bed selfie, coffee or sunrise. */
export function StickerCard({ d }: { d: CardData }) {
  const info = DEVICE_INFO[d.device];
  const p: Palette = { ...NIGHT, ink: "#ffffff", muted: "rgba(255,255,255,0.75)", ringTrack: "rgba(255,255,255,0.25)", ring: "#ffffff", bar: "rgba(255,255,255,0.35)", barToday: "#ffffff", line: "rgba(255,255,255,0.25)" };
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#fff", textShadow: "0 2px 18px rgba(0,0,0,0.45)" }}>
        <div style={{ display: "flex", position: "relative", width: 520, height: 520, alignItems: "center", justifyContent: "center" }}>
          <Ring score={d.score} size={520} stroke={20} p={p} />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ display: "flex", fontFamily: "Serif", fontSize: 280, lineHeight: 0.9, letterSpacing: -8 }}>{d.score}</div>
            <div style={{ display: "flex", fontSize: 28, marginTop: 6 }}>{info.name} · {info.metric}</div>
          </div>
        </div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 76, marginTop: 36 }}>{brag(d)}</div>
        {d.streak > 1 && <div style={{ display: "flex", fontSize: 30, marginTop: 8 }}>🔥 {d.streak}-night streak</div>}
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 40, marginTop: 28, opacity: 0.9 }}>SleepScores</div>
      </div>
    </div>
  );
}

/** Head-to-head: "Me 82 vs @sam 87". Story size, night palette. */
export function VersusCard({ d, rival, outcome }: { d: CardData; rival: { username: string; score: number; device: Device }; outcome: Outcome }) {
  const p = NIGHT;
  const win = outcome.result === "win";
  const tie = outcome.result === "draw";
  const sub = (delta: number | null, dev: Device) => (outcome.mode === "same" ? "" : `${DEVICE_INFO[dev].name}${delta !== null ? ` · ${delta >= 0 ? "+" : ""}${delta} vs avg` : ""}`);
  const col = (label: string, score: number, lead: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: 260, lineHeight: 0.9, color: lead ? p.ink : p.muted, letterSpacing: -8 }}>{score}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 34, color: p.muted, marginTop: 18 }}>
        {label.split("\n").map((l, i) => <div key={i} style={{ display: "flex", fontSize: i ? 26 : 34 }}>{l}</div>)}
      </div>
    </div>
  );
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", backgroundImage: p.bg, color: p.ink, fontFamily: "Inter", padding: "260px 80px 360px" }}>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: 60 }}>SleepScores</div>
      <div style={{ display: "flex", marginTop: 14, fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: p.muted }}>Head to head · {DEVICE_INFO[d.device].name}</div>
      <div style={{ display: "flex", alignItems: "center", width: "100%", marginTop: 150 }}>
        {col(`${d.username ? `@${d.username}` : "Me"}${sub(outcome.myDelta, d.device) ? `\n${sub(outcome.myDelta, d.device)}` : ""}`, d.score, win || tie)}
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 64, color: p.muted, margin: "0 10px 60px" }}>vs</div>
        {col(`${rival.username === "a friend" ? "Friend" : `@${rival.username}`}${sub(outcome.theirDelta, rival.device) ? `\n${sub(outcome.theirDelta, rival.device)}` : ""}`, rival.score, !win || tie)}
      </div>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: 96, marginTop: 120, letterSpacing: -1 }}>{outcome.mode === "scales" ? "Different scales. Draw? 🤝" : tie ? "Dead heat" : outcome.mode === "form" ? "I beat my average more 🏆" : "I win 🏆"}</div>
      <div style={{ display: "flex", marginTop: "auto", fontSize: 32, background: p.panel, border: `2px solid ${p.line}`, borderRadius: 999, padding: "22px 44px" }}>
        Think you slept better? Prove it.
      </div>
    </div>
  );
}
