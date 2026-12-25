"use client";
import { useActionState } from "react";
import { createCrew, type CrewState } from "./actions";

export function CreateCrew() {
  const [state, action, pending] = useActionState<CrewState, FormData>(createCrew, {});
  return (
    <form action={action} className="mt-8 space-y-3">
      <h2 className="font-bold">Start a crew</h2>
      <input name="name" placeholder="e.g. Bondi Run Club" className="input w-full" required />
      {state.error && <p className="text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn w-full">Create crew</button>
    </form>
  );
}
