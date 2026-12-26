import { describe, expect, it } from "vitest";
import { mapOuraDailySleep } from "../src/lib/ouraMap";

describe("mapOuraDailySleep", () => {
  it("keeps valid days and scores only", () => {
    expect(
      mapOuraDailySleep([
        { day: "2026-12-25", score: 84 },
        { day: "2026-12-26", score: 91 },
        { day: "2026-12-24", score: null }, // no score yet
        { day: "bad", score: 70 },
        { day: "2026-12-23", score: 140 },
        { day: "2026-12-22", score: 77.5 },
      ]),
    ).toEqual([
      { wakeDate: "2026-12-25", score: 84 },
      { wakeDate: "2026-12-26", score: 91 },
    ]);
  });
});
