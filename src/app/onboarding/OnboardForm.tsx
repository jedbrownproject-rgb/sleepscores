"use client";
import { useActionState, useSyncExternalStore } from "react";
import { createProfile, type OnboardState } from "./actions";

export function OnboardForm({ next, guest }: { next: string; guest: boolean }) {
  const [state, action, pending] = useActionState<OnboardState, FormData>(createProfile, {});
  const tz = useSyncExternalStore(noop, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "Australia/Sydney");
  return (
    <form action={action} className="card mt-8 space-y-3">
      <input type="hidden" name="timezone" value={tz} />
      <input type="hidden" name="next" value={next} />
      <input name="username" defaultValue={state.values?.username} required placeholder="username" className="input w-full" autoCapitalize="none" />
      {guest && <input name="email" defaultValue={state.values?.email} type="email" required placeholder="Email (to sign in on any device)" className="input w-full" />}
      <input name="country" defaultValue={state.values?.country} placeholder="Country code, e.g. AU (optional)" maxLength={2} className="input w-full" />
      <div className="space-y-3 rounded-2xl bg-paper p-4 text-[14px] text-ink-soft">
        <p>
          <b className="text-ink">Your privacy.</b> your username and scores appear on public leaderboards. Screenshots are deleted within 48 hours and we keep only the
          numbers. SleepScores is for fun and isn&apos;t medical advice. You can delete your account and data at any time.
        </p>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-ink" name="consent" defaultChecked={state.values?.consent === "on"} required /> I agree to my username and scores being shown publicly.</label>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-ink" name="age" defaultChecked={state.values?.age === "on"} required /> I&apos;m 16 or older.</label>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-ink" name="feature" defaultChecked={state.values?.feature === "on"} /> You can feature me in SleepScores social posts (optional).</label>
      </div>
      {state.error && <p className="text-[14px] text-red-600">{state.error}</p>}
      <button disabled={pending} className="btn w-full">{pending ? "Saving…" : guest ? "Save my spot" : "Let's go"}</button>
    </form>
  );
}

const noop = () => () => {};
