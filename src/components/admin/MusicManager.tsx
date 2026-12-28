"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Music4, Pause, Play, Trash2, Upload } from "lucide-react";
import type { Settings, StageId } from "@/types";
import { STAGE_IDS } from "@/types";
import { uploadFiles, type StorageMode } from "@/lib/uploadClient";
import { Card, Field, SaveBar, Select, Toggle } from "./ui";
import { useSettingsDraft } from "./useSettingsDraft";

const STAGE_LABELS: Record<StageId, string> = {
  envelope: "Envelope",
  celebration: "Celebration",
  letter: "Letter",
  album: "Album",
  special: "Arabic message",
  gift: "Gift box",
  diamonds: "Diamond reveal",
  final: "Final",
};

const SFX_FIELDS = [
  { key: "envelope", label: "Envelope open" },
  { key: "gift", label: "Gift shake" },
  { key: "birthday", label: "Celebration pop" },
] as const;

/**
 * Select value meaning "stage uses the default background loop" (first
 * track in the library). Real track ids never collide with this.
 */
const DEFAULT_OPTION = "__default__";

/** Preview player lives outside React so playback survives re-renders. */
let previewAudio: HTMLAudioElement | null = null;

function stopPreviewAudio() {
  previewAudio?.pause();
  previewAudio = null;
}

function startPreviewAudio(el: HTMLAudioElement) {
  previewAudio = el;
}

/** Extension or browser MIME — either one is enough to queue a file. */
const AUDIO_FILE_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|webm)$/i;

function looksLikeAudio(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  return type.startsWith("audio/") || AUDIO_FILE_RE.test(file.name);
}

