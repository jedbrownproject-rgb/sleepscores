import { describe, expect, it } from "vitest";
import { parseDuration, parseOcr, type OcrWord } from "../src/lib/ocrParse";

const w = (text: string, height: number, confidence = 95): OcrWord => ({ text, height, confidence });

describe("parseOcr", () => {
  it("reads an Oura-style screen", () => {
    const text = "Sleep\n87\nOptimal\nContributors\nTotal sleep 7h 41m\nEfficiency 91%";
    expect(parseOcr(text, [w("87", 180), w("7h", 30), w("41m", 30), w("91%", 30)])).toEqual({ device: "oura", score: 87, durationMinutes: 461, confidence: 0.95 });
  });
  it("reads WHOOP's percentage", () => {
    const text = "SLEEP PERFORMANCE\n92%\nHours vs. needed\n7:58";
    expect(parseOcr(text, [w("92%", 160), w("7:58", 40)])).toMatchObject({ device: "whoop", score: 92 });
  });
  it("hands off to the AI when unsure", () => {
    // low OCR confidence
    expect(parseOcr("Sleep Score 85 Good garmin", [w("85", 150, 60)])).toBeNull();
    // no dominant number
    expect(parseOcr("Sleep Score 85 Good garmin 82", [w("85", 60), w("82", 58)])).toBeNull();
    // device unknown
    expect(parseOcr("Sleep 85", [w("85", 150)])).toBeNull();
    // not a sleep screen
    expect(parseOcr("Steps 85 garmin", [w("85", 150)])).toBeNull();
    // WHOOP without a % is suspicious
    expect(parseOcr("whoop sleep performance 92", [w("92", 150)])).toBeNull();
  });
  it("parses durations", () => {
    expect(parseDuration("Total sleep 7h 32m")).toBe(452);
    expect(parseDuration("7 hr 5 min")).toBe(425);
    expect(parseDuration("nothing")).toBeNull();
  });
});
