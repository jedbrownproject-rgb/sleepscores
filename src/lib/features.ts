// Feature switches, so a test can isolate one thing (e.g. only the challenge loop).
// NEXT_PUBLIC_FEATURES="crews,rough,pro" (default: all on). Set it to "" for the challenge-only test.
const raw = process.env.NEXT_PUBLIC_FEATURES;
const on = new Set((raw ?? "crews,rough,pro").split(",").map((s) => s.trim()).filter(Boolean));
export const features = { crews: on.has("crews"), rough: on.has("rough"), pro: on.has("pro") };
