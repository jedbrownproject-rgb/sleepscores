import { ImageResponse } from "next/og";
import { challengeTarget } from "@/lib/challenge";
import { DEVICE_INFO } from "@/lib/devices";
import { fonts, INK, MUTED } from "@/lib/graphics";

const SKY = "radial-gradient(90% 80% at 85% 0%, rgba(246,222,200,0.95) 0%, rgba(246,222,200,0) 60%), linear-gradient(180deg, #d9e3f1 0%, #f4f6f9 100%)";

// 1200×630 link preview for challenge links.
export async function GET(_: Request, ctx: { params: Promise<{ username: string }> }) {
  const { username } = await ctx.params;
  const t = await challengeTarget(username);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", backgroundImage: SKY, color: INK, fontFamily: "Inter", padding: "0 90px" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 44 }}>SleepScores</div>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 80, lineHeight: 1, marginTop: 40, letterSpacing: -2 }}>{t ? `${t.username === "a friend" ? "Your friend" : `@${t.username}`} slept` : "Who slept best?"}</div>
          <div style={{ display: "flex", fontSize: 34, color: MUTED, marginTop: 24 }}>Think you slept better? Prove it.</div>
        </div>
        {t && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "white", borderRadius: 48, padding: "36px 56px", boxShadow: "0 24px 60px -24px rgba(11,22,51,0.3)" }}>
            <div style={{ display: "flex", fontFamily: "Serif", fontSize: 220, lineHeight: 0.9 }}>{t.score}</div>
            <div style={{ display: "flex", fontSize: 26, color: MUTED }}>{DEVICE_INFO[t.device].name}</div>
          </div>
        )}
      </div>
    ),
    { width: 1200, height: 630, fonts: await fonts(), headers: { "cache-control": "public, max-age=600" } },
  );
}
