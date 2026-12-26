import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { env } from "./env";
import { open, seal } from "./crypto";
import { mapOuraDailySleep } from "./ouraMap";
import { supabaseAdmin } from "./supabase/server";
import { addDays, checkWakeDate, dateInTz, weekStart } from "./time";

// Oura API v2 (OAuth2 + PKCE). Endpoints from https://cloud.ouraring.com/docs/authentication.
const AUTHORIZE = "https://cloud.ouraring.com/oauth/authorize";
const TOKEN = "https://api.ouraring.com/oauth/token";
const API = "https://api.ouraring.com/v2/usercollection";
const UA = "SleepScores/1.0"; // Oura rejects requests without a User-Agent

export const ouraEnabled = () => !!process.env.OURA_CLIENT_ID && !!process.env.OURA_CLIENT_SECRET;
const redirectUri = () => `${env.siteUrl()}/api/connect/oura/callback`;

export function startAuth() {
  const state = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url = new URL(AUTHORIZE);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: process.env.OURA_CLIENT_ID!,
    redirect_uri: redirectUri(),
    scope: "daily",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return { url: url.toString(), state, verifier };
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number };

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA },
    body: new URLSearchParams({ ...body, client_id: process.env.OURA_CLIENT_ID!, client_secret: process.env.OURA_CLIENT_SECRET! }),
  });
  if (!res.ok) throw new Error(`oura token ${res.status}`);
  return res.json();
}

async function save(userId: string, t: TokenResponse) {
  await supabaseAdmin()
    .from("wearable_connections")
    .upsert({
      user_id: userId,
      provider: "oura",
      access_token: seal(t.access_token),
      refresh_token: t.refresh_token ? seal(t.refresh_token) : null,
      expires_at: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
      status: "active",
      last_error: null,
    });
}

export async function finishAuth(userId: string, code: string, verifier: string) {
  await save(userId, await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier }));
}

/** A valid access token, refreshing if it expires within 5 minutes. Refresh tokens are single-use. */
async function accessToken(userId: string): Promise<string | null> {
  const db = supabaseAdmin();
  const { data: c } = await db.from("wearable_connections").select("*").eq("user_id", userId).eq("provider", "oura").eq("status", "active").maybeSingle();
  if (!c) return null;
  const fresh = !c.expires_at || Date.parse(c.expires_at) > Date.now() + 5 * 60_000;
  if (fresh) return open(c.access_token);
  if (!c.refresh_token) return null;
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: open(c.refresh_token) });
    await save(userId, t);
    return t.access_token;
  } catch (err) {
    await db.from("wearable_connections").update({ status: "error", last_error: String(err) }).eq("user_id", userId).eq("provider", "oura");
    return null;
  }
}

/** Pulls the last few nights and records any we don't have yet. Returns how many were added. */
export async function syncOura(userId: string, tz: string): Promise<number> {
  const token = await accessToken(userId);
  if (!token) return 0;
  const today = dateInTz(new Date(), tz);
  const url = `${API}/daily_sleep?start_date=${addDays(today, -2)}&end_date=${addDays(today, 1)}`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}`, "user-agent": UA } });
  const db = supabaseAdmin();
  if (res.status === 401) {
    await db.from("wearable_connections").update({ status: "revoked" }).eq("user_id", userId).eq("provider", "oura");
    return 0;
  }
  if (!res.ok) throw new Error(`oura daily_sleep ${res.status}`);
  const nights = mapOuraDailySleep(((await res.json()) as { data?: [] }).data ?? []);
  let added = 0;
  for (const n of nights) {
    if (!checkWakeDate(n.wakeDate, tz).ok) continue;
    const { data: existing } = await db.from("submissions").select("id").eq("user_id", userId).eq("wake_date", n.wakeDate).in("status", ["approved", "review", "guest"]).maybeSingle();
    if (existing) continue; // a photo already covers this night
    const { error } = await db.from("submissions").insert({
      user_id: userId,
      device: "oura",
      score: n.score,
      wake_date: n.wakeDate,
      week_start: weekStart(n.wakeDate),
      status: "approved", // straight from Oura: verified
      source: "oura",
      confirmed_at: new Date().toISOString(),
    });
    if (!error) added++;
  }
  await db.from("wearable_connections").update({ last_synced_at: new Date().toISOString() }).eq("user_id", userId).eq("provider", "oura");
  return added;
}

export async function disconnectOura(userId: string) {
  await supabaseAdmin().from("wearable_connections").delete().eq("user_id", userId).eq("provider", "oura");
}
