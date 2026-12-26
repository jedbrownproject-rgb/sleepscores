import { notFound } from "next/navigation";
import { requireProfile, supabaseAdmin } from "@/lib/supabase/server";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { createBrandedCrew, reviewSubmission, setPostStatus } from "./actions";
import { env } from "@/lib/env";
import { usernames } from "@/lib/data";

export default async function Admin() {
  const me = await requireProfile("/admin");
  if (!me.is_admin) notFound();
  const db = supabaseAdmin();
  const { data: queue } = await db
    .from("submissions")
    .select("id, device, score, wake_date, flags, ai_raw, image_path, created_at, user_id")
    .eq("status", "review")
    .order("created_at")
    .limit(50);
  const { data: posts } = await db.from("social_posts").select("*").in("status", ["draft", "approved"]).order("for_date", { ascending: false }).limit(10);

  // Growth + money signals
  const { count: waitlist } = await db.from("profiles").select("id", { count: "exact", head: true }).not("pro_waitlist_at", "is", null);
  const { count: challenges } = await db.from("challenges").select("id", { count: "exact", head: true });
  const { data: sources } = await db.from("profiles").select("signup_source").limit(5000);
  const bySource = new Map<string, number>();
  for (const s of sources ?? []) bySource.set((s.signup_source as string) ?? "direct", (bySource.get((s.signup_source as string) ?? "direct") ?? 0) + 1);
  const { data: branded } = await db.from("crews").select("name, slug, invite_code, is_paid").not("brand_color", "is", null).order("created_at", { ascending: false }).limit(20);

  const names = await usernames((queue ?? []).map((q) => q.user_id as string));
  const signed = new Map<string, string>();
  const paths = (queue ?? []).map((q) => q.image_path).filter(Boolean) as string[];
  if (paths.length) {
    const { data } = await db.storage.from("screenshots").createSignedUrls(paths, 600);
    for (const s of data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl);
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <p className="font-serif text-[22px]">SleepScores</p>
      <h1 className="display mt-6 text-[48px]">Admin</h1>

      <section className="mt-8 grid grid-cols-3 gap-3">
        <div className="card"><p className="eyebrow">Pro waitlist</p><p className="display mt-2 text-[40px]">{waitlist ?? 0}</p></div>
        <div className="card"><p className="eyebrow">Challenges</p><p className="display mt-2 text-[40px]">{challenges ?? 0}</p></div>
        <div className="card"><p className="eyebrow">Sign-ups by source</p><ul className="mt-2 text-[13px]">{[...bySource.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><span>{v}</span></li>)}</ul></div>
      </section>

      <h2 className="display mt-10 text-[30px]">Branded crews (gyms, clubs, workplaces)</h2>
      <form action={createBrandedCrew} className="card mt-3 grid grid-cols-2 gap-3">
        <input name="name" placeholder="e.g. Bondi Strength Co" className="input col-span-2" required />
        <input name="logo" placeholder="Logo URL (https://…)" className="input" />
        <input name="color" type="color" defaultValue="#0b1633" className="input h-[52px]" />
        <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="paid" className="h-5 w-5 accent-ink" /> Paid / official crew</label>
        <button className="btn">Create crew</button>
      </form>
      <ul className="card mt-3 divide-y divide-line p-0">
        {(branded ?? []).map((c) => (
          <li key={c.slug} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[14px]">
            <span className="font-medium">{c.name}{c.is_paid ? " · paid" : " · trial"}</span>
            <span className="flex gap-3">
              <a className="underline" href={`/crews/${c.slug}`}>Board</a>
              <a className="underline" href={`/api/graphics/crew?crew=${c.slug}`} target="_blank">Champion graphic</a>
              <span className="text-muted">Invite: {env.siteUrl()}/join/{c.invite_code}?src=crew</span>
            </span>
          </li>
        ))}
      </ul>

      <h2 className="display mt-10 text-[30px]">Review queue ({queue?.length ?? 0})</h2>
      <div className="mt-3 space-y-4">
        {(queue ?? []).map((q) => {
          const user = names.get(q.user_id as string) ?? "guest";
          const ai = q.ai_raw as { score?: number; device?: string; confidence?: number; notes?: string } | null;
          return (
            <div key={q.id} className="card flex gap-4">
              {q.image_path && signed.get(q.image_path) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signed.get(q.image_path)} alt="" className="w-32 rounded-lg object-cover" />
              ) : (
                <div className="flex w-32 items-center justify-center rounded-2xl bg-mist text-xs text-muted">image deleted</div>
              )}
              <div className="flex-1 text-sm">
                <p className="text-lg font-bold">@{user} · {q.device ? DEVICE_INFO[q.device as Device].name : "?"} · {q.score}</p>
                <p className="text-muted">Night of {q.wake_date}</p>
                <p className="text-muted">AI read: {ai ? `${ai.device} ${ai.score ?? "?"} (confidence ${ai.confidence})` : "nothing"}</p>
                {(q.flags as string[]).length > 0 && <p className="text-warn">⚠ {(q.flags as string[]).join(", ")}</p>}
                <div className="mt-3 flex gap-2">
                  <form action={reviewSubmission.bind(null, q.id, "approved")}><button className="btn py-2.5">Approve</button></form>
                  <form action={reviewSubmission.bind(null, q.id, "rejected")}><button className="btn-secondary py-2.5">Reject</button></form>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="display mt-10 text-[30px]">Social posts</h2>
      <p className="text-sm text-muted">Save the images and copy the caption, post them, then mark them posted. Auto-posting comes once the accounts are connected.</p>
      <div className="mt-3 space-y-4">
        {(posts ?? []).map((p) => (
          <div key={p.id} className="card space-y-3">
            <p className="font-bold">{p.kind} · {p.for_date} · <span className="text-muted">{p.status}</span></p>
            <div className="flex gap-2 overflow-x-auto">
              {(p.image_url as string).split("\n").map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={u} href={u} target="_blank"><img src={u} alt="" className="h-48 rounded-lg" /></a>
              ))}
            </div>
            <pre className="whitespace-pre-wrap rounded-lg bg-paper p-3 text-sm">{p.caption}</pre>
            <div className="flex gap-2">
              {p.status === "draft" && <form action={setPostStatus.bind(null, p.id, "approved")}><button className="btn py-2.5">Approve</button></form>}
              <form action={setPostStatus.bind(null, p.id, "posted")}><button className="btn-secondary py-2.5">Mark posted</button></form>
              <form action={setPostStatus.bind(null, p.id, "skipped")}><button className="btn-secondary py-2.5">Skip</button></form>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
