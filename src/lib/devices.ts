export const DEVICES = ["oura", "whoop", "garmin", "apple", "fitbit"] as const;
export type Device = (typeof DEVICES)[number];

export const DEVICE_INFO: Record<Device, { name: string; metric: string; min: number; max: number }> = {
  oura: { name: "Oura", metric: "Sleep Score", min: 0, max: 100 },
  whoop: { name: "WHOOP", metric: "Sleep Performance %", min: 0, max: 100 },
  garmin: { name: "Garmin", metric: "Sleep Score", min: 0, max: 100 },
  apple: { name: "Apple Watch", metric: "Sleep Score", min: 0, max: 100 },
  fitbit: { name: "Fitbit", metric: "Sleep Score", min: 0, max: 100 },
};

export function isDevice(x: unknown): x is Device {
  return typeof x === "string" && (DEVICES as readonly string[]).includes(x);
}

export function inRange(device: Device, score: number): boolean {
  const { min, max } = DEVICE_INFO[device];
  return Number.isInteger(score) && score >= min && score <= max;
}
