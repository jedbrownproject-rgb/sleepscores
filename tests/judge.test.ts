import { describe, expect, it } from "vitest";
import { judge } from "../src/lib/judge";
import type { Reading } from "../src/lib/extract";

const now = new Date("2026-12-26T00:00:00Z"); // Sat 11:00 Sydney
const reading: Reading = {
  is_sleep_screenshot: true, device: "oura", score: 88, date: "2026-12-26", date_label: null,
  duration_minutes: 450, confidence: 0.97, edit_suspicion: false, notes: "",
};
const base = { tz: "Australia/Sydney", now, reviewAll: false, minConfidence: 0.85 };
const input = { device: "oura" as const, score: 88, wakeDate: "2026-12-26" };

describe("judge", () => {
  it("auto-approves a clean, confident, unedited reading", () => {
    expect(judge(reading, input, base)).toEqual({ ok: true, status: "approved", flags: [] });
  });
  it("sends everything to review while REVIEW_ALL is on", () => {
    expect(judge(reading, input, { ...base, reviewAll: true })).toMatchObject({ status: "review" });
  });
  it("flags user edits and doubts", () => {
    const v = judge({ ...reading, confidence: 0.5, edit_suspicion: true }, { ...input, score: 95 }, base);
    expect(v).toMatchObject({ ok: true, status: "review" });
    if (v.ok) expect(v.flags.sort()).toEqual(["edit_suspicion", "low_confidence", "score_changed"]);
  });
  it("flags a date mismatch and unreadable images", () => {
    expect(judge({ ...reading, date: "2026-12-20" }, input, base)).toMatchObject({ flags: ["date_mismatch"] });
    expect(judge(null, input, base)).toMatchObject({ status: "review", flags: ["ai_unreadable"] });
  });
  it("rejects out-of-range scores and out-of-window dates", () => {
    expect(judge(reading, { ...input, score: 120 }, base).ok).toBe(false);
    expect(judge(reading, { ...input, wakeDate: "2026-12-20" }, base).ok).toBe(false);
  });
});
