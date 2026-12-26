import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { currentProfile, currentUser, supabaseAdmin } from "@/lib/supabase/server";
import { guestLimitError, ipHash } from "@/lib/guest";
import { readScreenshot, type Reading } from "@/lib/extract";
import { readWithOcr } from "@/lib/ocr";
import { env } from "@/lib/env";
import { dateInTz, isValidTimeZone } from "@/lib/time";
import { isDevice } from "@/lib/devices";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const MAX_BYTES = 5 * 1024 * 1024;

// Step 1: upload a screenshot → the AI reads it → a draft the user confirms.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const profile = await currentProfile();
  const form = await req.formData();

  // Guests (no profile yet) get one free try before signing up.
  const guest = !profile;
  if (guest && !user.isGuest) return NextResponse.json({ error: "Please finish signing up first.", onboarding: true }, { status: 403 });
  const formTz = String(form.get("tz") ?? "");
  const timezone = profile?.timezone ?? (isValidTimeZone(formTz) ? formTz : "Australia/Sydney");
  const ip = guest ? ipHash(req) : null;
  if (guest) {
    const limit = await guestLimitError(user.id, ip);
    if (limit === "claim") return NextResponse.json({ error: "Save your spot to keep uploading.", claim: true }, { status: 403 });
    if (limit) return NextResponse.json({ error: limit }, { status: 429 });
  }

  const file = form.get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "No image attached." }, { status: 400 });
  const type = TYPES.find((t) => t === file.type);
  if (!type) return NextResponse.json({ error: "Please upload a JPG, PNG or WebP screenshot." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That image is over 5 MB." }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  const db = supabaseAdmin();

  const { data: dup } = await db.from("submissions").select("id, user_id, status").eq("image_hash", hash).maybeSingle();
  if (dup) {
    if (dup.user_id === user.id && dup.status === "draft") return NextResponse.json({ error: "You already uploaded this one — confirm it below.", draftId: dup.id }, { status: 409 });
    return NextResponse.json({ error: "This exact screenshot has already been submitted." }, { status: 409 });
  }

  const path = `${user.id}/${randomUUID()}`;
  const up = await db.storage.from("screenshots").upload(path, bytes, { contentType: type });
  if (up.error) {
    console.error("storage upload failed", up.error);
    return NextResponse.json({ error: "Upload failed, please try again." }, { status: 500 });
  }

  const today = dateInTz(new Date(), timezone);
  // Free OCR first; only images it isn't sure about go to the paid AI.
  let reading: Reading | null = null;
  let readBy: "ocr" | "ai" | "none" = "none";
  const free = env.ocrFirst() ? await readWithOcr(bytes) : null;
  if (free) {
    reading = free.reading;
    readBy = "ocr";
  } else {
    try {
      // Shrinking to ~1000px cuts the AI's image tokens by roughly 60% with no loss on our tests.
      const small = await sharp(bytes).rotate().resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
      reading = await readScreenshot({ base64: small.toString("base64"), mediaType: "image/jpeg" }, today);
      readBy = reading ? "ai" : "none";
    } catch (err) {
      console.error("readScreenshot failed", err);
    }
  }

  const { data: draft, error } = await db
    .from("submissions")
    .insert({
      user_id: user.id,
      status: "draft",
      guest_ip_hash: ip,
      image_path: path,
      image_hash: hash,
      ai_raw: reading ? { ...reading, read_by: readBy } : null,
      ai_confidence: reading?.confidence ?? null,
      device: reading && isDevice(reading.device) ? reading.device : null,
      score: reading?.score ?? null,
      wake_date: reading?.date ?? today,
      duration_minutes: reading?.duration_minutes ?? null,
    })
    .select("id, device, score, wake_date, duration_minutes")
    .single();
  if (error) {
    console.error("insert submission failed", error);
    return NextResponse.json({ error: "Couldn't save that upload." }, { status: 500 });
  }

  return NextResponse.json({ draft, reading, today });
}
