import { DEVICES, DEVICE_INFO, type Device } from "@/lib/devices";
import Link from "next/link";

export function DeviceTabs({ active, base, extra = "" }: { active: Device; base: string; extra?: string }) {
  return (
    <div className="flex gap-2 overflow-x-auto py-2">
      {DEVICES.map((d) => (
        <Link key={d} href={`${base}?device=${d}${extra}`} className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${d === active ? "bg-lime-400 font-bold text-black" : "bg-zinc-800"}`}>
          {DEVICE_INFO[d].name}
        </Link>
      ))}
    </div>
  );
}

export function Rows({ rows, highlight }: { rows: { key: string; rank: number | null; name: string; value: string; sub?: string }[]; highlight?: string }) {
  if (rows.length === 0) return <p className="card text-zinc-400">No scores yet. Be the first!</p>;
  return (
    <ol className="divide-y divide-zinc-800 rounded-2xl bg-zinc-900">
      {rows.map((r) => (
        <li key={r.key} className={`flex items-center gap-3 px-4 py-3 ${r.name === highlight ? "bg-lime-400/10" : ""}`}>
          <span className="w-8 text-right font-mono text-zinc-500">{r.rank ?? "–"}</span>
          <Link href={`/u/${r.name}`} className="flex-1 font-semibold">{r.name}</Link>
          <span className="text-right">
            <span className="text-xl font-black">{r.value}</span>
            {r.sub && <span className="block text-xs text-zinc-500">{r.sub}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function parseDevice(x: string | undefined): Device {
  return (DEVICES as readonly string[]).includes(x ?? "") ? (x as Device) : "oura";
}
