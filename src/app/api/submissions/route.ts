import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { currentProfile, supabaseAdmin } from "@/lib/supabase/server";
import { readScreenshot } from "@/lib/extract";
import { dateInTz } from "@/lib/time";
import { isDevice } from "@/lib/devices";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const MAX_BYTES = 5 * 1024 * 1024;

// Step 1: upload a screenshot → the AI reads it → a draft the user confirms.
export async function POST(req: Request) {
  const profile = await currentProfile();
  if (!profile) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const form = await req.formData();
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
    if (dup.user_id === profile.id && dup.status === "draft") return NextResponse.json({ error: "You already uploaded this one — confirm it below.", draftId: dup.id }, { status: 409 });
    return NextResponse.json({ error: "This exact screenshot has already been submitted." }, { status: 409 });
  }

  const path = `${profile.id}/${randomUUID()}`;
  const up = await db.storage.from("screenshots").upload(path, bytes, { contentType: type });
  if (up.error) return NextResponse.json({ error: "Upload failed, please try again." }, { status: 500 });

  const today = dateInTz(new Date(), profile.timezone);
  let reading = null;
  try {
    reading = await readScreenshot({ base64: bytes.toString("base64"), mediaType: type }, today);
  } catch (err) {
    console.error("readScreenshot failed", err);
  }

  const { data: draft, error } = await db
    .from("submissions")
    .insert({
      user_id: profile.id,
      status: "draft",
      image_path: path,
      image_hash: hash,
      ai_raw: reading,
      ai_confidence: reading?.confidence ?? null,
      device: reading && isDevice(reading.device) ? reading.device : null,
      score: reading?.score ?? null,
      wake_date: reading?.date ?? today,
      duration_minutes: reading?.duration_minutes ?? null,
    })
    .select("id, device, score, wake_date, duration_minutes")
    .single();
  if (error) return NextResponse.json({ error: "Couldn't save that upload." }, { status: 500 });

  return NextResponse.json({ draft, reading, today });
}
