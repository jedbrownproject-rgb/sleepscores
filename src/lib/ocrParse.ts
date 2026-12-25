// Pure parser for on-server OCR output. Decides whether the free OCR read is
// trustworthy enough to skip the AI. Kept separate so it can be unit-tested.
import type { Device } from "./devices";

export type OcrWord = { text: string; confidence: number; height: number };
export type OcrRead = { device: Device; score: number; durationMinutes: number | null; confidence: number };

const DEVICE_HINTS: [Device, RegExp][] = [
  ["whoop", /\bwhoop\b|sleep performance|hours vs\.? needed/i],
  ["oura", /\boura\b|readiness|contributors|restfulness|sleep efficiency/i],
  ["garmin", /\bgarmin\b|sleep score[\s\S]*(excellent|good|fair|poor)|(excellent|good|fair|poor)[\s\S]*sleep score|body battery/i],
  ["fitbit", /\bfitbit\b|sleep score[\s\S]*(time asleep|deep & rem|restoration)/i],
  ["apple", /\bapple\b|\bhealth\b[\s\S]*sleep score|sleep score[\s\S]*(bedtime|interruptions)/i],
];

export const MIN_OCR_CONFIDENCE = 88;

/** Returns a read only when we're confident; null means "ask the AI". */
export function parseOcr(text: string, words: OcrWord[]): OcrRead | null {
  if (!/sleep/i.test(text)) return null;
  const matches = DEVICE_HINTS.filter(([, re]) => re.test(text)).map(([d]) => d);
  if (matches.length !== 1) return null; // unknown or ambiguous device
  const device = matches[0];

  // Candidate numbers 0–100 (WHOOP shows a percentage).
  const nums = words
    .map((w) => ({ w, m: w.text.replace(/[^\d%]/g, "").match(/^(\d{1,3})(%?)$/) }))
    .filter((x): x is { w: OcrWord; m: RegExpMatchArray } => !!x.m)
    .map(({ w, m }) => ({ value: Number(m[1]), pct: m[2] === "%", w }))
    .filter((n) => n.value >= 1 && n.value <= 100);
  if (nums.length === 0) return null;
  if (device === "whoop" && !nums.some((n) => n.pct)) return null;

  // The headline score is the biggest number on screen, clearly bigger than the next one.
  const pool = device === "whoop" ? nums.filter((n) => n.pct) : nums;
  const sorted = [...pool].sort((a, b) => b.w.height - a.w.height);
  const top = sorted[0];
  const next = sorted[1];
  if (next && top.w.height < next.w.height * 1.35) return null;
  if (top.w.confidence < MIN_OCR_CONFIDENCE) return null;

  return { device, score: top.value, durationMinutes: parseDuration(text), confidence: Math.min(0.99, top.w.confidence / 100) };
}

/** "7h 32m", "7 hr 32 min", "7:32" near "total sleep"/"duration" → minutes. */
export function parseDuration(text: string): number | null {
  const m = text.match(/(\d{1,2})\s*h(?:r|rs|ours?)?\s*(\d{1,2})\s*m(?:in)?/i);
  if (m) {
    const mins = Number(m[1]) * 60 + Number(m[2]);
    return mins > 0 && mins <= 1440 ? mins : null;
  }
  return null;
}
