import { put } from "@vercel/blob/client";
import type { Settings } from "@/types";

export type StorageMode = "local" | "blob";

export interface UploadResponse {
  settings?: Settings;
  added?: unknown[];
  errors?: string[];
  error?: string;
}

function safeExt(file: File): string {
  const fromName = /\.([a-z0-9]{1,8})$/i.exec(file.name)?.[1]?.toLowerCase();
  if (fromName && /^[a-z0-9]+$/.test(fromName)) return fromName;
  const byType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "heic",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/wav": "wav",
    "audio/ogg": "ogg",
  };
  return byType[file.type] ?? "bin";
}

function safeStem(file: File): string {
  const stem = file.name.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
  const cleaned = stem.replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return (cleaned || "file").slice(0, 40);
}

async function postJson(url: string, body: unknown): Promise<UploadResponse> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return (await res.json().catch(() => ({}))) as UploadResponse;
}

/**
 * Uploads media files and returns the full updated settings.
 * - local storage: multipart POST straight to the API
 * - blob storage: direct browser→Blob PUT (bypasses the 4.5 MB
 *   serverless body limit), then the API reprocesses the sources
 */
export async function uploadFiles(
  endpoint: string,
  files: File[],
  storage: StorageMode,
): Promise<UploadResponse> {
  if (storage === "local") {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    const res = await fetch(endpoint, { method: "POST", body: form });
    return (await res.json().catch(() => ({}))) as UploadResponse;
  }

  const sources: { url: string; name: string; contentType?: string }[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const pathname = `media/${safeStem(file)}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 7)}.${safeExt(file)}`;
    try {
      const tokenRes = await fetch("/api/admin/upload-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pathname, contentType: file.type || undefined }),
      });
      const tokenData = (await tokenRes.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!tokenRes.ok || !tokenData.token) {
        errors.push(`${file.name}: ${tokenData.error ?? "could not start upload"}`);
        continue;
      }
      const blob = await put(pathname, file, {
        token: tokenData.token,
        access: "public",
        contentType: file.type || undefined,
      });
      sources.push({
        url: blob.url,
        name: file.name,
        contentType: file.type || undefined,
      });
    } catch {
      errors.push(`${file.name}: upload failed`);
    }
  }

  if (sources.length === 0) {
    return { error: errors[0] ?? "No files could be uploaded", errors };
  }

  const data = await postJson(endpoint, { sources });
  return { ...data, errors: [...(data.errors ?? []), ...errors] };
}
