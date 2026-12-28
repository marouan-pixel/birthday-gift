import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { updateSettings } from "@/lib/settings/store";

/** Reorder photos by passing the full list of ids in the desired order. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  let body: { ids?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (
    !Array.isArray(body.ids) ||
    !body.ids.every((x) => typeof x === "string") ||
    body.ids.length > 100
  ) {
    return NextResponse.json({ error: "ids must be an array of strings" }, { status: 422 });
  }
  const ids = body.ids as string[];

  let found = 0;
  const settings = await updateSettings((current) => {
    const byId = new Map(current.photos.map((p) => [p.id, p]));
    const reordered = ids
      .map((id) => byId.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    found = reordered.length;
    // Keep any photos missing from the payload at the end (defensive).
    const rest = current.photos.filter((p) => !ids.includes(p.id));
    return { ...current, photos: [...reordered, ...rest] };
  });

  if (found === 0) {
    return NextResponse.json({ error: "No matching photos" }, { status: 422 });
  }
  return NextResponse.json({ settings });
}
