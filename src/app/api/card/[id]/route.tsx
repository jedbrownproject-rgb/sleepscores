import { ImageResponse } from "next/og";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { dailyBoard, userStreak } from "@/lib/data";
import { Frame, LIME, STORY } from "@/lib/graphics";

// 9:16 personal share card, shown straight after confirming.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const db = supabaseAdmin();
  const { data: s } = await db.from("submissions").select("user_id, device, score, wake_date, status, profiles!submissions_user_id_fkey(username, timezone)").eq("id", id).maybeSingle();
  if (!s || !s.device || s.score === null) return new Response("Not found", { status: 404 });
  const viewer = await currentUserId();
  if (s.status !== "approved" && viewer !== s.user_id) return new Response("Not found", { status: 404 });

  const profile = s.profiles as unknown as { username: string; timezone: string };
  const device = s.device as Device;
  const board = await dailyBoard(s.wake_date, device);
  const pos = board.findIndex((e) => e.userId === s.user_id);
  const streak = await userStreak(s.user_id, s.wake_date);

  return new ImageResponse(
    (
      <Frame>
        <div style={{ display: "flex", fontSize: 48, color: "#a1a1aa" }}>@{profile.username} · {DEVICE_INFO[device].name}</div>
        <div style={{ display: "flex", fontSize: 360, fontWeight: 900, color: LIME, lineHeight: 1 }}>{s.score}</div>
        <div style={{ display: "flex", fontSize: 44, color: "#a1a1aa" }}>{DEVICE_INFO[device].metric}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 80, gap: 24, fontSize: 60, fontWeight: 800 }}>
          {pos >= 0 && <div style={{ display: "flex" }}>#{pos + 1} of {board.length} {DEVICE_INFO[device].name} sleepers today</div>}
          {pos < 0 && <div style={{ display: "flex" }}>On the board once it&apos;s checked</div>}
          {streak > 1 && <div style={{ display: "flex" }}>🔥 {streak}-night streak</div>}
        </div>
      </Frame>
    ),
    { ...STORY, headers: { "cache-control": "private, max-age=300" } },
  );
}
