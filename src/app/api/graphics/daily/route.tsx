import { ImageResponse } from "next/og";
import { DEVICES, DEVICE_INFO, type Device } from "@/lib/devices";
import { dailyBoard } from "@/lib/data";
import { Frame, SQUARE, TopList } from "@/lib/graphics";
import { dateInTz, LOCK_TZ } from "@/lib/time";
import { featureableUserIds } from "@/lib/social";

// Brand post: top 5 for one device on one night. Only opted-in usernames are shown.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? dateInTz(new Date(), LOCK_TZ);
  const d = url.searchParams.get("device");
  const device: Device = (DEVICES as readonly string[]).includes(d ?? "") ? (d as Device) : "oura";
  const board = (await dailyBoard(date, device)).slice(0, 5);
  const ok = await featureableUserIds(board.map((b) => b.userId));
  return new ImageResponse(
    (
      <Frame>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 900 }}>Who slept best?</div>
        <div style={{ display: "flex", fontSize: 44, color: "#a1a1aa", marginBottom: 48 }}>{DEVICE_INFO[device].name} · {date}</div>
        <TopList rows={board.map((b) => ({ name: ok.has(b.userId) ? `@${b.username}` : "Anonymous sleeper", value: String(b.score) }))} />
      </Frame>
    ),
    SQUARE,
  );
}
