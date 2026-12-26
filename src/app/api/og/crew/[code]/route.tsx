import { ImageResponse } from "next/og";
import { supabaseAdmin } from "@/lib/supabase/server";
import { fonts, INK, MUTED } from "@/lib/graphics";

const SKY = "radial-gradient(90% 80% at 85% 0%, rgba(246,222,200,0.95) 0%, rgba(246,222,200,0) 60%), linear-gradient(180deg, #d9e3f1 0%, #f4f6f9 100%)";

// 1200×630 preview for crew invite links in group chats.
export async function GET(_: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const db = supabaseAdmin();
  const { data: crew } = await db.from("crews").select("id, name, brand_color").eq("invite_code", code).maybeSingle();
  const { count } = crew ? await db.from("crew_members").select("user_id", { count: "exact", head: true }).eq("crew_id", crew.id) : { count: 0 };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", backgroundImage: SKY, color: INK, fontFamily: "Inter", padding: "0 90px" }}>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 44 }}>SleepScores</div>
        <div style={{ display: "flex", width: 110, height: 10, borderRadius: 10, background: (crew?.brand_color as string) ?? INK, marginTop: 36 }} />
        <div style={{ display: "flex", fontSize: 30, color: MUTED, marginTop: 28, letterSpacing: 3, textTransform: "uppercase" }}>You&apos;re invited to</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 110, lineHeight: 1, marginTop: 12, letterSpacing: -2 }}>{crew?.name ?? "a SleepScores crew"}</div>
        <div style={{ display: "flex", fontSize: 34, color: MUTED, marginTop: 24 }}>{count ?? 0} members · who sleeps best this week?</div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fonts(), headers: { "cache-control": "public, max-age=600" } },
  );
}
