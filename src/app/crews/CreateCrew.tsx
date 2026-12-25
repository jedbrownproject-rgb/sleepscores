"use client";
import { useActionState } from "react";
import { createCrew, type CrewState } from "./actions";

export function CreateCrew() {
  const [state, action, pending] = useActionState<CrewState, FormData>(createCrew, {});
  return (
    <form action={action} className="card space-y-4">
      <div>
        <p className="display text-[30px]">Start a crew</p>
        <p className="mt-1 text-[15px] text-muted">You&apos;ll get a link to share in your group chat.</p>
      </div>
      <input name="name" placeholder="e.g. Bondi Run Club" className="input w-full" required />
      {state.error && <p className="text-[14px] text-red-600">{state.error}</p>}
      <button disabled={pending} className="btn w-full">{pending ? "Creating…" : "Create crew"}</button>
    </form>
  );
}
