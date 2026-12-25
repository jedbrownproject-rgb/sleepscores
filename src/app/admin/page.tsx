import { notFound } from "next/navigation";
import { requireProfile, supabaseAdmin } from "@/lib/supabase/server";
import { DEVICE_INFO, type Device } from "@/lib/devices";
import { reviewSubmission, setPostStatus } from "./actions";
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
                {ai?.notes && <p className="text-muted">“{ai.notes}”</p>}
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
