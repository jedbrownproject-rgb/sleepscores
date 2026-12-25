function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return v;
}

export const env = {
  supabaseUrl: () => need("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => need("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceKey: () => need("SUPABASE_SERVICE_ROLE_KEY"),
  cronSecret: () => need("CRON_SECRET"),
  siteUrl: () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  visionModel: () => process.env.VISION_MODEL ?? "claude-haiku-5-5",
  /** While testing, send every upload to the admin queue. */
  reviewAll: () => process.env.REVIEW_ALL !== "false",
  minConfidence: () => Number(process.env.MIN_CONFIDENCE ?? "0.85"),
  /** Free OCR before the AI. Off: on real screenshots (2026-12-26) Tesseract missed every headline score. */
  ocrFirst: () => process.env.OCR_FIRST === "true",
};
