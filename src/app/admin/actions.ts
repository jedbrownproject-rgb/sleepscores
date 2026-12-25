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
