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

  if (sent) return <p className="card mt-8 text-[16px]">Check your email. We&apos;ve sent you a sign-in link.</p>;
  return (
    <div className="mt-10 space-y-3">
      <button onClick={google} className="btn-secondary w-full">Continue with Google</button>
      <div className="flex items-center gap-3 py-2 text-[13px] text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <form onSubmit={magic} className="space-y-3">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input w-full" />
        <button className="btn w-full">Email me a link</button>
      </form>
      {error && <p className="text-[14px] text-red-600">{error}</p>}
    </div>
  );
}
