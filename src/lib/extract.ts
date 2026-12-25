import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { DEVICES } from "./devices";
import { env } from "./env";

// What the AI returns. The AI only *reads*; all judging happens in code.
export const Reading = z.object({
  shows_sleep_result: z.boolean().describe("True if the image shows a sleep result: an app screenshot OR a photo of a watch/phone screen showing a sleep score. False only if no sleep score is shown at all."),
  device: z.enum([...DEVICES, "unknown"]).describe("Which app or device produced it."),
  score: z.number().int().nullable().describe("The headline sleep score (0-100). For WHOOP, the Sleep Performance percentage. Null if not visible."),
  date: z.string().nullable().describe("The night/wake-up date shown, as YYYY-MM-DD, or null if no date is visible or it only says e.g. 'Today'."),
  date_label: z.string().nullable().describe("The date text exactly as shown (e.g. 'Today', 'Thu 24 Dec'), or null."),
  duration_minutes: z.number().int().nullable().describe("Total sleep time in minutes if shown, else null."),
  confidence: z.number().min(0).max(1).describe("How sure you are that device and score are read correctly."),
  edit_suspicion: z.boolean().describe("True if the image looks edited, composited, AI-generated or inconsistent (mismatched fonts, numbers that don't match rings/bars)."),
  notes: z.string().describe("One short sentence on anything unusual. Empty string if nothing."),
});
export type Reading = z.infer<typeof Reading>;

const SYSTEM = `You read sleep results for a sleep score leaderboard. Images are either app screenshots or phone-camera photos of a watch face; both are valid.
Report exactly what is visible; never guess a number that isn't shown.
Watch photos may be blurry, angled or have glare: read the score if it is legible, and lower confidence if any digit is uncertain.
Device hints: Oura shows "Sleep" with a score out of 100 and a "Contributors" list (Total sleep, Efficiency, Restfulness, REM, Deep, Latency, Timing). WHOOP shows "Sleep Performance" as a percentage.
Garmin Connect and Garmin watches show "Sleep Score" with a quality word (Excellent/Good/Fair/Poor), often with duration. Apple Health/Watch shows a Sleep Score out of 100.
Fitbit shows a sleep score in a ring (often purple, sometimes with a moon character) and three cards scored out of 50/25/25: "Time Asleep", "Deep and REM", "Restoration". Those three cards mean Fitbit, not Oura. If the image is not one of these, set device to "unknown".
For relative dates ("Today", "Last night") set date to null and copy the text into date_label.
The reference date for resolving weekday-only labels is given in the user message.`;

let client: Anthropic | null = null;

export async function readScreenshot(image: { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" }, userToday: string): Promise<Reading | null> {
  // No key yet: skip the AI; the user types the score and it goes to review.
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: env.visionModel(),
    max_tokens: 2000,
    // Retries on another model if the request is declined by a safety classifier.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Reading) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
          { type: "text", text: `The user's local date today is ${userToday}. Read this screenshot.` },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return null;
  return response.parsed_output ?? null;
}
