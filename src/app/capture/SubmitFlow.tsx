"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DEVICES, DEVICE_INFO, type Device } from "@/lib/devices";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { features } from "@/lib/features";

type Draft = { id: string; device: Device | null; score: number | null; wake_date: string };
type Preview = { rank: number; total: number };
type Versus = { username: string; score: number; device: Device; outcome: { mode: "same" | "form" | "scales"; result: "win" | "lose" | "draw"; myDelta: number | null; theirDelta: number | null } } | null;
type Stage =
  | { kind: "reading" }
  | { kind: "error"; message: string }
  | { kind: "confirm"; draft: Draft; confidence: number | null }
  | { kind: "done"; id: string; status: string; preview: Preview; versus: Versus }
  | { kind: "claim" };

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Upload → AI read → confirm → result. Starts as soon as it gets a file. */
export function SubmitFlow({ file, guest, onReset, vs, me }: { file: File; guest: boolean; onReset: () => void; vs?: string; me?: string }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>({ kind: "reading" });
  const [error, setError] = useState<string | null>(null);
  const [device, setDevice] = useState<Device | "">("");
  const [score, setScore] = useState("");
  const [wakeDate, setWakeDate] = useState("");
  const [rough, setRough] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const sb = supabaseBrowser();
      const startGuest = async () => {
        const { error } = await sb.auth.signInAnonymously();
        return !error;
      };
      if (guest) {
        // Silent guest account so the first upload needs no sign-up.
        const { data } = await sb.auth.getSession();
        if (!data.session && !(await startGuest())) return setStage({ kind: "error", message: "Couldn't start a guest session. Please try again." });
      }
      const send = () => {
        const body = new FormData();
        body.append("image", file);
        body.append("tz", tz());
        return fetch("/api/submissions", { method: "POST", body });
      };
      let res = await send();
      // A saved guest session can go stale (e.g. the guest account was cleared). Start a fresh one and retry once.
      if (res.status === 401 && guest) {
        await sb.auth.signOut().catch(() => {});
        if (await startGuest()) res = await send();
      }
      const json = await res.json();
      if (!res.ok) {
        if (json.claim) return setStage({ kind: "claim" });
        if (json.onboarding) return router.push("/onboarding?next=/");
        return setStage({ kind: "error", message: json.error });
      }
      const d: Draft = json.draft;
      setDevice(d.device ?? "");
      setScore(d.score?.toString() ?? "");
      setWakeDate(d.wake_date);
      setStage({ kind: "confirm", draft: d, confidence: json.reading?.confidence ?? null });
    })();
  }, [file, guest, router]);

  async function confirm(id: string) {
    setError(null);
    setBusy(true);
    const res = await fetch(`/api/submissions/${id}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ device, score: Number(score), wakeDate, roughNight: rough, tz: tz(), vs }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setError(json.error);
    setStage({ kind: "done", id, status: json.status, preview: json.preview, versus: json.versus ?? null });
  }

  if (stage.kind === "reading")
    return (
      <div className="card text-center">
        <div className="mx-auto h-1 w-24 overflow-hidden rounded-full bg-mist"><div className="h-full w-1/2 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-ink" /></div>
        <p className="display mt-5 text-[34px]">Reading your score…</p>
        <p className="mt-2 text-muted">This takes a few seconds.</p>
      </div>
    );

  if (stage.kind === "error")
    return (
      <div className="card text-center">
        <p className="display text-[32px]">That didn&apos;t work</p>
        <p className="mt-2 text-muted">{stage.message}</p>
        <button onClick={onReset} className="btn mt-6 w-full">Try again</button>
      </div>
    );

  if (stage.kind === "claim") return <Claim />;

  if (stage.kind === "confirm") {
    const unsure = stage.confidence === null || stage.confidence < 0.85;
    return (
      <div className="card space-y-5">
        <div>
          <p className="eyebrow">{unsure ? "Please check" : "Looks like"}</p>
          <p className="mt-1 text-[15px] text-muted">{unsure ? "We couldn't read everything. Fill in what's missing." : "Make sure we read it right."}</p>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium text-muted">Device</p>
          <div className="flex flex-wrap gap-2">
            {DEVICES.map((d) => (
              <button key={d} onClick={() => setDevice(d)} className={`rounded-full border px-4 py-2 text-[14px] font-medium transition ${device === d ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-soft"}`}>
                {DEVICE_INFO[d].name}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-2 block text-[13px] font-medium text-muted">{device ? DEVICE_INFO[device].metric : "Score"}</span>
          <input inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="–" className="display w-full rounded-2xl border border-line bg-paper px-5 py-3 text-[64px] outline-none focus:border-ink/40" />
        </label>
        <label className="block">
          <span className="mb-2 block text-[13px] font-medium text-muted">Woke up on</span>
          <input type="date" value={wakeDate} onChange={(e) => setWakeDate(e.target.value)} className="input w-full" />
        </label>
        {features.rough && <label className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3 text-[15px]">
          <span>Rough night? Join the 😴 callout</span>
          <input type="checkbox" checked={rough} onChange={(e) => setRough(e.target.checked)} className="h-5 w-5 accent-ink" />
        </label>}
        {error && <p className="text-[14px] text-red-600">{error}</p>}
        <button disabled={!device || !score || !wakeDate || busy} onClick={() => confirm(stage.draft.id)} className="btn w-full">
          {busy ? "Saving…" : "Looks right"}
        </button>
      </div>
    );
  }

  return <Done id={stage.id} status={stage.status} preview={stage.preview} device={device as Device} onReset={onReset} versus={stage.versus} myScore={Number(score)} me={me} />;
}

