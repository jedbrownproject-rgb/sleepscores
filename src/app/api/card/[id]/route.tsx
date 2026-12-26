import { ImageResponse } from "next/og";
import { currentUserId } from "@/lib/supabase/server";
import { CARD_STYLES, loadCard, StickerCard, StoryCard, VersusCard, type CardStyle } from "@/lib/card";
import { challengeTarget } from "@/lib/challenge";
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
    const t = /^[a-z0-9_]{3,20}$/.test(vs) ? await challengeTarget(vs) : null;
    if (t) return new ImageResponse(<VersusCard d={d} rival={{ username: t.username, score: t.score }} />, { ...STORY, ...opts });
  }
  if (style === "sticker") return new ImageResponse(<StickerCard d={d} />, { width: 1080, height: 1080, ...opts });
  return new ImageResponse(<StoryCard d={d} style={style === "dawn" ? "dawn" : "night"} />, { ...STORY, ...opts });
}
