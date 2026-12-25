import { ImageResponse } from "next/og";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { dailyBoard, userStreak } from "@/lib/data";
import { previewRank } from "@/lib/guest";
import { Frame, LIME, STORY } from "@/lib/graphics";

// 9:16 personal share card, shown straight after confirming.
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const db = supabaseAdmin();
  const { data: s } = await db.from("submissions").select("user_id, device, score, wake_date, status").eq("id", id).maybeSingle();
  if (!s || !s.device || s.score === null) return new Response("Not found", { status: 404 });
  const viewer = await currentUserId();
  if (s.status !== "approved" && viewer !== s.user_id) return new Response("Not found", { status: 404 });

  const { data: owner } = await db.from("profiles").select("username").eq("id", s.user_id).maybeSingle();
  const device = s.device as Device;
  const board = await dailyBoard(s.wake_date, device);
  const pos = board.findIndex((e) => e.userId === s.user_id);
  const streak = await userStreak(s.user_id, s.wake_date);
  const preview = pos < 0 ? await previewRank(device, s.wake_date, s.score, s.user_id) : null;

  return new ImageResponse(
    (
      <Frame>
        <div style={{ display: "flex", fontSize: 48, color: "#a1a1aa" }}>{owner ? `@${owner.username} · ` : ""}{DEVICE_INFO[device].name}</div>
        <div style={{ display: "flex", fontSize: 360, fontWeight: 900, color: LIME, lineHeight: 1 }}>{s.score}</div>
        <div style={{ display: "flex", fontSize: 44, color: "#a1a1aa" }}>{DEVICE_INFO[device].metric}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 80, gap: 24, fontSize: 60, fontWeight: 800 }}>
          {pos >= 0 && <div style={{ display: "flex" }}>#{pos + 1} of {board.length} {DEVICE_INFO[device].name} sleepers today</div>}
          {preview && <div style={{ display: "flex" }}>Would rank #{preview.rank} of {preview.total} today</div>}
          {streak > 1 && <div style={{ display: "flex" }}>🔥 {streak}-night streak</div>}
        </div>
      </Frame>
    ),
    { ...STORY, headers: { "cache-control": "private, max-age=300" } },
  );
}
