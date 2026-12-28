"use client";

import { useCallback, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  ImagePlus,
  Loader2,
  Replace,
  Trash2,
  X,
} from "lucide-react";
import type { Settings } from "@/types";
import { uploadFiles, type StorageMode } from "@/lib/uploadClient";
import { Card, Field, SaveBar, TextArea } from "./ui";
import { setContentField, useSettingsDraft } from "./useSettingsDraft";

/* ------------------------- Album preview --------------------------- */

function AlbumPreview({
  settings,
  onClose,
}: {
  settings: Settings;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const photos = settings.photos;
  const count = photos.length;
  const photo = photos[Math.min(index, Math.max(0, count - 1))];

  const go = (dir: -1 | 1) => {
    if (count === 0) return;
    setIndex((i) => (i + dir + count) % count);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Album preview"
      className="fixed inset-0 z-50 flex flex-col bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="mx-auto flex w-full max-w-[430px] flex-1 flex-col overflow-hidden pt-[env(safe-area-inset-top)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-[15px] font-semibold text-white">Album preview</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div
          className="mx-4 flex flex-1 flex-col items-center justify-center gap-4 overflow-auto rounded-3xl border-4 border-white/25 px-5 py-6"
          style={{
            background: `linear-gradient(180deg, ${settings.colors.bgFrom}, ${settings.colors.bgTo})`,
            minHeight: 460,
          }}
        >
          <p
            className="text-center font-display text-[19px] font-semibold"
            style={{ color: settings.colors.seal }}
          >
            {settings.content.album.description}
          </p>

          {count === 0 ? (
            <div className="rounded-2xl bg-white/70 px-6 py-8 text-center text-[14px] text-[#4A2C2F]/60">
              No photos yet — upload some to see them here.
            </div>
          ) : (
            <>
              <div className="rotate-[-2deg] rounded-xl bg-white p-3 pb-5 shadow-[0_18px_44px_-22px_rgba(74,44,47,0.6)]">
                <div className="flex h-56 w-full max-w-[300px] items-center justify-center overflow-hidden rounded bg-[#FCECEF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={photo.caption || `Photo ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2.5 text-center text-[13px] text-[#4A2C2F]/75">
                  {photo.caption || "—"}
                </p>
              </div>

              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#4A2C2F] shadow active:scale-95"
                  aria-label="Previous photo"
                >
                  <ArrowLeft size={18} />
                </button>
                <span className="min-w-[64px] text-center text-[14px] font-medium text-[#4A2C2F]">
                  {index + 1} / {count}
                </span>
                <button
                  type="button"
                  onClick={() => go(1)}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#4A2C2F] shadow active:scale-95"
                  aria-label="Next photo"
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </>
          )}
        </div>

        <p className="px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3 text-center text-[13px] text-white/75">
          {settings.album.autoplay
            ? `Auto-advances every ${settings.album.autoplayDelay}s in the real album`
            : "Manual Next/Prev in the real album"}
        </p>
      </div>
    </div>
  );
}

/* --------------------------- Caption ------------------------------- */

function CaptionInput({
  value,
  onCommit,
  disabled,
}: {
  photoId: string;
  value: string;
  onCommit: (caption: string) => void;
  disabled: boolean;
}) {
  const [local, setLocal] = useState(value);
  const [saving, setSaving] = useState(false);

  const commit = async () => {
    if (local === value || saving) return;
    setSaving(true);
    await onCommit(local);
    setSaving(false);
  };

  return (
    <div className="relative">
      <input
        type="text"
        value={local}
        disabled={disabled}
        maxLength={300}
        placeholder="Add a caption…"
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void commit();
          }
        }}
        className="w-full rounded-lg border border-black/8 bg-white/80 px-2.5 py-1.5 text-[13px] text-[#4A2C2F] outline-none transition-colors placeholder:text-[#4A2C2F]/35 focus:border-[#D94F55]/50 focus:ring-2 focus:ring-[#D94F55]/12"
      />
      {saving && (
        <Loader2
          size={13}
          className="absolute right-2 top-1/2 -translate-y-1/2 animate-spin text-[#D94F55]"
        />
      )}
    </div>
  );
}

