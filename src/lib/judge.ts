// Decides what happens to a confirmed submission. Pure, so it's tested.
import { type Device, inRange } from "./devices";
import type { Reading } from "./extract";
import { checkWakeDate } from "./time";

export type Confirmed = { device: Device; score: number; wakeDate: string };
export type Verdict =
  | { ok: false; error: string }
  | { ok: true; status: "approved" | "review"; flags: string[] };

export function judge(reading: Reading | null, input: Confirmed, opts: { tz: string; now?: Date; reviewAll: boolean; minConfidence: number }): Verdict {
  if (!inRange(input.device, input.score)) return { ok: false, error: "That score is outside the range for this device." };
  const date = checkWakeDate(input.wakeDate, opts.tz, opts.now);
  if (!date.ok) return { ok: false, error: date.reason };

  const flags: string[] = [];
  if (!reading) flags.push("ai_unreadable");
  else {
    if (!reading.is_sleep_screenshot) flags.push("not_sleep_screenshot");
    if (reading.confidence < opts.minConfidence) flags.push("low_confidence");
    if (reading.edit_suspicion) flags.push("edit_suspicion");
    if (reading.device !== input.device) flags.push("device_changed");
    if (reading.score !== input.score) flags.push("score_changed");
    if (reading.date && reading.date !== input.wakeDate) flags.push("date_mismatch");
  }
  const status = opts.reviewAll || flags.length > 0 ? "review" : "approved";
  return { ok: true, status, flags };
}
