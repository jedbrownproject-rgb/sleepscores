"use client";
import { useActionState, useSyncExternalStore } from "react";
import { createProfile, type OnboardState } from "./actions";

export function OnboardForm({ next, guest }: { next: string; guest: boolean }) {
  const [state, action, pending] = useActionState<OnboardState, FormData>(createProfile, {});
  const tz = useSyncExternalStore(noop, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "Australia/Sydney");
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="timezone" value={tz} />
      <input type="hidden" name="next" value={next} />
      <input name="username" defaultValue={state.values?.username} required placeholder="username" className="input w-full" autoCapitalize="none" />
      {guest && <input name="email" defaultValue={state.values?.email} type="email" required placeholder="Email (to sign in on any device)" className="input w-full" />}
      <input name="country" defaultValue={state.values?.country} placeholder="Country code, e.g. AU (optional)" maxLength={2} className="input w-full" />
      <div className="space-y-3 rounded-xl bg-zinc-900 p-4 text-sm text-zinc-300">
        <p>
          <b>Your privacy:</b> your username and scores appear on public leaderboards. Screenshots are deleted within 48 hours and we keep only the
          numbers. SleepScores is for fun and isn&apos;t medical advice. You can delete your account and data at any time.
        </p>
        <label className="flex gap-2"><input type="checkbox" name="consent" defaultChecked={state.values?.consent === "on"} required /> I agree to my username and scores being shown publicly.</label>
        <label className="flex gap-2"><input type="checkbox" name="age" defaultChecked={state.values?.age === "on"} required /> I&apos;m 16 or older.</label>
        <label className="flex gap-2"><input type="checkbox" name="feature" defaultChecked={state.values?.feature === "on"} /> You can feature me in SleepScores social posts (optional).</label>
      </div>
      {state.error && <p className="text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn w-full">{pending ? "Saving…" : guest ? "Save my spot" : "Let's go"}</button>
    </form>
  );
}

const noop = () => () => {};
