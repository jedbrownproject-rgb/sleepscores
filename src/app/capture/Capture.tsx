"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SubmitFlow } from "./SubmitFlow";

type Cam = "starting" | "live" | "unavailable";

/** Full-screen live camera with a shutter, plus "choose screenshot" for app users. */
export function Capture({ guest, vs, me }: { guest: boolean; vs?: string; me?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<Cam>("starting");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setCam("unavailable");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      }
      setCam("live");
    } catch {
      setCam("unavailable");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starting an external resource (camera)
    if (!file) void start();
    return stop;
  }, [file, start, stop]);

  function snap() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => b && choose(new File([b], "photo.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  }

  function choose(f: File) {
    stop();
    setPreview(URL.createObjectURL(f));
    setFile(f);
  }

  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setFile(null);
    setCam("starting");
  }

  const picker = (
    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && choose(e.target.files[0])} />
  );

  if (file && preview) {
    return (
      <main className="min-h-dvh bg-paper">
        <div className="relative h-[38dvh] overflow-hidden bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="" className="h-full w-full object-cover opacity-90" />
          <button onClick={reset} className="absolute left-4 top-[max(16px,env(safe-area-inset-top))] rounded-full bg-surface/90 px-4 py-2 text-[14px] font-medium text-ink backdrop-blur">
            ← Retake
          </button>
        </div>
        <div className="relative -mt-8 mx-auto max-w-md px-4">
          <SubmitFlow file={file} guest={guest} onReset={reset} vs={vs} me={me} />
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-white">
      <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${cam === "live" ? "opacity-100" : "opacity-0"}`} />

      {cam !== "live" && (
        <div className="sky absolute inset-0 flex flex-col items-center justify-center px-8 text-center text-ink">
          <p className="eyebrow">Good morning</p>
          <h1 className="display mt-3 text-[64px]">Who slept<br />best?</h1>
          <p className="mt-4 max-w-xs text-[17px] text-ink-soft">
            {cam === "starting" ? "Opening your camera…" : "Snap your watch or add a screenshot of your sleep app."}
          </p>
          {cam === "unavailable" && (
            <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
              <label className="btn w-full cursor-pointer">Choose screenshot{picker}</label>
              <label className="btn-secondary w-full cursor-pointer">
                Take a photo
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files?.[0] && choose(e.target.files[0])} />
              </label>
            </div>
          )}
        </div>
      )}

      {cam === "live" && <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/60 to-transparent" />}
      {cam === "live" && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/70 to-transparent" />}
      {/* Top bar */}
      <header className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[max(16px,env(safe-area-inset-top))]">
        <span className={`font-serif text-[26px] ${cam === "live" ? "text-white drop-shadow" : "text-ink"}`}>SleepScores</span>
        <Link href="/today" className={`rounded-full px-4 py-2 text-[14px] font-medium backdrop-blur ${cam === "live" ? "bg-white/20 text-white" : "bg-surface/80 text-ink"}`}>
          Leaderboard
        </Link>
      </header>

      {cam === "live" && (
        <>
          {/* Framing guide */}
          <div className="pointer-events-none absolute inset-x-10 top-[22%] bottom-[30%] rounded-[36px] border-2 border-white/80" />
          <p className="absolute inset-x-0 top-[calc(22%-48px)] flex justify-center"><span className="rounded-full bg-black/50 px-4 py-1.5 text-[14px] text-white backdrop-blur">{vs ? `Challenge: beat @${vs}` : "Fit your sleep score in the frame"}</span></p>

          {/* Controls */}
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-8 pb-[max(28px,env(safe-area-inset-bottom))]">
            <label className="flex w-20 cursor-pointer flex-col items-center gap-1 text-[12px] text-white/90">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m4 16 4.5-4.5a2 2 0 0 1 2.8 0L16 16" /><circle cx="15.5" cy="8.5" r="1.5" /></svg>
              </span>
              Screenshot
              {picker}
            </label>
            <button onClick={snap} aria-label="Take photo" className="flex h-[78px] w-[78px] items-center justify-center rounded-full border-[3px] border-white/90 active:scale-95">
              <span className="h-[62px] w-[62px] rounded-full bg-white" />
            </button>
            <Link href="/me" className="flex w-20 flex-col items-center gap-1 text-[12px] text-white/90">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.4-3 4-4.5 7-4.5s5.6 1.5 7 4.5" /></svg>
              </span>
              {guest ? "Sign in" : "Me"}
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
