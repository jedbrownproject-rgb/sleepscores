import { ImageResponse } from "next/og";
import { crewMemberIds, weeklyBoard } from "@/lib/data";
import { DEVICE_INFO } from "@/lib/devices";
import { Frame, fonts, MUTED, SQUARE, TopList } from "@/lib/graphics";
import { featureableUserIds } from "@/lib/social";
import { supabaseAdmin } from "@/lib/supabase/server";
import { addDays, dateInTz, LOCK_TZ, weekStart } from "@/lib/time";

// Crew "Champion of the Week" graphic for the gym/club to post. ?crew=<slug>&week=YYYY-MM-DD
export async function GET(req: Request) {
  const url = new URL(req.url);
  const { data: crew } = await supabaseAdmin().from("crews").select("id, name, brand_color").eq("slug", url.searchParams.get("crew") ?? "").maybeSingle();
  if (!crew) return new Response("Not found", { status: 404 });
  const ws = url.searchParams.get("week") ?? addDays(weekStart(dateInTz(new Date(), LOCK_TZ)), -7);
  const rows = (await weeklyBoard(ws, { userIds: await crewMemberIds(crew.id) })).filter((r) => r.rank !== null).slice(0, 5);
  const ok = await featureableUserIds(rows.map((r) => r.userId));
  const accent = (crew.brand_color as string | null) ?? "#0b1633";
  return new ImageResponse(
    (
      <Frame footer={`${crew.name} × SleepScores`}>
        <div style={{ display: "flex", width: 120, height: 10, borderRadius: 10, background: accent, marginBottom: 32 }} />
        <div style={{ display: "flex", fontSize: 32, letterSpacing: 4, textTransform: "uppercase", color: MUTED }}>{crew.name} · week of {ws}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 120, lineHeight: 1, margin: "16px 0 48px", letterSpacing: -3 }}>Champion of the Week 👑</div>
        <TopList rows={rows.map((r) => ({ name: ok.has(r.userId) ? `@${r.username}` : "A crew member", label: DEVICE_INFO[r.device].name, value: r.average.toFixed(1) }))} />
      </Frame>
    ),
    { ...SQUARE, fonts: await fonts() },
  );
}
