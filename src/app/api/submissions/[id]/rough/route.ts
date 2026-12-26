import { NextResponse } from "next/server";
import { currentUser, supabaseAdmin } from "@/lib/supabase/server";

// One tap: put my score in the (opt-in) Rough Night Club.
export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { error } = await supabaseAdmin().from("submissions").update({ rough_night: true }).eq("id", id).eq("user_id", user.id);
  return error ? NextResponse.json({ error: "Couldn't do that." }, { status: 500 }) : NextResponse.json({ ok: true });
}
