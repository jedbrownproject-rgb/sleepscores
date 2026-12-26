"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { features } from "@/lib/features";

const items = [
  { href: "/today", label: "Today" },
  { href: "/week", label: "Week" },
  { href: "/", label: "Snap", primary: true },
  ...(features.crews ? [{ href: "/crews", label: "Crews" }] : []),
  { href: "/me", label: "Me" },
];

/** Floating pill navigation. The centre button opens the camera. */
export function Nav() {
  const path = usePathname();
  // Full-screen moments (camera, sign-in, invites) have no nav.
  if (path === "/" || ["/join", "/login", "/onboarding"].some((p) => path.startsWith(p))) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="flex w-full max-w-md items-center justify-between rounded-full border border-line/80 bg-surface/90 px-2 py-2 shadow-[var(--shadow-float)] backdrop-blur-xl">
        {items.map((it) =>
          it.primary ? (
            <Link key={it.href} href={it.href} aria-label="Snap your score" className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-on-ink shadow-md">
              <CameraIcon />
            </Link>
          ) : (
            <Link key={it.href} href={it.href} className={`rounded-full px-3.5 py-2 text-[14px] font-medium ${path.startsWith(it.href) ? "bg-mist text-ink" : "text-muted"}`}>
              {it.label}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}

export function CameraIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.3-2h6l1.3 2h1.2A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
