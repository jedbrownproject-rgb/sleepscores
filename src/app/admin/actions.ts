"use server";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { requireProfile, supabaseAdmin } from "@/lib/supabase/server";

async function requireAdmin() {
  const me = await requireProfile("/admin");
  if (!me.is_admin) notFound();
  return me;
}

export async function reviewSubmission(id: string, decision: "approved" | "rejected") {
  const me = await requireAdmin();
  await supabaseAdmin().from("submissions").update({ status: decision, reviewed_by: me.id }).eq("id", id).eq("status", "review");
  revalidatePath("/admin");
}

export async function setPostStatus(id: string, status: "approved" | "skipped" | "posted") {
  await requireAdmin();
  await supabaseAdmin().from("social_posts").update({ status }).eq("id", id);
  revalidatePath("/admin");
}

/** Set up a branded crew for a gym, club or workplace. The admin owns it and hands over the invite link. */
export async function createBrandedCrew(form: FormData) {
  const me = await requireAdmin();
  const name = String(form.get("name") ?? "").trim().slice(0, 40);
  const color = String(form.get("color") ?? "");
  const logo = String(form.get("logo") ?? "").trim();
  if (name.length < 2) return;
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "crew";
  const db = supabaseAdmin();
  const { data } = await db
    .from("crews")
    .insert({
      name,
      slug: `${base}-${Math.random().toString(36).slice(2, 6)}`,
      owner_id: me.id,
      is_paid: form.get("paid") === "on",
      brand_color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : null,
      logo_url: /^https:\/\//.test(logo) ? logo : null,
    })
    .select("id")
    .single();
  if (data) await db.from("crew_members").insert({ crew_id: data.id, user_id: me.id });
  revalidatePath("/admin");
}