/* --------------------------- Manager ------------------------------- */

export function PhotosManager({
  initial,
  storage,
}: {
  initial: Settings;
  storage: StorageMode;
}) {
  const { draft, setDraft, replace, save, status, error } =
    useSettingsDraft(initial);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const dragIndex = useRef<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [replaceTarget, setReplaceTarget] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const photos = draft.photos;

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (list.length === 0) {
      setUploadError("Please choose image files (JPG, PNG, WebP…).");
      return;
    }
    setBusy(true);
    setUploadError(null);
    setUploadedCount(0);
    try {
      const res = await uploadFiles("/api/admin/photos", list, storage);
      if (res.settings) replace(res.settings);
      if (res.added?.length) setUploadedCount(res.added.length);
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

  const handleReplace = async (file: File) => {
    if (!replaceTarget || !file.type.startsWith("image/")) return;
    setBusy(true);
    setUploadError(null);
    try {
      const res = await uploadFiles(
        `/api/admin/photos/${replaceTarget}/replace`,
        [file],
        storage,
      );
      if (res.settings) replace(res.settings);
      if (res.error || res.errors?.length) {
        setUploadError(res.error ?? res.errors?.join(" · ") ?? null);
      }
    } catch {
      setUploadError("Replace failed — try again.");
    } finally {
      setBusy(false);
      setReplaceTarget(null);
      if (replaceRef.current) replaceRef.current.value = "";
    }
  };

  const setCaption = async (caption: string, id: string) => {
    try {
      const res = await fetch(`/api/admin/photos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.settings) replace(data.settings as Settings);
    } catch {
      /* keep local value; next edit retries */
    }
  };

  const applyOrder = useCallback(
    async (next: Settings["photos"]) => {
      setDraft((d) => ({ ...d, photos: next }));
      try {
        const res = await fetch("/api/admin/photos/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: next.map((p) => p.id) }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.settings) replace(data.settings as Settings);
      } catch {
        /* re-syncs on next save */
      }
    },
    [setDraft, replace],
  );

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    void applyOrder(next);
  };

  const dropOn = (index: number) => {
    const from = dragIndex.current;
    dragIndex.current = null;
    setDragOverIndex(null);
    if (from === null || from === index) return;
    const next = [...photos];
    const [moved] = next.splice(from, 1);
    next.splice(index, 0, moved);
    void applyOrder(next);
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this photo permanently?")) return;
    try {
      const res = await fetch(`/api/admin/photos/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.settings) replace(data.settings as Settings);
    } catch {
      setUploadError("Could not delete the photo.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-semibold">Album Photos</h1>
          <p className="mt-1 text-[14px] text-[#4A2C2F]/60">
            {photos.length} photo{photos.length === 1 ? "" : "s"} ·{" "}
            {storage === "blob" ? "Vercel Blob" : "server disk"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D94F55] px-5 text-[14.5px] font-semibold text-white shadow-[0_12px_28px_-16px_rgba(217,79,85,0.95)] transition-all hover:brightness-105 active:scale-[0.98]"
        >
          <Eye size={16} /> Preview album
        </button>
      </div>

      <Card
        title="Add photos"
        description="JPG, PNG or WebP · max 20 MB each. Images are resized to 1600px and converted to WebP automatically."
      >
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) void handleFiles(e.dataTransfer.files);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
          }}
          className="flex min-h-[150px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#D94F55]/35 bg-[#FCECEF]/45 px-5 py-7 text-center transition-colors hover:border-[#D94F55]/60 hover:bg-[#FCECEF]/70"
        >
          {busy ? (
            <Loader2 size={26} className="animate-spin text-[#D94F55]" />
          ) : (
            <ImagePlus size={26} className="text-[#D94F55]" />
          )}
          <p className="text-[15px] font-semibold text-[#4A2C2F]">
            {busy ? "Working…" : "Tap or drop photos here"}
          </p>
          <p className="text-[13px] text-[#4A2C2F]/55">
            {uploadedCount > 0
              ? `${uploadedCount} added — caption them below.`
              : "Multiple files supported"}
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files);
          }}
        />
        <input
          ref={replaceRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleReplace(f);
          }}
        />
        {uploadError && (
          <p className="mt-3 rounded-xl bg-[#B3261E]/8 px-3.5 py-2.5 text-[13.5px] font-medium text-[#B3261E]">
            {uploadError}
          </p>
        )}
      </Card>

      <Card
        title="Order & captions"
        description="Drag cards to reorder (desktop) or use the arrows. Captions save automatically when you leave the field."
        actions={
          photos.length > 0 ? (
            <span className="rounded-full bg-[#FCECEF] px-3 py-1 text-[12.5px] font-semibold text-[#D94F55]">
              {photos.length}
            </span>
          ) : undefined
        }
      >
        {photos.length === 0 ? (
          <p className="rounded-xl bg-[#FFF5EE] px-4 py-6 text-center text-[14px] text-[#4A2C2F]/55">
            No photos yet — upload some above to build the album.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo, i) => (
              <li
                key={photo.id}
                draggable={!busy}
                onDragStart={() => {
                  dragIndex.current = i;
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragIndex.current !== null) setDragOverIndex(i);
                }}
                onDragLeave={() =>
                  setDragOverIndex((d) => (d === i ? null : d))
                }
                onDrop={(e) => {
                  e.preventDefault();
                  dropOn(i);
                }}
                onDragEnd={() => {
                  dragIndex.current = null;
                  setDragOverIndex(null);
                }}
                className={`cursor-grab overflow-hidden rounded-2xl border bg-[#FFFCFA] shadow-[0_10px_24px_-20px_rgba(74,44,47,0.5)] transition-all active:cursor-grabbing ${
                  dragOverIndex === i
                    ? "border-[#D94F55] ring-2 ring-[#D94F55]/35"
                    : "border-black/6"
                }`}
              >
                <div className="relative aspect-4/3 bg-[#FCECEF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={photo.caption || `Photo ${i + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {i + 1}
                  </span>
                </div>
                <div className="flex flex-col gap-2 p-2.5">
                  <CaptionInput
                    photoId={photo.id}
                    value={photo.caption}
                    disabled={busy}
                    onCommit={(caption) => setCaption(caption, photo.id)}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        aria-label="Move earlier"
                        disabled={i === 0 || busy}
                        onClick={() => move(i, -1)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-black/8 bg-white text-[#4A2C2F] transition-colors hover:bg-[#FCECEF] disabled:opacity-35"
                      >
                        <ArrowLeft size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Move later"
                        disabled={i === photos.length - 1 || busy}
                        onClick={() => move(i, 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-black/8 bg-white text-[#4A2C2F] transition-colors hover:bg-[#FCECEF] disabled:opacity-35"
                      >
                        <ArrowRight size={16} />
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        aria-label="Replace photo"
                        disabled={busy}
                        onClick={() => {
                          setReplaceTarget(photo.id);
                          replaceRef.current?.click();
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D94F55]/25 bg-white text-[#D94F55] transition-colors hover:bg-[#D94F55]/8 disabled:opacity-35"
                      >
                        <Replace size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete photo"
                        disabled={busy}
                        onClick={() => void remove(photo.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B3261E]/20 bg-white text-[#B3261E] transition-colors hover:bg-[#B3261E]/8 disabled:opacity-35"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Album text"
        description="The description shown above the photos in the album stage."
      >
        <Field htmlFor="album-description" label="Description">
          <TextArea
            id="album-description"
            value={draft.content.album.description}
            onChange={(e) =>
              setContentField(setDraft, "album", "description", e.target.value)
            }
          />
        </Field>
        <SaveBar status={status} error={error} onSave={save} />
      </Card>

      {previewOpen && (
        <AlbumPreview settings={draft} onClose={() => setPreviewOpen(false)} />
      )}
    </div>
  );
}
