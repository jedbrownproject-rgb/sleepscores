import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentProfile } from "@/lib/supabase/server";
import { finishAuth, syncOura } from "@/lib/oura";

// Step 2: Oura sends the user back with a code; swap it for tokens, then pull recent nights.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const me = await currentProfile();
  if (!me) return NextResponse.redirect(new URL("/login?next=/me", req.url));
  const jar = await cookies();
  const saved = jar.get("oura_oauth")?.value;
  jar.delete({ name: "oura_oauth", path: "/api/connect/oura" });
  const { state, verifier } = saved ? (JSON.parse(saved) as { state: string; verifier: string }) : { state: "", verifier: "" };
  const code = url.searchParams.get("code");
  if (!code || !state || url.searchParams.get("state") !== state) return NextResponse.redirect(new URL("/me?connect=failed", req.url));
  try {
    await finishAuth(me.id, code, verifier);
    await syncOura(me.id, me.timezone).catch(() => 0);
    return NextResponse.redirect(new URL("/me?connect=oura", req.url));
  } catch {
    return NextResponse.redirect(new URL("/me?connect=failed", req.url));
  }
}
