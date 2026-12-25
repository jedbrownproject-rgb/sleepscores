"use client";
import { useState, useSyncExternalStore } from "react";
import { DEVICES, DEVICE_INFO, type Device } from "@/lib/devices";

type Draft = { id: string; device: Device | null; score: number | null; wake_date: string };
type Stage = { kind: "pick" } | { kind: "reading" } | { kind: "confirm"; draft: Draft; confidence: number | null } | { kind: "done"; id: string; status: string };

export function Uploader() {
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [error, setError] = useState<string | null>(null);
  const [device, setDevice] = useState<Device | "">("");
  const [score, setScore] = useState("");
  const [wakeDate, setWakeDate] = useState("");
  const [rough, setRough] = useState(false);

  async function upload(file: File) {
    setError(null);
    setStage({ kind: "reading" });
    const body = new FormData();
    body.append("image", file);
    const res = await fetch("/api/submissions", { method: "POST", body });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error);
      setStage({ kind: "pick" });
      return;
    }
    const d: Draft = json.draft;
    setDevice(d.device ?? "");
    setScore(d.score?.toString() ?? "");
    setWakeDate(d.wake_date);
    setStage({ kind: "confirm", draft: d, confidence: json.reading?.confidence ?? null });
  }

  async function confirm(id: string) {
    setError(null);
    const res = await fetch(`/api/submissions/${id}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ device, score: Number(score), wakeDate, roughNight: rough }),
    });
    const json = await res.json();
    if (!res.ok) return setError(json.error);
    setStage({ kind: "done", id, status: json.status });
  }

  if (stage.kind === "reading") return <p className="card mt-6 animate-pulse">Reading your screenshot…</p>;

  if (stage.kind === "confirm") {
    const unsure = stage.confidence === null || stage.confidence < 0.85;
    return (
      <div className="mt-6 space-y-4">
        <p className="text-zinc-300">{unsure ? "We weren't sure about this one. Please check it:" : "Here's what we read. Look right?"}</p>
        <select value={device} onChange={(e) => setDevice(e.target.value as Device)} className="input w-full">
          <option value="">Device…</option>
          {DEVICES.map((d) => <option key={d} value={d}>{DEVICE_INFO[d].name}</option>)}
        </select>
        <input inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} placeholder={device ? DEVICE_INFO[device].metric : "Score"} className="input w-full text-3xl font-black" />
        <label className="block text-sm text-zinc-400">Woke up on
          <input type="date" value={wakeDate} onChange={(e) => setWakeDate(e.target.value)} className="input mt-1 w-full" />
        </label>
        <label className="flex gap-2 text-sm text-zinc-400"><input type="checkbox" checked={rough} onChange={(e) => setRough(e.target.checked)} /> Rough night? Put me in the 😴 callout.</label>
        {error && <p className="text-red-400">{error}</p>}
        <button disabled={!device || !score || !wakeDate} onClick={() => confirm(stage.draft.id)} className="btn w-full">Looks right ✓</button>
      </div>
    );
  }

  if (stage.kind === "done") return <Done id={stage.id} status={stage.status} />;

  return (
    <div className="mt-6">
      <label className="btn block cursor-pointer text-center">
        Choose screenshot or take photo
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {error && <p className="mt-4 text-red-400">{error}</p>}
    </div>
  );
}

function Done({ id, status }: { id: string; status: string }) {
  const card = `/api/card/${id}`;
  const standalone = useSyncExternalStore(noop, () => window.matchMedia("(display-mode: standalone)").matches, () => true);
  async function share() {
    const blob = await (await fetch(card)).blob();
    const file = new File([blob], "sleepscores.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: "Who slept best? sleepscores" });
    else window.open(card, "_blank");
  }
  return (
    <div className="mt-6 space-y-4">
      <p className="text-xl font-bold">{status === "approved" ? "You're on the board! 🎉" : "Got it! It'll show on the board once it's checked."}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card} alt="Your share card" className="w-full rounded-2xl" />
      <button onClick={share} className="btn w-full">Share to Stories</button>
      {!standalone && (
        <p className="card text-sm text-zinc-300">Tip: add SleepScores to your home screen so tomorrow takes 10 seconds. On iPhone, tap Share, then <b>Add to Home Screen</b>.</p>
      )}
    </div>
  );
}

const noop = () => () => {};