function Claim({ preview }: { preview?: Preview }) {
  return (
    <div className="card space-y-4">
      <p className="display text-[34px]">{preview ? <>Claim your #{preview.rank} spot</> : <>Save your spot to keep going</>}</p>
      <p className="text-[15px] text-ink-soft">Pick a username and you&apos;re on the board, with your streak starting today. It takes 20 seconds.</p>
      <Link href="/onboarding?next=/today" className="btn w-full">Save my spot</Link>
    </div>
  );
}

const noop = () => () => {};

const STYLES = [
  { id: "vs", label: "Vs" },
  { id: "night", label: "Night" },
  { id: "dawn", label: "Dawn" },
  { id: "sticker", label: "Sticker" },
] as const;

function Done({ id, status, preview, device, onReset, versus, myScore, me }: { id: string; status: string; preview: Preview; device: Device; onReset: () => void; versus: Versus; myScore: number; me?: string }) {
  const lost = versus?.outcome.result === "lose";
  // Never ask someone to post a loss: losers get the brag card publicly and a private rematch.
  const styles = STYLES.filter((s) => s.id !== "vs" || (versus && !lost));
  const [style, setStyle] = useState<(typeof STYLES)[number]["id"]>(versus && !lost ? "vs" : "night");
  const [note, setNote] = useState<string | null>(null);
  const [rough, setRough] = useState(false);
  const card = `/api/card/${id}?style=${style}${versus ? `&vs=${versus.username}` : ""}`;
  // Guests have no username yet, so their challenge link points at this score.
  const link = me ? `${location.origin}/c/${me}?ref=${me}&src=challenge` : `${location.origin}/c/s-${id}?src=challenge`;
  const devName = DEVICE_INFO[device].name;
  // Only call it a brag when it is one (top half of today's board).
  const bragWorthy = preview.rank === 1 || preview.rank <= Math.ceil(preview.total / 2);
  const brag = preview.rank === 1 ? `I'm #1 on ${devName} today` : `#${preview.rank} of ${preview.total} ${devName} sleepers today`;
  const shareText = versus && !lost ? `Me ${myScore} vs ${versus.username === "a friend" ? "you" : `@${versus.username}`} ${versus.score}. Think you can beat me? ${link}` : bragWorthy ? `${brag} (${myScore}). Think you slept better? ${link}` : `I slept ${myScore}. Think you slept better? ${link}`;
  const rematchText = versus ? `Rematch tonight? I got ${myScore} on ${devName}. Beat me tomorrow 😤 ${link}` : "";
  const standalone = useSyncExternalStore(noop, () => window.matchMedia("(display-mode: standalone)").matches, () => true);
  async function blob() {
    return (await fetch(card)).blob();
  }
  async function shareFile(text: string) {
    const f = new File([await blob()], `sleepscores-${style}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text }).catch(() => {});
    else window.open(card, "_blank");
  }
  async function shareText_(text: string) {
    if (navigator.share) await navigator.share({ text }).catch(() => {});
    else await navigator.clipboard.writeText(text).then(() => setNote("Copied. Paste it to them."));
  }
  async function copySticker() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob() })]);
      setNote("Copied. In Instagram, open a Story, snap your photo, then tap the screen and Paste.");
    } catch {
      setNote("Couldn't copy here. Use Share and save the image instead.");
    }
  }
  async function joinRough() {
    const r = await fetch(`/api/submissions/${id}/rough`, { method: "POST" });
    if (r.ok) setRough(true);
  }
  const o = versus?.outcome;
  const rival = versus ? (versus.username === "a friend" ? "your friend" : `@${versus.username}`) : "";
  return (
    <div className="space-y-4 pb-8">
      {versus && o ? (
        <div className="card text-center">
          <p className="eyebrow">Challenge vs {rival}</p>
          <div className="mt-3 flex items-end justify-center gap-6">
            <div><p className="display text-[64px] leading-none">{myScore}</p><p className="text-[13px] text-muted">You{o.mode !== "same" ? ` · ${devName}` : ""}</p></div>
            <p className="pb-6 text-muted">vs</p>
            <div><p className="display text-[64px] leading-none text-muted">{versus.score}</p><p className="text-[13px] text-muted">{rival}{o.mode !== "same" ? ` · ${DEVICE_INFO[versus.device].name}` : ""}</p></div>
          </div>
          <p className="display mt-4 text-[32px]">
            {o.mode === "scales" ? "Different trackers, different scales. Call it a draw 🤝" : o.result === "win" ? "You win 🏆" : o.result === "draw" ? "Dead heat" : "So close. Rematch tonight?"}
          </p>
          {o.mode === "form" && <p className="mt-2 text-[13px] text-muted">Different trackers, so we compared form: you {fmt(o.myDelta)} vs their {fmt(o.theirDelta)} against your own averages.</p>}
          {lost && bragWorthy && <p className="mt-2 text-[14px] text-ink-soft">But you&apos;re {brag.charAt(0).toLowerCase() + brag.slice(1)}.</p>}
        </div>
      ) : (
        <div className="card text-center">
          <p className="eyebrow">{devName} · today</p>
          {status === "review" ? <p className="display mt-3 text-[40px]">Got it, checking now</p> : <p className="display mt-3 text-[44px]">{status === "guest" ? "You'd be" : "You're"} #{preview.rank} of {preview.total}</p>}
          <p className="mt-2 text-muted">{status === "review" ? "It'll appear on the board once it's checked." : "Nice. Same time tomorrow?"}</p>
        </div>
      )}

      {lost && versus && (
        <button onClick={() => shareText_(rematchText)} className="btn w-full">Send {rival} a rematch</button>
      )}

      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <p className="display text-[28px]">{lost && bragWorthy ? "Post your brag" : "Share it"}</p>
          <div className="segmented">
            {styles.map((s) => (
              <button key={s.id} onClick={() => { setStyle(s.id); setNote(null); }} className={`segment px-3 py-1.5 ${style === s.id ? "segment-active" : ""}`}>{s.label}</button>
            ))}
          </div>
        </div>
        <div className={`overflow-hidden rounded-[22px] ${style === "sticker" ? "bg-[radial-gradient(120%_80%_at_70%_20%,#f3c79a_0%,#b5774f_35%,#3b2a33_75%,#151320_100%)]" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={style} src={card} alt="Your share card" className={`w-full ${style === "sticker" ? "p-6" : ""}`} />
        </div>
        {style === "sticker" ? (
          <button onClick={copySticker} className="btn w-full">Copy sticker for Instagram</button>
        ) : (
          <button onClick={() => shareFile(shareText)} className={lost ? "btn-secondary w-full" : "btn w-full"}>{versus && !lost ? "Send the result" : "Share & challenge friends"}</button>
        )}
        <button onClick={() => navigator.clipboard.writeText(shareText).then(() => setNote("Challenge link copied. Paste it in your group chat."))} className="btn-secondary w-full">Copy challenge link</button>
        {note && <p className="text-center text-[13px] text-muted">{note}</p>}
      </div>

      {features.rough && myScore < 60 && (
        <div className="card text-center">
          {rough ? (
            <p className="display text-[28px]">Welcome to the Rough Night Club 😴</p>
          ) : (
            <>
              <p className="display text-[28px]">Rough one?</p>
              <p className="mt-1 text-[14px] text-muted">Own it. Join today&apos;s Rough Night Club board.</p>
              <button onClick={joinRough} className="btn-secondary mt-3 w-full">Join the Rough Night Club 😴</button>
            </>
          )}
        </div>
      )}

      {status === "guest" && <Claim preview={preview} />}
      {status !== "guest" && <Link href="/today" className="btn-secondary w-full">See the leaderboard</Link>}
      {!standalone && (
        <p className="px-2 text-center text-[13px] text-muted">Tip: on iPhone tap Share, then <b className="text-ink-soft">Add to Home Screen</b>. Tomorrow takes ten seconds.</p>
      )}
      <button onClick={onReset} className="w-full text-center text-[14px] text-muted underline-offset-4 hover:underline">Snap another</button>
    </div>
  );
}

const fmt = (n: number | null) => (n === null ? "?" : `${n >= 0 ? "+" : ""}${n}`);
