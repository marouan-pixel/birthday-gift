import { open, readFile, stat } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const MIME: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  m4b: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  flac: "audio/flac",
  weba: "audio/webm",
  webm: "audio/webm",
};

type Ctx = { params: Promise<{ filepath: string[] }> };

function resolveName(filepath: string[]): string | null {
  const name = filepath.join("/");
  if (
    filepath.length !== 1 ||
    !/^[a-zA-Z0-9._-]+$/.test(name) ||
    name.includes("..")
  ) {
    return null;
  }
  return name;
}

function headersFor(contentType: string, length: number): Record<string, string> {
  return {
    "Content-Type": contentType,
    "Content-Length": String(length),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
}

/** Reads exactly `length` bytes from `start` without loading the whole file. */
async function readSlice(
  filePath: string,
  start: number,
  length: number,
): Promise<Buffer | null> {
  const handle = await open(filePath, "r").catch(() => null);
  if (!handle) return null;
  try {
    const buf = Buffer.alloc(length);
    await handle.read(buf, 0, length, start);
    return buf;
  } catch {
    return null;
  } finally {
    await handle.close().catch(() => undefined);
  }
}

/**
 * Serves locally-stored uploads (photos & audio) in development and
 * single-server production. Files live in `data/uploads/` — outside
 * `public/` so they work regardless of build-time asset manifests.
 * Vercel Blob mode never hits this route (URLs point at Blob storage).
 *
 * Publicly readable (no auth) and supports HTTP Range requests —
 * required for reliable `<audio>` playback on iOS Safari.
 */
export async function GET(
  request: Request,
  { params }: Ctx,
): Promise<NextResponse> {
  const { filepath } = await params;
  const name = resolveName(filepath);
  if (!name) return new NextResponse(null, { status: 404 });

  const filePath = path.join(process.cwd(), "data", "uploads", name);
  const st = await stat(filePath).catch(() => null);
  if (!st || !st.isFile()) return new NextResponse(null, { status: 404 });

  const size = st.size;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = MIME[ext] ?? "application/octet-stream";

  const range = request.headers.get("range");
  if (range) {
    const m = /^\s*bytes=(\d*)-(\d*)\s*$/.exec(range);
    if (m && (m[1] !== "" || m[2] !== "")) {
      let start = -1;
      let end = -1;
      let valid = false;
      if (m[1] === "") {
        // Suffix form: bytes=-N (last N bytes).
        const suffix = Number(m[2]);
        if (Number.isFinite(suffix) && suffix > 0) {
          start = Math.max(0, size - suffix);
          end = size - 1;
          valid = true;
        }
      } else {
        start = Number(m[1]);
        if (m[2] === "") {
          end = size - 1;
          valid = Number.isFinite(start);
        } else {
          const parsedEnd = Number(m[2]);
          // Invalid (end < start) → ignore Range and serve the full file.
          if (Number.isFinite(start) && Number.isFinite(parsedEnd) && parsedEnd >= start) {
            end = Math.min(parsedEnd, size - 1);
            valid = true;
          }
        }
      }

      if (valid) {
        if (start >= size) {
          // Unsatisfiable → RFC 7233 requires 416 with Content-Range.
          return new NextResponse(null, {
            status: 416,
            headers: {
              "Content-Range": `bytes */${size}`,
              "Accept-Ranges": "bytes",
            },
          });
        }
        const length = end - start + 1;
        // Buffered slice read — a streaming body races with response
        // cancellation (client aborts) inside Next.
        const slice = await readSlice(filePath, start, length);
        if (!slice) return new NextResponse(null, { status: 404 });
        return new NextResponse(new Uint8Array(slice), {
          status: 206,
          headers: {
            ...headersFor(contentType, length),
            "Content-Range": `bytes ${start}-${end}/${size}`,
          },
        });
      }
    }
    // Malformed / multi-range → fall through to a full 200 response.
  }

  const buf = await readFile(filePath).catch(() => null);
  if (!buf) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(buf), {
    headers: headersFor(contentType, size),
  });
}

/** Metadata-only probe — some browsers HEAD media before streaming it. */
export async function HEAD(
  _request: Request,
  { params }: Ctx,
): Promise<NextResponse> {
  const { filepath } = await params;
  const name = resolveName(filepath);
  if (!name) return new NextResponse(null, { status: 404 });

  const filePath = path.join(process.cwd(), "data", "uploads", name);
  const st = await stat(filePath).catch(() => null);
  if (!st || !st.isFile()) return new NextResponse(null, { status: 404 });

  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = MIME[ext] ?? "application/octet-stream";
  return new NextResponse(null, { headers: headersFor(contentType, st.size) });
}