export function MusicManager({
  initial,
  storage,
}: {
  initial: Settings;
  storage: StorageMode;
}) {
  const { draft, setDraft, save, status, error } = useSettingsDraft(initial);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const library = draft.music.library;

  useEffect(() => () => stopPreviewAudio(), []);

  const handleFiles = async (files: FileList | File[]) => {
    const all = Array.from(files);
    const list = all.filter(looksLikeAudio);
    if (list.length === 0) {
      setUploadError(
        "No audio found — choose MP3, M4A, AAC, WAV, OGG or FLAC files.",
      );
      return;
    }
    setBusy(true);
    setUploadError(null);
    try {
      const res = await uploadFiles("/api/admin/audio", list, storage);
      if (res.settings) {
        // Adopt the server's library WITHOUT replacing the whole draft —
        // a full replace used to discard stage assignments staged in the
        // form before the upload, so music never reached the public site.
        const serverLibrary = (res.settings as Settings).music.library;
        setDraft((d) => ({ ...d, music: { ...d.music, library: serverLibrary } }));
      }
      if (res.error || res.errors?.length) {
        setUploadError(res.error ?? res.errors?.join(" · ") ?? null);
      }
    } catch {
      setUploadError("Upload failed — check your connection and try again.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const preview = (id: string, url: string) => {
    if (playingId === id) {
      stopPreviewAudio();
      setPlayingId(null);
      return;
    }
    stopPreviewAudio();
    const el = new Audio(url);
    startPreviewAudio(el);
    el.volume = draft.music.volume;
    void el.play().catch(() => undefined);
    setPlayingId(id);
    el.onended = () => {
      if (previewAudio === el) previewAudio = null;
      setPlayingId(null);
    };
  };

  const setPreviewVolume = (volume: number) => {
    if (previewAudio) previewAudio.volume = volume;
  };

  const removeTrack = async (id: string) => {
    if (!window.confirm("Delete this track? Stage assignments using it are cleared.")) {
      return;
    }
    if (playingId === id) {
      stopPreviewAudio();
      setPlayingId(null);
    }
    try {
      const res = await fetch(`/api/admin/audio/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.settings) {
        // Keep unsaved draft edits; only adopt the server's library and
        // drop references to the deleted track.
        const server = data.settings as Settings;
        const deleted = id;
        setDraft((d) => ({
          ...d,
          music: {
            ...d.music,
            library: server.music.library,
            tracks: Object.fromEntries(
              Object.entries(d.music.tracks).filter(([, v]) => v !== deleted),
            ) as Settings["music"]["tracks"],
            sfx: Object.fromEntries(
              Object.entries(d.music.sfx).filter(([, v]) => v !== deleted),
            ) as Settings["music"]["sfx"],
          },
        }));
      }
    } catch {
      setUploadError("Could not delete the track.");
    }
  };

  const setMusic = (patch: Partial<Settings["music"]>) =>
    setDraft((d) => ({ ...d, music: { ...d.music, ...patch } }));

  const trackOptions = (
    current: string | undefined,
    { allowNone = true, defaultOption = false }: {
      allowNone?: boolean;
      defaultOption?: boolean;
    } = {},
  ) => (
    <>
      {defaultOption && (
        <option value={DEFAULT_OPTION}>Default — background loop</option>
      )}
      {allowNone && <option value="">None — silence</option>}
      {library.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
      {current && !library.some((t) => t.id === current) && (
        <option value={current}>Missing track (re-upload)</option>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[26px] font-semibold">Music</h1>
        <p className="mt-1 text-[14px] text-[#4A2C2F]/60">
          {library.length} track{library.length === 1 ? "" : "s"} in the library
        </p>
      </div>

      <Card
        title="Upload tracks"
        description="MP3, M4A, AAC, WAV or OGG · max 30 MB each. Upload a per-stage background loop and any one-shot effects."
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D94F55]/40 bg-[#FCECEF]/45 px-5 text-[15px] font-semibold text-[#4A2C2F] transition-colors hover:border-[#D94F55]/65 hover:bg-[#FCECEF]/75 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 size={18} className="animate-spin text-[#D94F55]" />
          ) : (
            <Upload size={18} className="text-[#D94F55]" />
          )}
          {busy ? "Uploading…" : "Choose audio files"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files);
          }}
        />
        {uploadError && (
          <p className="mt-3 rounded-xl bg-[#B3261E]/8 px-3.5 py-2.5 text-[13.5px] font-medium text-[#B3261E]">
            {uploadError}
          </p>
        )}
      </Card>

      <Card
        title="Library"
        description="Tap play to preview. Deleting a track also clears any stage that used it."
      >
        {library.length === 0 ? (
          <p className="rounded-xl bg-[#FFF5EE] px-4 py-6 text-center text-[14px] text-[#4A2C2F]/55">
            No tracks yet — upload some above.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {library.map((track) => (
              <li
                key={track.id}
                className="flex items-center gap-3 rounded-xl border border-black/6 bg-[#FFFCFA] px-3 py-2.5"
              >
                <button
                  type="button"
                  aria-label={playingId === track.id ? "Pause" : "Play"}
                  onClick={() => preview(track.id, track.url)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D94F55] text-white transition-transform active:scale-95"
                >
                  {playingId === track.id ? (
                    <Pause size={17} fill="currentColor" />
                  ) : (
                    <Play size={17} fill="currentColor" />
                  )}
                </button>
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium text-[#4A2C2F]">
                  {track.name}
                </span>
                <button
                  type="button"
                  aria-label="Delete track"
                  onClick={() => void removeTrack(track.id)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B3261E]/20 bg-white text-[#B3261E] transition-colors hover:bg-[#B3261E]/8"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Stage soundtracks"
        description="One looping background track per stage. “Default” plays the first track in the library across the whole experience; “None” keeps the stage silent."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {STAGE_IDS.map((stage) => (
            <Field
              key={stage}
              htmlFor={`stage-${stage}`}
              label={STAGE_LABELS[stage]}
            >
              <Select
                id={`stage-${stage}`}
                value={draft.music.tracks[stage] ?? DEFAULT_OPTION}
                onChange={(e) => {
                  const v = e.target.value;
                  setMusic({
                    tracks: {
                      ...draft.music.tracks,
                      [stage]: v === DEFAULT_OPTION ? undefined : v,
                    },
                  });
                }}
              >
                {trackOptions(draft.music.tracks[stage], { defaultOption: true })}
              </Select>
            </Field>
          ))}
        </div>
      </Card>

      <Card
        title="Sound effects"
        description="Short one-shots that fire on interaction."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {SFX_FIELDS.map((f) => (
            <Field key={f.key} htmlFor={`sfx-${f.key}`} label={f.label}>
              <Select
                id={`sfx-${f.key}`}
                value={draft.music.sfx[f.key] ?? ""}
                onChange={(e) =>
                  setMusic({
                    sfx: { ...draft.music.sfx, [f.key]: e.target.value || undefined },
                  })
                }
              >
                {trackOptions(draft.music.sfx[f.key])}
              </Select>
            </Field>
          ))}
        </div>
      </Card>

      <Card title="Playback">
        <div className="flex flex-col gap-4">
          <Toggle
            id="music-enabled"
            label="Music enabled for visitors"
            checked={draft.music.enabled}
            onChange={(v) => setMusic({ enabled: v })}
          />
          <Field
            htmlFor="music-volume"
            label={`Master volume — ${Math.round(draft.music.volume * 100)}%`}
          >
            <input
              id="music-volume"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(draft.music.volume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                setMusic({ volume: v });
                setPreviewVolume(v);
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#FCECEF] accent-[#D94F55]"
            />
          </Field>
          <p className="flex items-center gap-2 text-[13px] text-[#4A2C2F]/55">
            <Music4 size={15} />
            Visitors tap once to start audio (mobile browsers require it).
          </p>
        </div>
        <SaveBar status={status} error={error} onSave={save} />
      </Card>
    </div>
  );
}
