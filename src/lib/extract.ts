import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { DEVICES } from "./devices";
import { env } from "./env";

// What the AI returns. The AI only *reads*; all judging happens in code.
// Kept short on purpose: every word here is paid for on every upload.
export const Reading = z.object({
  shows_sleep_result: z.boolean().describe("A sleep score is shown (app screenshot or watch photo)."),
  device: z.enum([...DEVICES, "unknown"]),
  score: z.number().int().nullable().describe("Headline sleep score 0-100 (WHOOP: Sleep Performance %). Null if not shown."),
  date: z.string().nullable().describe("YYYY-MM-DD if a calendar date is shown, else null."),
  duration_minutes: z.number().int().nullable(),
  confidence: z.number().min(0).max(1),
  edit_suspicion: z.boolean().describe("Looks edited or fake."),
});
export type Reading = z.infer<typeof Reading>;

const SYSTEM = `Read the sleep result in this image (app screenshot or watch photo) for a leaderboard. Never guess numbers.
Devices: Oura = "Sleep" score + Contributors list. WHOOP = "Sleep Performance" %. Garmin = "Sleep Score" + Excellent/Good/Fair/Poor.
Apple = Health/Watch Sleep Score. Fitbit = score ring + cards "Time Asleep", "Deep and REM", "Restoration" (Fitbit, not Oura).`;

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
    // No thinking: reading one number needs none, and thinking tokens were ~3/4 of the output bill.
    thinking: { type: "disabled" },
    output_config: { effort: "low", format: betaZodOutputFormat(Reading) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
          { type: "text", text: `Today is ${userToday}.` },
        ],
      },
    ],
  });
  // Cost telemetry: one line per read so we can track real spend.
  console.log(JSON.stringify({ ai_read: { model: env.visionModel(), input: response.usage.input_tokens, output: response.usage.output_tokens } }));
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return null;
  return response.parsed_output ?? null;
}
