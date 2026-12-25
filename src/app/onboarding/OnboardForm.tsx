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
      <input name="username" required placeholder="username" className="input w-full" autoCapitalize="none" />
      {guest && <input name="email" type="email" required placeholder="you@example.com (to sign in on other devices)" className="input w-full" />}
      <input name="country" placeholder="Country code, e.g. AU (optional)" maxLength={2} className="input w-full" />
      <div className="space-y-3 rounded-xl bg-zinc-900 p-4 text-sm text-zinc-300">
        <p>
          <b>Your privacy:</b> your username and scores appear on public leaderboards. Screenshots are deleted within 48 hours and we keep only the
          numbers. SleepScores is for fun and isn&apos;t medical advice. You can delete your account and data at any time.
        </p>
        <label className="flex gap-2"><input type="checkbox" name="consent" required /> I agree to my username and scores being shown publicly.</label>
        <label className="flex gap-2"><input type="checkbox" name="age" required /> I&apos;m 16 or older.</label>
        <label className="flex gap-2"><input type="checkbox" name="feature" /> You can feature me in SleepScores social posts (optional).</label>
      </div>
      {state.error && <p className="text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn w-full">{pending ? "Saving…" : "Let's go"}</button>
    </form>
  );
}

const noop = () => () => {};
