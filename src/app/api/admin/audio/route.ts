import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { getSettings, updateSettings } from "@/lib/settings/store";
import { getStorage } from "@/lib/storage";
import {
  MAX_AUDIO_BYTES,
  audioContentType,
  audioExtFor,
  checkAudioBuffer,
  newId,
  uploadFilename,
} from "@/lib/upload";
import type { AudioTrack } from "@/types";

async function fetchBuffer(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    if (ab.byteLength === 0 || ab.byteLength > MAX_AUDIO_BYTES) return null;
    return Buffer.from(ab);
  } catch {
    return null;
  }
}

type SaveResult = { track: AudioTrack } | { error: string };

/**
 * Stores the ORIGINAL bytes untouched (no re-encoding) so playback
 * preview matches exactly what the admin uploaded.
 */
async function saveAudio(
  buf: Buffer,
  originalName: string,
  mime?: string | null,
): Promise<SaveResult> {
  const displayName = originalName || "Track";
  const check = checkAudioBuffer(buf, displayName, mime);
  if (!check.ok) {
    return {
      error:
        check.reason === "empty"
          ? `${displayName}: the file is empty`
          : `${displayName}: not a playable audio file — use MP3, M4A, AAC, WAV, OGG or FLAC (the file appears to be corrupted or is not an audio format)`,
    };
  }

  const ext = audioExtFor(displayName, mime);
  const filename = uploadFilename(`audio-${newId().slice(0, 6)}`, ext);
  const { url } = await getStorage().putFile(filename, buf, audioContentType(ext));

  const name =
    displayName
      .replace(/\.[a-z0-9]{1,8}$/i, "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, 200) || "Track";

  return { track: { id: newId(), name, url } };
}

/**
 * Add audio tracks to the library.
 * - Local storage: multipart/form-data with `files`
 * - Blob storage: JSON `{ sources: [{ url, name }] }` after a direct-to-blob upload
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  const added: AudioTrack[] = [];
  const errors: string[] = [];

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
    }
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }
    if (files.length > 10) {
      return NextResponse.json({ error: "Maximum 10 tracks per upload" }, { status: 400 });
    }
    for (const file of files) {
      if (file.size > MAX_AUDIO_BYTES) {
        errors.push(`${file.name}: too large (max 30 MB)`);
        continue;
      }
      const result = await saveAudio(
        Buffer.from(await file.arrayBuffer()),
        file.name,
        file.type,
      );
      if ("track" in result) added.push(result.track);
      else errors.push(result.error);
    }
  } else {
    let body: { sources?: { url: string; name?: string; contentType?: string }[] };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const sources = Array.isArray(body.sources) ? body.sources.slice(0, 10) : [];
    if (sources.length === 0) {
      return NextResponse.json({ error: "No sources provided" }, { status: 400 });
    }
    for (const source of sources) {
      if (!source || typeof source.url !== "string" || source.url.length > 2048) {
        errors.push("Invalid source");
        continue;
      }
      const buf = await fetchBuffer(source.url);
      if (!buf) {
        errors.push(`${source.name ?? "audio"}: could not fetch uploaded file`);
        continue;
      }
      const result = await saveAudio(buf, source.name ?? "track.mp3", source.contentType);
      if ("track" in result) {
        added.push(result.track);
        await getStorage().deleteFile(source.url);
      } else {
        errors.push(result.error);
        // Don't leave a rejected blob orphaned in storage.
        await getStorage().deleteFile(source.url);
      }
    }
  }

  if (added.length === 0) {
    return NextResponse.json(
      { error: errors[0] ?? "No audio could be added" },
      { status: 422 },
    );
  }

  const settings = await updateSettings((current) => ({
    ...current,
    music: {
      ...current.music,
      library: [...current.music.library, ...added],
    },
  }));

  return NextResponse.json({ settings, added, errors });
}

/** Diagnostics: list the library without uploading. */
export async function GET() {
  const settings = await getSettings();
  return NextResponse.json({ library: settings.music.library });
}
