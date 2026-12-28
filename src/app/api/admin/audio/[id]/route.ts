import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/security";
import { updateSettings } from "@/lib/settings/store";
import { getStorage } from "@/lib/storage";
import type { StageId } from "@/types";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, { params }: Params) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const { id } = await params;

  const settings = await updateSettings((current) => {
    const target = current.music.library.find((t) => t.id === id);
    if (target) void getStorage().deleteFile(target.url);

    const tracks: Partial<Record<StageId, string>> = {};
    for (const [stage, trackId] of Object.entries(current.music.tracks)) {
      if (trackId !== id) {
        tracks[stage as StageId] = trackId;
      }
    }
    const sfx = {
      envelope: current.music.sfx.envelope === id ? undefined : current.music.sfx.envelope,
      gift: current.music.sfx.gift === id ? undefined : current.music.sfx.gift,
      birthday: current.music.sfx.birthday === id ? undefined : current.music.sfx.birthday,
    };

    return {
      ...current,
      music: {
        ...current.music,
        library: current.music.library.filter((t) => t.id !== id),
        tracks,
        sfx,
      },
    };
  });

  return NextResponse.json({ settings });
}
