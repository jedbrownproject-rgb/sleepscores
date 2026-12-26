import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentProfile } from "@/lib/supabase/server";
import { ouraEnabled, startAuth } from "@/lib/oura";

// Step 1: send the user to Oura to approve access (PKCE + state kept in a short-lived cookie).
export async function GET(req: Request) {
  if (!ouraEnabled()) return NextResponse.json({ error: "Oura connection isn't switched on yet." }, { status: 404 });
  const me = await currentProfile();
  if (!me) return NextResponse.redirect(new URL("/login?next=/me", req.url));
  const { url, state, verifier } = startAuth();
  (await cookies()).set("oura_oauth", JSON.stringify({ state, verifier }), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/api/connect/oura" });
  return NextResponse.redirect(url);
}
