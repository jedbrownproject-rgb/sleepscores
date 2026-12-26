import { supabaseAdmin } from "@/lib/supabase/server";
import { ouraEnabled } from "@/lib/oura";
import { disconnect, syncNow } from "./actions";

/** "Skip the photo": connect a wearable so scores arrive automatically. */
export async function Connections({ userId, notice }: { userId: string; notice?: string }) {
  const { data: conns } = await supabaseAdmin().from("wearable_connections").select("provider, status, last_synced_at").eq("user_id", userId);
  const oura = (conns ?? []).find((c) => c.provider === "oura");
  return (
    <section className="card space-y-3">
      <div>
        <p className="eyebrow">Skip the photo</p>
        <p className="mt-1 text-[15px] text-muted">Connect your tracker and your score lands on the board every morning, marked ✓ Verified.</p>
      </div>
      {notice === "oura" && <p className="rounded-2xl bg-mist px-4 py-3 text-[14px]">Oura connected. Your recent nights are in.</p>}
      {notice === "failed" && <p className="rounded-2xl bg-mist px-4 py-3 text-[14px] text-red-600">That didn&apos;t connect. Please try again.</p>}
      <div className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3">
        <div>
          <p className="text-[15px] font-medium">Oura</p>
          <p className="text-[13px] text-muted">
            {oura ? (oura.status === "active" ? `Connected${oura.last_synced_at ? ` · synced ${new Date(oura.last_synced_at).toLocaleString("en-AU", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })}` : ""}` : "Needs reconnecting") : ouraEnabled() ? "Not connected" : "Coming soon"}
          </p>
        </div>
        {oura ? (
          <div className="flex gap-2">
            {oura.status === "active" && <form action={syncNow}><button className="btn-secondary px-4 py-2 text-[13px]">Sync</button></form>}
            <form action={disconnect.bind(null, "oura")}><button className="px-2 py-2 text-[13px] text-muted underline-offset-4 hover:underline">Disconnect</button></form>
          </div>
        ) : ouraEnabled() ? (
          <a href="/api/connect/oura" className="btn px-4 py-2 text-[13px]">Connect</a>
        ) : null}
      </div>
      {["WHOOP", "Garmin", "Fitbit"].map((n) => (
        <div key={n} className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3 opacity-60">
          <p className="text-[15px] font-medium">{n}</p>
          <p className="text-[13px] text-muted">Coming soon</p>
        </div>
      ))}
      <p className="text-[12px] text-muted">Apple Watch has no web connection yet, so keep snapping those.</p>
    </section>
  );
}
