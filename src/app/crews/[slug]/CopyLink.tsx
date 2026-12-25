"use client";
import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  async function go() {
    if (navigator.share) await navigator.share({ url, text: "Join my SleepScores crew. Who sleeps best?" }).catch(() => {});
    else {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    }
  }
  return <button onClick={go} className="btn-secondary mt-4 w-full">{copied ? "Link copied ✓" : "Invite mates"}</button>;
}
