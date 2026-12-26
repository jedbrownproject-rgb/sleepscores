import { NextResponse } from "next/server";
import { authorizedCron } from "@/lib/cron";
import { supabaseAdmin } from "@/lib/supabase/server";
import { draftDailyPost, draftWeeklyPost } from "@/lib/social";
import { addDays, dateInTz, isWeekLocked, LOCK_TZ, weekStart } from "@/lib/time";
import { snapshotWeek } from "@/lib/weekly";
import { syncOura } from "@/lib/oura";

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

  // Unclaimed guest scores go after 48h; guest accounts with no profile after 7 days.
  const guestCutoff = new Date(Date.now() - 48 * 3600_000).toISOString();
  const { count: guests } = await db.from("submissions").delete({ count: "exact" }).eq("status", "guest").lt("created_at", guestCutoff);
  report.guestScoresRemoved = guests ?? 0;
  const weekAgo = Date.now() - 7 * 86_400_000;
  let removedUsers = 0;
  for (let page = 1; page <= 10; page++) {
    const { data } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    const users = data?.users ?? [];
    const stale = users.filter((u) => u.is_anonymous && Date.parse(u.created_at) < weekAgo);
    if (stale.length) {
      const { data: profs } = await db.from("profiles").select("id").in("id", stale.map((u) => u.id));
      const keep = new Set((profs ?? []).map((p) => p.id as string));
      for (const u of stale) if (!keep.has(u.id)) {
        await db.auth.admin.deleteUser(u.id);
        removedUsers++;
      }
    }
    if (users.length < 1000) break;
  }
  report.guestAccountsRemoved = removedUsers;

  // Pull last night's scores for everyone who connected a device.
  const { data: conns } = await db.from("wearable_connections").select("user_id").eq("provider", "oura").eq("status", "active").limit(5000);
  let synced = 0;
  for (const c of conns ?? []) {
    const { data: p } = await db.from("profiles").select("timezone").eq("id", c.user_id).maybeSingle();
    synced += await syncOura(c.user_id as string, (p?.timezone as string) ?? LOCK_TZ).catch(() => 0);
  }
  report.ouraNightsAdded = synced;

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
