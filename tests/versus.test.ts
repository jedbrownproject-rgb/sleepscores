import { describe, expect, it } from "vitest";
import { decideVersus, recentAverage } from "../src/lib/versusLogic";

describe("decideVersus", () => {
  it("same device: higher score wins", () => {
    expect(decideVersus({ score: 85, device: "oura", average: null }, { score: 89, device: "oura", average: null }).result).toBe("lose");
    expect(decideVersus({ score: 90, device: "oura", average: null }, { score: 89, device: "oura", average: null }).result).toBe("win");
  });
  it("different devices: compares form against own average", () => {
    const o = decideVersus({ score: 85, device: "garmin", average: 78 }, { score: 89, device: "oura", average: 87 });
    expect(o).toEqual({ mode: "form", result: "win", myDelta: 7, theirDelta: 2 });
  });
  it("different devices without history: draw, different scales", () => {
    expect(decideVersus({ score: 85, device: "garmin", average: null }, { score: 89, device: "oura", average: 87 })).toMatchObject({ mode: "scales", result: "draw" });
  });
  it("needs 3 nights for an average", () => {
    expect(recentAverage([80, 82])).toBeNull();
    expect(recentAverage([80, 82, 84])).toBe(82);
  });
});
