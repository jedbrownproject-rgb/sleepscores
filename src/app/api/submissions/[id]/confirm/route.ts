import { NextResponse } from "next/server";
import { z } from "zod";
import { currentProfile, currentUser, supabaseAdmin } from "@/lib/supabase/server";
import { previewRank } from "@/lib/guest";
import { challengeTarget, CHALLENGE_KEY } from "@/lib/challenge";
import { versusOutcome } from "@/lib/versus";
import { judge } from "@/lib/judge";
import { DEVICES } from "@/lib/devices";
import { env } from "@/lib/env";
import type { Reading } from "@/lib/extract";
import { isValidTimeZone, weekStart } from "@/lib/time";

const Body = z.object({
  device: z.enum(DEVICES),
  score: z.number().int(),
  wakeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  roughNight: z.boolean().optional(),
  tz: z.string().optional(),
  vs: z.string().regex(CHALLENGE_KEY).optional(),
});

// Step 2: the user confirms (or corrects) what the AI read.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const profile = await currentProfile();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Please check the device, score and date." }, { status: 400 });

  const db = supabaseAdmin();
  const { data: sub } = await db.from("submissions").select("id, user_id, status, ai_raw").eq("id", id).maybeSingle();
  if (!sub || sub.user_id !== user.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (sub.status !== "draft") return NextResponse.json({ error: "Already submitted." }, { status: 409 });

  const input = parsed.data;
  const tz = profile?.timezone ?? (input.tz && isValidTimeZone(input.tz) ? input.tz : "Australia/Sydney");
  const verdict = judge(sub.ai_raw as Reading | null, input, {
    tz,
    reviewAll: env.reviewAll(),
    minConfidence: env.minConfidence(),
  });
  if (!verdict.ok) return NextResponse.json({ error: verdict.error }, { status: 400 });

  const { error } = await db
    .from("submissions")
    .update({
      device: input.device,
      score: input.score,
      wake_date: input.wakeDate,
      week_start: weekStart(input.wakeDate),
      rough_night: input.roughNight ?? false,
      // Guests stay private until they claim the score by signing up.
      status: profile ? verdict.status : "guest",
      flags: verdict.flags,
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "draft");
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "You've already got a score in for that night." }, { status: 409 });
    return NextResponse.json({ error: "Couldn't save, please try again." }, { status: 500 });
  }
  const preview = await previewRank(input.device, input.wakeDate, input.score, user.id);
  // Challenge accepted: record it (for measuring the viral loop) and return the head-to-head.
  let versus = null;
  if (input.vs && input.vs !== profile?.username) {
    const t = await challengeTarget(input.vs);
    if (t && t.userId !== user.id) {
      const outcome = await versusOutcome({ userId: user.id, score: input.score, device: input.device, wakeDate: input.wakeDate }, t);
      versus = { username: t.username, score: t.score, device: t.device, outcome };
      await db.from("challenges").insert({ challenger_id: t.userId, challenger_score: t.score, challenger_device: t.device, responder_user_id: user.id, responder_submission_id: id }).then(() => {}, () => {});
    }
  }
  return NextResponse.json({ status: profile ? verdict.status : "guest", id, preview, versus });
}
