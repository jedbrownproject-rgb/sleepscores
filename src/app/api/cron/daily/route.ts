import { NextResponse } from "next/server";
import { authorizedCron } from "@/lib/cron";
import { supabaseAdmin } from "@/lib/supabase/server";
import { draftDailyPost, draftWeeklyPost } from "@/lib/social";
import { addDays, dateInTz, isWeekLocked, LOCK_TZ, weekStart } from "@/lib/time";
import { snapshotWeek } from "@/lib/weekly";

// One daily job (fits Vercel's free plan). Safe to run more often: every step is idempotent.
// 1. delete screenshots older than 24h (so every image is gone within 48h),
// 2. drop abandoned drafts, 3. snapshot last week's results once locked,
// 4. draft today's and (on Mondays) the weekly social post for approval.
export async function GET(req: Request) {
  if (!authorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = supabaseAdmin();
  const cutoff = new Date(Date.now() - 24 * 3600_000).toISOString();
  const report: Record<string, unknown> = {};

  const { data: old } = await db.from("submissions").select("id, image_path").not("image_path", "is", null).lt("created_at", cutoff).limit(1000);
  const paths = (old ?? []).map((o) => o.image_path as string);
  if (paths.length) {
    const { error } = await db.storage.from("screenshots").remove(paths);
    if (!error) await db.from("submissions").update({ image_path: null }).in("id", (old ?? []).map((o) => o.id));
    report.imagesDeleted = error ? `error: ${error.message}` : paths.length;
  }

  const { count } = await db.from("submissions").delete({ count: "exact" }).eq("status", "draft").lt("created_at", cutoff);
  report.draftsRemoved = count ?? 0;

  const today = dateInTz(new Date(), LOCK_TZ);
  const lastWeek = addDays(weekStart(today), -7);
  if (isWeekLocked(lastWeek)) {
    report.weekly = await snapshotWeek(lastWeek);
    report.weeklyPost = (await draftWeeklyPost(lastWeek))?.id ?? null;
  }
  // Daily post covers last night; the job runs late morning so most uploads are in.
  report.dailyPost = (await draftDailyPost(today))?.id ?? null;

  return NextResponse.json(report);
}
