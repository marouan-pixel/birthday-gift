import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { getSettings, updateSettings } from "@/lib/settings/store";
import { getStorage } from "@/lib/storage";
import {
  MAX_IMAGE_BYTES,
  processImage,
  sniffKind,
  uploadFilename,
} from "@/lib/upload";
import type { PhotoRecord } from "@/types";

type Params = { params: Promise<{ id: string }> };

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

/**
 * Replace the image of an existing photo (keeps id, caption and position).
 * Same body shapes as POST /api/admin/photos: multipart `files` or JSON
 * `{ sources }` after a direct-to-blob upload.
 */
export async function POST(request: Request, { params }: Params) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const { id } = await params;

  const contentType = request.headers.get("content-type") ?? "";
  let buf: Buffer | null = null;
  let originalName = "photo.jpg";

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
    }
    const file = form.getAll("files").find((f): f is File => f instanceof File);
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "File too large (max 20 MB)" }, { status: 413 });
    }
    originalName = file.name || originalName;
    buf = Buffer.from(await file.arrayBuffer());
  } else {
    let body: { sources?: IncomingSource[] };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const source = Array.isArray(body.sources) ? body.sources[0] : undefined;
    if (!source || typeof source.url !== "string" || source.url.length > 2048) {
      return NextResponse.json({ error: "No source provided" }, { status: 400 });
    }
    originalName = source.name ?? originalName;
    buf = await fetchBuffer(source.url);
    if (!buf) {
      return NextResponse.json(
        { error: "Could not fetch the uploaded file" },
        { status: 422 },
      );
    }
    // The pre-processed upload is no longer needed.
    void getStorage().deleteFile(source.url);
  }

  if (sniffKind(buf) !== "image") {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 422 });
  }

  let processed;
  try {
    processed = await processImage(buf);
  } catch {
    return NextResponse.json({ error: "Could not process image" }, { status: 422 });
  }

  const current = await getSettings();
  const existing = current.photos.find((p) => p.id === id);
  if (!existing) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  const filename = uploadFilename(`photo-${id.slice(0, 6)}`, processed.ext);
  const { url } = await getStorage().putFile(filename, processed.data, processed.contentType);

  const settings = await updateSettings((s) => ({
    ...s,
    photos: s.photos.map((p): PhotoRecord =>
      p.id === id
        ? { ...p, url, name: originalName.slice(0, 300) }
        : p,
    ),
  }));

  // Remove the old image file after the record points at the new one.
  void getStorage().deleteFile(existing.url);

  return NextResponse.json({ settings });
}
