import { NextResponse } from "next/server";
import { z } from "zod";
import { currentProfile, supabaseAdmin } from "@/lib/supabase/server";
import { judge } from "@/lib/judge";
import { DEVICES } from "@/lib/devices";
import { env } from "@/lib/env";
import type { Reading } from "@/lib/extract";
import { weekStart } from "@/lib/time";

const Body = z.object({
  device: z.enum(DEVICES),
  score: z.number().int(),
  wakeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  roughNight: z.boolean().optional(),
});

// Step 2: the user confirms (or corrects) what the AI read.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const profile = await currentProfile();
  if (!profile) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Please check the device, score and date." }, { status: 400 });

  const db = supabaseAdmin();
  const { data: sub } = await db.from("submissions").select("id, user_id, status, ai_raw").eq("id", id).maybeSingle();
  if (!sub || sub.user_id !== profile.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (sub.status !== "draft") return NextResponse.json({ error: "Already submitted." }, { status: 409 });

  const input = parsed.data;
  const verdict = judge(sub.ai_raw as Reading | null, input, {
    tz: profile.timezone,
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
      status: verdict.status,
      flags: verdict.flags,
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "draft");
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "You've already got a score in for that night." }, { status: 409 });
    return NextResponse.json({ error: "Couldn't save, please try again." }, { status: 500 });
  }
  return NextResponse.json({ status: verdict.status, id });
}
