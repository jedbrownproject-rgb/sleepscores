import Link from "next/link";
import type { ReactNode } from "react";
import { DEVICES, DEVICE_INFO, type Device } from "@/lib/devices";

/** Page header on the soft sky: small eyebrow, large serif title. */
export function PageHeader({ eyebrow, title, sub, children, accent }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; children?: ReactNode; accent?: string | null }) {
  return (
    <header className="sky -mb-6 px-5 pb-12 pt-[max(28px,env(safe-area-inset-top))]">
      <div className="mx-auto max-w-md">
        <Link href="/" className="font-serif text-[22px] text-ink">SleepScores</Link>
        <div className="mt-8">
          {accent && <div className="mb-4 h-1.5 w-16 rounded-full" style={{ background: accent }} />}
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="display mt-2 text-[52px]">{title}</h1>
          {sub && <p className="mt-3 text-[16px] text-ink-soft">{sub}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="relative mx-auto max-w-md space-y-4 px-4">{children}</div>;
}

export function DeviceTabs({ active, base, extra = "" }: { active: Device; base: string; extra?: string }) {
  return (
    <div className="segmented mt-6">
      {DEVICES.map((d) => (
        <Link key={d} href={`${base}?device=${d}${extra}`} className={`segment ${d === active ? "segment-active" : ""}`}>
          {DEVICE_INFO[d].name}
        </Link>
      ))}
    </div>
  );
}

export type BoardRow = { key: string; rank: number | null; name: string; value: string; sub?: string };

export function Rows({ rows, highlight, empty = "No scores yet. Be the first." }: { rows: BoardRow[]; highlight?: string; empty?: string }) {
  if (rows.length === 0)
    return (
      <div className="card py-10 text-center">
        <p className="display text-[30px]">Quiet so far</p>
        <p className="mt-2 text-muted">{empty}</p>
        <Link href="/" className="btn mt-6">Snap your score</Link>
      </div>
    );
  return (
    <ol className="card divide-y divide-line overflow-hidden p-0">
      {rows.map((r) => (
        <li key={r.key} className={`flex items-center gap-4 px-5 py-4 ${r.name === highlight ? "bg-mist" : ""}`}>
          <span className={`w-7 text-center font-serif text-[22px] ${r.rank === 1 ? "text-ink" : "text-muted"}`}>{r.rank ?? "·"}</span>
          <Link href={`/u/${r.name}`} className="min-w-0 flex-1 truncate text-[16px] font-medium">{r.name}</Link>
          <span className="text-right">
            <span className="font-serif text-[30px] leading-none">{r.value}</span>
            {r.sub && <span className="mt-1 block text-[12px] text-muted">{r.sub}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function parseDevice(x: string | undefined): Device {
  return (DEVICES as readonly string[]).includes(x ?? "") ? (x as Device) : "oura";
}
