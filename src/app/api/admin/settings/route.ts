import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { getSettings, putSettings } from "@/lib/settings/store";
import { settingsSchema } from "@/lib/settings/schema";
import { getStorageMode } from "@/lib/storage";

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json({ settings, storage: getStorageMode() });
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues.slice(0, 8) },
      { status: 422 },
    );
  }

  const current = await getSettings();
  // Photos & audio library are managed by their own endpoints — never
  // accept (and possibly wipe) them through a general settings save.
  const next = {
    ...parsed.data,
    photos: current.photos,
    music: { ...parsed.data.music, library: current.music.library },
  };

  try {
    const saved = await putSettings(next);
    return NextResponse.json({ settings: saved, storage: getStorageMode() });
  } catch (err) {
    console.error("settings save failed:", err);
    return NextResponse.json(
      { error: "Could not persist settings. Check server storage configuration." },
      { status: 500 },
    );
  }
}
