import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { updateSettings } from "@/lib/settings/store";
import { getStorage } from "@/lib/storage";
import {
  MAX_IMAGE_BYTES,
  newId,
  processImage,
  sniffKind,
  uploadFilename,
} from "@/lib/upload";
import type { PhotoRecord } from "@/types";

interface IncomingSource {
  url: string;
  name?: string;
}

async function fetchBuffer(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    if (ab.byteLength === 0 || ab.byteLength > MAX_IMAGE_BYTES) return null;
    return Buffer.from(ab);
  } catch {
    return null;
  }
}

async function recordFromBuffer(
  buf: Buffer,
  originalName: string,
): Promise<{ ok: true; record: PhotoRecord } | { ok: false; error: string }> {
  if (sniffKind(buf) !== "image") {
    return { ok: false, error: `Unsupported file: ${originalName}` };
  }
  let processed;
  try {
    processed = await processImage(buf);
  } catch {
    return { ok: false, error: `Could not process image: ${originalName}` };
  }
  const storage = getStorage();
  const filename = uploadFilename(`photo-${newId().slice(0, 6)}`, processed.ext);
  const { url } = await storage.putFile(filename, processed.data, processed.contentType);
  return {
    ok: true,
    record: {
      id: newId(),
      url,
      caption: "",
      name: originalName.slice(0, 300),
    },
  };
}

/**
 * Add photos.
 * - Local storage: multipart/form-data with `files`
 * - Blob storage: JSON `{ sources: [{ url, name }] }` after a direct-to-blob upload
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  const added: PhotoRecord[] = [];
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
    if (files.length > 20) {
      return NextResponse.json({ error: "Maximum 20 photos per upload" }, { status: 400 });
    }
    for (const file of files) {
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name}: too large (max 20 MB)`);
        continue;
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const out = await recordFromBuffer(buf, file.name || "photo.jpg");
      if (!out.ok) errors.push(out.error);
      else added.push(out.record);
    }
  } else {
    let body: { sources?: IncomingSource[] };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const sources = Array.isArray(body.sources) ? body.sources.slice(0, 20) : [];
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
        errors.push(`${source.name ?? "photo"}: could not fetch uploaded file`);
        continue;
      }
      const out = await recordFromBuffer(buf, source.name ?? "photo.jpg");
      if (!out.ok) {
        errors.push(out.error);
      } else {
        added.push(out.record);
        // The pre-processed original is no longer needed.
        await getStorage().deleteFile(source.url);
      }
    }
  }

  if (added.length === 0) {
    return NextResponse.json(
      { error: errors[0] ?? "No photos could be added" },
      { status: 422 },
    );
  }

  const settings = await updateSettings((current) => ({
    ...current,
    photos: [...current.photos, ...added],
  }));

  return NextResponse.json({ settings, added, errors });
}
