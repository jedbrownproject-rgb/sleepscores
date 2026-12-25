import { describe, expect, it } from "vitest";
import { checkWakeDate, dateInTz, weekLockAt, weekStart, zonedTime } from "../src/lib/time";
import { biggestBounceBack, currentStreak, longestStreak, mostImproved, topByDevice, weeklyTable, type Entry } from "../src/lib/scoring";
import { inRange } from "../src/lib/devices";

const e = (userId: string, wakeDate: string, score: number, submittedAt = wakeDate + "T08:00:00Z", device: Entry["device"] = "oura"): Entry => ({
  userId, device, wakeDate, score, submittedAt,
});

describe("time", () => {
  it("weekStart is Monday", () => {
    expect(weekStart("2026-12-21")).toBe("2026-12-21"); // Mon
    expect(weekStart("2026-12-27")).toBe("2026-12-21"); // Sun
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
  });
  it("locks Monday 12:00 Sydney (AEDT = UTC+11 in Dec)", () => {
    expect(weekLockAt("2026-12-21").toISOString()).toBe("2026-12-28T01:00:00.000Z");
  });
  it("handles AEST (UTC+10) in winter", () => {
    expect(zonedTime("2026-07-06", 12, "Australia/Sydney").toISOString()).toBe("2026-07-06T02:00:00.000Z");
  });
  it("dateInTz uses the local calendar date", () => {
    const t = new Date("2026-12-25T20:00:00Z");
    expect(dateInTz(t, "Australia/Sydney")).toBe("2026-12-26");
    expect(dateInTz(t, "Europe/London")).toBe("2026-12-25");
  });
  it("wake date window: today, 48h back, never future, never after lock", () => {
    const now = new Date("2026-12-26T00:00:00Z"); // Sat 11am Sydney
    expect(checkWakeDate("2026-12-26", "Australia/Sydney", now).ok).toBe(true);
    expect(checkWakeDate("2026-12-24", "Australia/Sydney", now).ok).toBe(true);
    expect(checkWakeDate("2026-12-23", "Australia/Sydney", now).ok).toBe(false);
    expect(checkWakeDate("2026-12-27", "Australia/Sydney", now).ok).toBe(false);
    // Monday 13:00 Sydney: Sunday's score is late for the locked week
    const afterLock = new Date("2026-12-28T02:00:00Z");
    expect(checkWakeDate("2026-12-27", "Australia/Sydney", afterLock).ok).toBe(false);
    // ...but Monday 11:00 Sydney is still fine
    const beforeLock = new Date("2026-12-28T00:00:00Z");
    expect(checkWakeDate("2026-12-27", "Australia/Sydney", beforeLock).ok).toBe(true);
  });
});

describe("weekly table", () => {
  const week = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"];
  it("needs 5 nights to qualify", () => {
    const rows = weeklyTable([...week.slice(0, 4).map((d) => e("a", d, 99)), ...week.slice(0, 5).map((d) => e("b", d, 80))]);
    expect(rows[0].userId).toBe("b");
    expect(rows[0].rank).toBe(1);
    expect(rows[1].rank).toBeNull();
  });
  it("tie-breaks: nights, then lower std dev, then earliest final submission", () => {
    const more = weeklyTable([...week.slice(0, 6).map((d) => e("a", d, 90)), ...week.slice(0, 5).map((d) => e("b", d, 90))]);
    expect(more.map((r) => r.userId)).toEqual(["a", "b"]);
    const steady = weeklyTable([
      ...[88, 92, 88, 92, 90].map((s, i) => e("wobbly", week[i], s)),
      ...[90, 90, 90, 90, 90].map((s, i) => e("steady", week[i], s)),
    ]);
    expect(steady[0].userId).toBe("steady");
    const early = weeklyTable([
      ...week.slice(0, 5).map((d) => e("late", d, 90, d + "T09:00:00Z")),
      ...week.slice(0, 5).map((d) => e("early", d, 90, d + "T07:00:00Z")),
    ]);
    expect(early[0].userId).toBe("early");
  });
  it("counts only the first entry per night", () => {
    const rows = weeklyTable([e("a", week[0], 70, "2026-12-21T07:00:00Z"), e("a", week[0], 99, "2026-12-21T08:00:00Z")]);
    expect(rows[0].nights).toBe(1);
    expect(rows[0].average).toBe(70);
  });
});

describe("streaks, badges and callouts", () => {
  it("current streak can end yesterday", () => {
    expect(currentStreak(["2026-12-24", "2026-12-25"], "2026-12-26")).toBe(2);
    expect(currentStreak(["2026-12-23", "2026-12-24"], "2026-12-26")).toBe(0);
    expect(currentStreak(["2026-12-24", "2026-12-25", "2026-12-26"], "2026-12-26")).toBe(3);
  });
  it("longest streak", () => {
    expect(longestStreak(["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05", "2026-12-06"])).toBe(3);
  });
  it("bounce-back and top by device", () => {
    const entries = [e("a", "2026-12-25", 60), e("a", "2026-12-26", 85), e("b", "2026-12-25", 80), e("b", "2026-12-26", 95), e("w", "2026-12-26", 97, undefined, "whoop")];
    expect(biggestBounceBack(entries, "2026-12-26")).toMatchObject({ userId: "a", from: 60, to: 85 });
    const top = topByDevice(entries, "2026-12-26");
    expect(top.get("oura")!.userId).toBe("b");
    expect(top.get("whoop")!.userId).toBe("w");
  });
  it("most improved requires both weeks qualified", () => {
    const last = weeklyTable(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"].flatMap((d) => [e("a", d, 70), e("b", d, 85)]));
    const now = weeklyTable(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"].flatMap((d) => [e("a", d, 80), e("b", d, 86), e("new", d, 99)]));
    expect(mostImproved(now, last)).toEqual({ userId: "a", delta: 10 });
  });
  it("range check", () => {
    expect(inRange("oura", 100)).toBe(true);
    expect(inRange("oura", 101)).toBe(false);
    expect(inRange("whoop", 87.5)).toBe(false);
  });
});
