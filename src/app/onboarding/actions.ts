"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser, supabaseAdmin, supabaseUser } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { checkWakeDate } from "@/lib/time";
import { isValidTimeZone } from "@/lib/time";

export type OnboardState = { error?: string; values?: Record<string, string> };

export async function createProfile(prev: OnboardState, form: FormData): Promise<OnboardState> {
  const result = await create(form);
  // Keep what they typed if something went wrong (React resets the form after an action).
  return result.error ? { ...result, values: Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])) } : result;
}

async function create(form: FormData): Promise<OnboardState> {
  const user = await currentUser();
  if (!user) redirect("/login?next=/onboarding");
  const id = user.id;
  const email = String(form.get("email") ?? "").trim();
  if (user.isGuest && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Add your email so you can sign back in on any device." };
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const timezone = String(form.get("timezone") ?? "Australia/Sydney");
  const country = String(form.get("country") ?? "").toUpperCase().slice(0, 2) || null;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return { error: "Usernames are 3–20 letters, numbers or underscores." };
  if (form.get("consent") !== "on") return { error: "Please agree to the privacy terms to join." };
  if (form.get("age") !== "on") return { error: "You need to be 16 or over to join." };

  // Guests: attach their email first so a failure leaves nothing half-created.
  if (user.isGuest) {
    const sb = await supabaseUser();
    const { error: emailError } = await sb.auth.updateUser({ email }, { emailRedirectTo: `${env.siteUrl()}/auth/callback?next=/` });
    if (emailError) {
      console.error("guest email attach failed", emailError.code, emailError.message);
      if (emailError.code === "email_exists" || emailError.message.includes("already")) return { error: "That email already has an account. Sign in instead." };
      if (emailError.code === "email_address_invalid") return { error: "That email address doesn't look right." };
      if (emailError.code === "over_email_send_rate_limit") return { error: "We're sending a lot of emails right now. Please try again in a few minutes." };
      return { error: "Couldn't save your email, please try again." };
    }
  }

  // Attribution: which link brought them (and who, for challenge/crew links).
  let signupSource: string | null = null;
  let referredBy: string | null = null;
  try {
    const raw = (await cookies()).get("ss_src")?.value;
    if (raw) {
      const { src, ref } = JSON.parse(raw) as { src: string | null; ref: string | null };
      signupSource = src ?? (ref ? "challenge" : null);
      if (ref) {
        const { data: r } = await supabaseAdmin().from("profiles").select("id").eq("username", ref.toLowerCase()).maybeSingle();
        referredBy = (r?.id as string) ?? null;
      }
    }
  } catch {}

  const { error } = await supabaseAdmin().from("profiles").insert({
    id,
    signup_source: signupSource,
    referred_by: referredBy,
    username,
    timezone: isValidTimeZone(timezone) ? timezone : "Australia/Sydney",
    country,
    consented_at: new Date().toISOString(),
    age_confirmed: true,
    feature_opt_in: form.get("feature") === "on",
  });
  if (error) return { error: error.code === "23505" ? "That username is taken." : "Couldn't create your profile." };

  // Claim any guest score: it now goes through the normal approve/review rules.
  const tz = isValidTimeZone(timezone) ? timezone : "Australia/Sydney";
  const db = supabaseAdmin();
  const { data: guestSubs } = await db.from("submissions").select("id, wake_date, flags").eq("user_id", id).eq("status", "guest");
  for (const g of guestSubs ?? []) {
    if (!checkWakeDate(g.wake_date as string, tz).ok) {
      await db.from("submissions").delete().eq("id", g.id);
      continue;
    }
    const status = env.reviewAll() || (g.flags as string[]).length > 0 ? "review" : "approved";
    await db.from("submissions").update({ status }).eq("id", g.id);
  }

  const next = String(form.get("next") ?? "/upload");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/upload");
}
