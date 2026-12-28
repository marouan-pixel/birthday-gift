import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { updateSettings } from "@/lib/settings/store";
import { getStorage } from "@/lib/storage";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const { id } = await params;

  let body: { caption?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body.caption !== "string" || body.caption.length > 300) {
    return NextResponse.json({ error: "Caption must be ≤ 300 characters" }, { status: 422 });
  }

  let found = false;
  const settings = await updateSettings((current) => ({
    ...current,
    photos: current.photos.map((p) => {
      if (p.id !== id) return p;
      found = true;
      return { ...p, caption: body.caption as string };
    }),
  }));

  if (!found) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  return NextResponse.json({ settings });
}

export async function DELETE(request: Request, { params }: Params) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const { id } = await params;

  const settings0 = await updateSettings((current) => {
    const target = current.photos.find((p) => p.id === id);
    if (target) {
      void getStorage().deleteFile(target.url);
    }
    return {
      ...current,
      photos: current.photos.filter((p) => p.id !== id),
    };
  });

  return NextResponse.json({ settings: settings0 });
}
