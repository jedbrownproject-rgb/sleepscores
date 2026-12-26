"use server";
import { redirect } from "next/navigation";
import { requireProfile, supabaseAdmin } from "@/lib/supabase/server";

export type CrewState = { error?: string };

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
}

export async function createCrew(_: CrewState, form: FormData): Promise<CrewState> {
  const me = await requireProfile("/crews");
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 40) return { error: "Crew names are 2–40 characters." };
  const db = supabaseAdmin();
  const { count } = await db.from("crews").select("id", { count: "exact", head: true }).eq("owner_id", me.id);
  if ((count ?? 0) >= 10) return { error: "You can own up to 10 crews." };
  const base = slugify(name) || "crew";
  const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  const { data, error } = await db.from("crews").insert({ name, slug, owner_id: me.id }).select("id, slug").single();
  if (error || !data) return { error: "Couldn't create that crew." };
  await db.from("crew_members").insert({ crew_id: data.id, user_id: me.id });
  redirect(`/crews/${data.slug}`);
}

export async function joinCrew(code: string, src?: string) {
  const me = await requireProfile(`/join/${code}?src=${src ?? "crew"}`);
  const db = supabaseAdmin();
  const { data: crew } = await db.from("crews").select("id, slug").eq("invite_code", code).maybeSingle();
  if (!crew) redirect("/crews?error=invite");
  const { count } = await db.from("crew_members").select("user_id", { count: "exact", head: true }).eq("crew_id", crew.id);
  if ((count ?? 0) >= 200) redirect("/crews?error=full");
  await db.from("crew_members").upsert({ crew_id: crew.id, user_id: me.id }, { ignoreDuplicates: true });
  redirect(`/crews/${crew.slug}`);
}

export async function leaveCrew(crewId: string) {
  const me = await requireProfile("/crews");
  await supabaseAdmin().from("crew_members").delete().eq("crew_id", crewId).eq("user_id", me.id);
  redirect("/crews");
}
