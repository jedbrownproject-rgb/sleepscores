"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirectTo = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function google() {
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
    if (error) setError(error.message);
  }
  async function magic(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    if (error) setError(error.message);
    else setSent(true);
  }

  if (sent) return <p className="mt-8 rounded-xl bg-zinc-900 p-4">Check your email for a sign-in link.</p>;
  return (
    <div className="mt-8 space-y-4">
      <button onClick={google} className="btn w-full">Continue with Google</button>
      <form onSubmit={magic} className="space-y-3">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input w-full" />
        <button className="btn-secondary w-full">Email me a link</button>
      </form>
      {error && <p className="text-red-400">{error}</p>}
    </div>
  );
}
