"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile, supabaseAdmin, supabaseUser } from "@/lib/supabase/server";

export async function setFeatureOptIn(on: boolean) {
  const me = await requireProfile("/me");
  await supabaseAdmin().from("profiles").update({ feature_opt_in: on }).eq("id", me.id);
  revalidatePath("/me");
}

export async function signOut() {
  await (await supabaseUser()).auth.signOut();
  redirect("/");
}

/** Deletes the account and everything attached to it (cascades), including screenshots. */
export async function deleteAccount(form: FormData) {
  const me = await requireProfile("/me");
  if (form.get("confirm") !== me.username) redirect("/me?error=confirm");
  const db = supabaseAdmin();
  const { data: files } = await db.storage.from("screenshots").list(me.id, { limit: 1000 });
  if (files?.length) await db.storage.from("screenshots").remove(files.map((f) => `${me.id}/${f.name}`));
  await db.auth.admin.deleteUser(me.id);
  await (await supabaseUser()).auth.signOut();
  redirect("/");
}

export async function setTheme(theme: "light" | "dark" | "system") {
  const store = await cookies();
  if (theme === "system") store.delete("theme");
  else store.set("theme", theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
