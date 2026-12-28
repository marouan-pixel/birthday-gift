import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { getStorageMode } from "@/lib/storage";

/**
 * Issues a short-lived client upload token so large files (photos / MP3s)
 * can go straight from the browser to Vercel Blob, bypassing the 4.5 MB
 * serverless request-body limit. Only available to authenticated admins.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (getStorageMode() !== "blob") {
    return NextResponse.json({ error: "Blob storage is not configured" }, { status: 400 });
  }

  const rw = process.env.BLOB_READ_WRITE_TOKEN;
  if (!rw) {
    return NextResponse.json({ error: "Blob token missing" }, { status: 500 });
  }

  let body: { pathname?: string; contentType?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const pathname = body.pathname;
  if (
    typeof pathname !== "string" ||
    pathname.length > 300 ||
    !/^media\/[a-zA-Z0-9._-]+$/.test(pathname)
  ) {
    return NextResponse.json({ error: "Invalid pathname" }, { status: 400 });
  }

  const allowedContentTypes = (body.contentType ?? "").startsWith("image/")
    ? ["image/*"]
    : (body.contentType ?? "").startsWith("audio/")
      ? ["audio/*"]
      : undefined;

  try {
    const token = await generateClientTokenFromReadWriteToken({
      token: rw,
      pathname,
      allowedContentTypes,
      maximumSizeInBytes: 30 * 1024 * 1024,
      addRandomSuffix: true,
      validUntil: Date.now() + 10 * 60 * 1000,
    });
    return NextResponse.json({ token });
  } catch (err) {
    console.error("upload token failed:", err);
    return NextResponse.json({ error: "Could not issue upload token" }, { status: 500 });
  }
}
