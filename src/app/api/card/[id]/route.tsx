import { ImageResponse } from "next/og";
import { currentUserId } from "@/lib/supabase/server";
import { CARD_STYLES, loadCard, StickerCard, StoryCard, VersusCard, type CardStyle } from "@/lib/card";
import { challengeTarget, CHALLENGE_KEY } from "@/lib/challenge";
import { versusOutcome } from "@/lib/versus";
import { fonts, STORY } from "@/lib/graphics";

// Personal share card: /api/card/<id>?style=night|dawn|sticker
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const q = new URL(req.url).searchParams.get("style") as CardStyle | null;
  const style: CardStyle = q && CARD_STYLES.includes(q) ? q : "night";
  const d = await loadCard(id, await currentUserId());
  if (!d) return new Response("Not found", { status: 404 });
  const opts = { fonts: await fonts(), headers: { "cache-control": "private, max-age=300" } };
  if (style === "vs") {
    const vs = new URL(req.url).searchParams.get("vs") ?? "";
    const t = CHALLENGE_KEY.test(vs) ? await challengeTarget(vs) : null;
    if (t) {
      const outcome = await versusOutcome({ userId: d.userId, score: d.score, device: d.device, wakeDate: d.wakeDate }, t);
      // A loss is never a public card: fall through to the personal brag card instead.
      if (outcome.result !== "lose") return new ImageResponse(<VersusCard d={d} rival={{ username: t.username, score: t.score, device: t.device }} outcome={outcome} />, { ...STORY, ...opts });
    }
  }
  if (style === "sticker") return new ImageResponse(<StickerCard d={d} />, { width: 1080, height: 1080, ...opts });
  return new ImageResponse(<StoryCard d={d} style={style === "dawn" ? "dawn" : "night"} />, { ...STORY, ...opts });
}
