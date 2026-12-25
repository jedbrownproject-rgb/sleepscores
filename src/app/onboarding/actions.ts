"use server";
import { redirect } from "next/navigation";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";
import { isValidTimeZone } from "@/lib/time";

export type OnboardState = { error?: string };

export async function createProfile(_: OnboardState, form: FormData): Promise<OnboardState> {
  const id = await currentUserId();
  if (!id) redirect("/login?next=/onboarding");
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const timezone = String(form.get("timezone") ?? "Australia/Sydney");
  const country = String(form.get("country") ?? "").toUpperCase().slice(0, 2) || null;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return { error: "Usernames are 3–20 letters, numbers or underscores." };
  if (form.get("consent") !== "on") return { error: "Please agree to the privacy terms to join." };
  if (form.get("age") !== "on") return { error: "You need to be 16 or over to join." };

  const { error } = await supabaseAdmin().from("profiles").insert({
    id,
    username,
    timezone: isValidTimeZone(timezone) ? timezone : "Australia/Sydney",
    country,
    consented_at: new Date().toISOString(),
    age_confirmed: true,
    feature_opt_in: form.get("feature") === "on",
  });
  if (error) return { error: error.code === "23505" ? "That username is taken." : "Couldn't create your profile." };
  const next = String(form.get("next") ?? "/upload");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/upload");
}
