import { ImageResponse } from "next/og";
import { DEVICES, DEVICE_INFO } from "@/lib/devices";
import { weeklyBoard } from "@/lib/data";
import { Frame, SQUARE, TopList } from "@/lib/graphics";
import { addDays, dateInTz, LOCK_TZ, weekStart } from "@/lib/time";
import { featureableUserIds } from "@/lib/social";

// Brand post: each device's weekly champion. Defaults to last (locked) week.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const ws = url.searchParams.get("week") ?? addDays(weekStart(dateInTz(new Date(), LOCK_TZ)), -7);
  const champs = [];
  for (const device of DEVICES) {
    const top = (await weeklyBoard(ws, { device })).find((r) => r.rank === 1);
    if (top) champs.push({ ...top, device });
  }
  const ok = await featureableUserIds(champs.map((c) => c.userId));
  return new ImageResponse(
    (
      <Frame>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 900 }}>👑 Weekly Champions</div>
        <div style={{ display: "flex", fontSize: 44, color: "#a1a1aa", marginBottom: 48 }}>{ws} to {addDays(ws, 6)}</div>
        <TopList ranked={false} rows={champs.map((c) => ({ name: ok.has(c.userId) ? `@${c.username}` : "Anonymous", label: DEVICE_INFO[c.device].name, value: c.average.toFixed(1) }))} />
      </Frame>
    ),
    SQUARE,
  );
}
