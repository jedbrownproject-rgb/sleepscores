import "server-only";
import { tmpdir } from "node:os";
import sharp from "sharp";
import { createWorker, type Worker } from "tesseract.js";
import { parseOcr, type OcrRead, type OcrWord } from "./ocrParse";
import type { Reading } from "./extract";

let worker: Promise<Worker> | null = null;
function getWorker() {
  // One worker per server instance; language data is cached in /tmp after the first download.
  worker ??= createWorker("eng", 1, { cachePath: tmpdir() });
  return worker;
}

/** Grayscale, sensible size, and flip dark-mode screens to dark-on-light (Tesseract prefers it). */
async function prepare(bytes: Buffer): Promise<Buffer> {
  const img = sharp(bytes).rotate().grayscale();
  const { width = 0 } = await img.metadata();
  const sized = width > 1400 ? img.resize({ width: 1400 }) : width < 700 ? img.resize({ width: 1000 }) : img;
  const { channels } = await sized.clone().stats();
  const dark = channels[0].mean < 110;
  return (dark ? sized.negate({ alpha: false }) : sized).normalize().png().toBuffer();
}

/** Free first pass. Returns a Reading when confident, else null (caller falls back to the AI). */
const OCR_TIMEOUT_MS = 10_000;

export async function readWithOcr(bytes: Buffer): Promise<{ reading: Reading; ocr: OcrRead } | null> {
  try {
    const w = await withTimeout(getWorker());
    const { data } = await withTimeout(w.recognize(await prepare(bytes), {}, { text: true, blocks: true }));
    const words: OcrWord[] = (data.blocks ?? []).flatMap((b) =>
      b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((x) => ({ text: x.text, confidence: x.confidence, height: x.bbox.y1 - x.bbox.y0 })))),
    );
    const ocr = parseOcr(data.text, words);
    if (!ocr) return null;
    return {
      ocr,
      reading: {
        shows_sleep_result: true,
        device: ocr.device,
        score: ocr.score,
        date: null,
        date_label: null,
        duration_minutes: ocr.durationMinutes,
        confidence: ocr.confidence,
        edit_suspicion: false,
        notes: "Read by OCR (free pass).",
      },
    };
  } catch (err) {
    // Never block an upload on OCR: reset the worker and let the AI handle it.
    console.error("ocr failed", err);
    worker = null;
    return null;
  }
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("ocr timeout")), OCR_TIMEOUT_MS))]);
}
