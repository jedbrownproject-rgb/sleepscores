import { ImageResponse } from "next/og";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { dailyBoard, userStreak } from "@/lib/data";
import { previewRank } from "@/lib/guest";
import { Frame, fonts, MUTED, STORY } from "@/lib/graphics";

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

  const rankLine = pos >= 0 ? `#${pos + 1} of ${board.length}` : preview ? `#${preview.rank} of ${preview.total}` : null;
  return new ImageResponse(
    (
      <Frame>
        <div style={{ display: "flex", fontSize: 36, letterSpacing: 4, textTransform: "uppercase", color: MUTED }}>
          {owner ? `@${owner.username} · ` : ""}{DEVICE_INFO[device].name}
        </div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 480, lineHeight: 0.9, marginTop: 24, letterSpacing: -12 }}>{s.score}</div>
        <div style={{ display: "flex", fontSize: 40, color: MUTED }}>{DEVICE_INFO[device].metric}, last night</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 96, background: "white", borderRadius: 48, padding: "40px 48px", gap: 18, boxShadow: "0 24px 60px -24px rgba(11,22,51,0.25)" }}>
          {rankLine && <div style={{ display: "flex", fontFamily: "Serif", fontSize: 76 }}>{pos >= 0 ? rankLine : `Would be ${rankLine}`}</div>}
          <div style={{ display: "flex", fontSize: 36, color: MUTED }}>{DEVICE_INFO[device].name} sleepers today{streak > 1 ? ` · ${streak}-night streak` : ""}</div>
        </div>
      </Frame>
    ),
    { ...STORY, fonts: await fonts(), headers: { "cache-control": "private, max-age=300" } },
  );
}
