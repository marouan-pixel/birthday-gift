import { randomBytes } from "crypto";
import sharp from "sharp";

export interface ProcessedImage {
  data: Buffer;
  contentType: string;
  ext: string;
}

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB in
export const MAX_AUDIO_BYTES = 30 * 1024 * 1024; // 30 MB in
export const IMAGE_MAX_WIDTH = 1600;

type Kind = "image" | "audio";

const AUDIO_EXT_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|webm)$/i;

function startsWith(buf: Buffer, bytes: number[], offset = 0): boolean {
  if (buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

function ascii(buf: Buffer, offset: number, length: number): string {
  if (buf.length < offset + length) return "";
  return buf.subarray(offset, offset + length).toString("latin1");
}

/** Strip a UTF-8 BOM if present (some exporters prepend one). */
function stripBom(buf: Buffer): Buffer {
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.subarray(3);
  }
  return buf;
}

/** True when the file name looks like audio (extension only — never trusted alone). */
export function isAudioExtension(name: string): boolean {
  return AUDIO_EXT_RE.test(name);
}

/**
 * True when the browser-reported MIME type means audio.
 * Deliberately accepts every `audio/*` subtype (mpeg, mp3, x-mpeg, …)
 * so unusual-but-honest browser types never cause a rejection.
 */
export function isAudioMime(type: string | null | undefined): boolean {
  if (!type) return false;
  const t = type.split(";")[0].trim().toLowerCase();
  return t.startsWith("audio/") || t === "application/ogg";
}

/** Correct Content-Type for storage/preview, derived from the real extension. */
export function audioContentType(ext: string): string {
  switch (ext) {
    case "m4a":
    case "m4b":
      return "audio/mp4";
    case "aac":
      return "audio/aac";
    case "wav":
      return "audio/wav";
    case "ogg":
    case "oga":
    case "opus":
      return "audio/ogg";
    case "flac":
      return "audio/flac";
    case "weba":
    case "webm":
      return "audio/webm";
    default:
      return "audio/mpeg";
  }
}

/** Storage extension: name extension → MIME hint → mp3. Always `[a-z0-9]`. */
export function audioExtFor(name: string, mime?: string | null): string {
  const fromName = safeExt(name, "");
  if (fromName) return fromName;
  const t = (mime ?? "").split(";")[0].trim().toLowerCase();
  const byMime: Record<string, string> = {
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/ogg": "ogg",
    "audio/flac": "flac",
    "audio/webm": "weba",
  };
  return byMime[t] ?? "mp3";
}

/** Sniff the real file type from magic bytes — never trust the client MIME. */
export function sniffKind(buf: Buffer): Kind | null {
  const b = stripBom(buf);
  if (startsWith(b, [0xff, 0xd8, 0xff])) return "image"; // jpeg
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47])) return "image"; // png
  if (startsWith(b, [0x47, 0x49, 0x46, 0x38])) return "image"; // gif
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "image";
  if (ascii(b, 4, 4) === "ftyp") {
    const brand = ascii(b, 8, 4);
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1", "avif", "avis"].includes(brand))
      return "image";
    if (
      ["M4A ", "M4B ", "M4P ", "mp42", "mp41", "isom", "iso2", "msnv", "mmp4", "dash"].includes(
        brand,
      )
    )
      return "audio";
  }
  if (ascii(b, 0, 4) === "ID3") return "audio";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WAVE") return "audio";
  // MP3/ADTS frame sync (0xFF Ex/Fx) at the very start
  if (b.length > 1 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "audio";
  if (ascii(b, 0, 4) === "OggS") return "audio";
  if (ascii(b, 0, 4) === "fLaC") return "audio";
  // Some encoders/downloaders prepend junk — find an ID3 tag near the start.
  const id3 = b.indexOf("ID3");
  if (id3 >= 0 && id3 <= 1024) return "audio";
  return null;
}

/** Signatures of common NON-audio files (so a renamed zip/pdf never passes). */
function looksLikeNonAudio(buf: Buffer): boolean {
  if (startsWith(buf, [0x50, 0x4b])) return true; // zip / docx / jar
  if (startsWith(buf, [0x25, 0x50, 0x44, 0x46])) return true; // %PDF
  if (startsWith(buf, [0x1f, 0x8b])) return true; // gzip
  if (startsWith(buf, [0x4d, 0x5a])) return true; // Windows executable
  if (ascii(buf, 0, 4) === "Rar!") return true;
  if (startsWith(buf, [0x37, 0x7a, 0xbc, 0xaf])) return true; // 7z
  if (startsWith(buf, [0x7f, 0x45, 0x4c, 0x46])) return true; // ELF
  if (ascii(buf, 0, 5) === "<html" || ascii(buf, 0, 5) === "<!DOC") return true;
  if (ascii(buf, 0, 5) === "{\n  " || ascii(buf, 0, 2) === "{\"") return true; // json
  return false;
}

/**
 * Loose scan for an MP3/ADTS frame header within the first 4 KB —
 * catches files with a little junk before the first frame.
 */
function scanForAudioFrame(buf: Buffer): boolean {
  const limit = Math.min(buf.length - 1, 4096);
  for (let i = 0; i < limit; i++) {
    if (buf[i] !== 0xff) continue;
    const b1 = buf[i + 1];
    if ((b1 & 0xe0) !== 0xe0) continue; // not a sync word
    if (((b1 >> 3) & 0x03) === 0x01) continue; // reserved MPEG version
    return true;
  }
  return false;
}

export type AudioCheck = { ok: true } | { ok: false; reason: "empty" | "invalid" };

/**
 * Decide whether a buffer is a genuinely playable audio file.
 * Acceptance order: real signature (any leading junk/BOM tolerated) →
 * audio claims from MIME or extension plus a frame-sync scan.
 * Non-audio signatures (zip, pdf, exe, html, json…) always fail, so the
 * caller can show a clear "invalid or corrupted" error — and nothing else.
 */
export function checkAudioBuffer(
  buf: Buffer,
  name: string,
  mime?: string | null,
): AudioCheck {
  if (buf.length === 0) return { ok: false, reason: "empty" };
  if (sniffKind(buf) === "audio") return { ok: true };

  const claims = isAudioMime(mime) || isAudioExtension(name);
  if (looksLikeNonAudio(buf)) return { ok: false, reason: "invalid" };

  // File claims to be audio (name or browser MIME) but has leading junk.
  if (claims && scanForAudioFrame(buf)) return { ok: true };
  // M4A/MP4 container with a brand we don't recognize, claiming audio.
  if (claims && ascii(stripBom(buf), 4, 4) === "ftyp") return { ok: true };

  return { ok: false, reason: "invalid" };
}

export function newId(): string {
  return randomBytes(9).toString("base64url");
}

export function safeExt(name: string, fallback: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name);
  if (!m) return fallback;
  const ext = m[1].toLowerCase();
  return /^[a-z0-9]+$/.test(ext) ? ext : fallback;
}

export function uploadFilename(prefix: string, ext: string): string {
  return `${prefix}-${Date.now().toString(36)}-${newId().slice(0, 6)}.${ext}`;
}

/**
 * Decode + resize any accepted image (incl. HEIC from iPhones) into a
 * compact WebP that every browser can display.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const image = sharp(input, { failOn: "none" })
    .rotate() // honor EXIF orientation
    .resize({ width: IMAGE_MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 });

  const data = await image.toBuffer();
  return { data, contentType: "image/webp", ext: "webp" };
}
