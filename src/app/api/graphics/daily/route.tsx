import { ImageResponse } from "next/og";
import { DEVICES, DEVICE_INFO, type Device } from "@/lib/devices";
import { dailyBoard, roughNightClub } from "@/lib/data";
import { Frame, fonts, MUTED, SQUARE, TopList } from "@/lib/graphics";
import { dateInTz, LOCK_TZ } from "@/lib/time";
import { featureableUserIds } from "@/lib/social";

// Brand post: top 5 for one device on one night. Only opted-in usernames are shown.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? dateInTz(new Date(), LOCK_TZ);
  const d = url.searchParams.get("device");
  const device: Device = (DEVICES as readonly string[]).includes(d ?? "") ? (d as Device) : "oura";
  const rough = url.searchParams.get("type") === "rough";
  const sponsor = url.searchParams.get("sponsor")?.slice(0, 40);
  const board = rough ? (await roughNightClub(date)).slice(0, 5) : (await dailyBoard(date, device)).slice(0, 5);
  const ok = await featureableUserIds(board.map((b) => b.userId));
  return new ImageResponse(
    (
      <Frame footer={sponsor ? `Powered by ${sponsor}` : undefined}>
        <div style={{ display: "flex", fontSize: 32, letterSpacing: 4, textTransform: "uppercase", color: MUTED }}>{rough ? "All devices" : DEVICE_INFO[device].name} · {date}</div>
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 128, lineHeight: 1, margin: "16px 0 56px", letterSpacing: -3 }}>{rough ? "Rough Night Club 😴" : "Who slept best?"}</div>
        <TopList rows={board.map((b) => ({ name: ok.has(b.userId) ? `@${b.username}` : "Anonymous sleeper", value: String(b.score) }))} />
      </Frame>
    ),
    { ...SQUARE, fonts: await fonts() },
  );
}
