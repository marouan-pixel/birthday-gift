"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, X } from "lucide-react";
import { Card, Field, SaveBar, TextArea, TextInput } from "./ui";
import { setContentField, useSettingsDraft } from "./useSettingsDraft";
import type { Settings, StageId } from "@/types";

type StageTab = StageId;

const STAGE_TABS: { id: StageTab; label: string }[] = [
  { id: "envelope", label: "Envelope" },
  { id: "celebration", label: "Celebration" },
  { id: "letter", label: "Letter" },
  { id: "album", label: "Album" },
  { id: "special", label: "Arabic" },
  { id: "gift", label: "Gift" },
  { id: "diamonds", label: "Diamonds" },
  { id: "final", label: "Final" },
];

/* ------------------------------------------------------------------ */
/* Preview mockups — render the draft text the way each stage shows it */
/* ------------------------------------------------------------------ */

function EnvelopeMock({ s }: { s: Settings }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-5">
      <div
        className="w-full max-w-[280px] rounded-2xl px-5 py-6 text-center shadow-[0_18px_40px_-22px_rgba(74,44,47,0.6)]"
        style={{ background: s.colors.envelope }}
      >
        <div
          className="mx-auto mb-4 h-0 w-0 border-x-[140px] border-t-[70px] border-x-transparent"
          style={{ borderTopColor: s.colors.envelopeDark }}
        />
        <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-white/95">
          {s.content.envelope.message}
        </p>
        <p className="mt-3 font-display text-[13px] italic text-white/85">
          {s.content.envelope.signature}
        </p>
        <div
          className="mx-auto mt-4 h-9 w-9 rounded-full shadow"
          style={{ background: s.colors.seal }}
        />
      </div>
      <p className="text-[12px] text-white/70">Tap the envelope to open →</p>
    </div>
  );
}

function CelebrationMock({ s }: { s: Settings }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-5 text-center">
      <p className="text-[44px] leading-none">🎈</p>
      <h3
        className="font-display text-[30px] font-bold leading-tight"
        style={{ color: s.colors.seal }}
      >
        {s.content.celebration.title}
      </h3>
      <p className="text-[15px]" style={{ color: s.colors.text }}>
        {s.content.celebration.subtitle}
      </p>
      <span
        className="mt-3 rounded-full px-5 py-2 text-[13px] font-semibold text-white"
        style={{ background: s.colors.accent }}
      >
        Continue →
      </span>
    </div>
  );
}

function LetterMock({ s }: { s: Settings }) {
  return (
    <div className="flex h-full items-center justify-center px-4 py-6">
      <div className="max-h-full w-full overflow-auto rounded-2xl bg-[#FFFDF9] px-5 py-5 shadow-[0_18px_40px_-24px_rgba(74,44,47,0.55)]">
        <span
          className="mb-3 block h-px w-14"
          style={{ background: s.colors.gold }}
        />
        <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#4A2C2F]">
          {s.content.letter.body}
        </p>
      </div>
    </div>
  );
}

function AlbumMock({ s }: { s: Settings }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-5 text-center">
      <div className="rotate-[-3deg] rounded-xl bg-white p-3 pb-6 shadow-[0_16px_36px_-20px_rgba(74,44,47,0.6)]">
        <div
          className="flex h-32 w-40 items-center justify-center rounded text-[34px]"
          style={{ background: `${s.colors.bgFrom}` }}
        >
          📷
        </div>
        <p className="mt-2 text-[11px] text-[#4A2C2F]/70">
          {s.photos[0]?.caption || "Photo caption"}
        </p>
      </div>
      <p className="text-[13px] leading-relaxed" style={{ color: s.colors.text }}>
        {s.content.album.description}
      </p>
      <div className="flex gap-3 text-[13px] text-[#4A2C2F]/60">
        <span>‹ Prev</span>
        <span>
          1 / {Math.max(1, s.photos.length)}
        </span>
        <span>Next ›</span>
      </div>
    </div>
  );
}

function SpecialMock({ s }: { s: Settings }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-5 text-center">
      <p
        dir="rtl"
        lang="ar"
        className="whitespace-pre-line text-[17px] leading-loose text-[#4A2C2F]"
        style={{ fontFamily: "var(--font-arabic, serif)" }}
      >
        {s.content.special.messageAr}
      </p>
      <span
        className="rounded-full px-5 py-2.5 text-[13.5px] font-semibold text-white"
        style={{ background: s.colors.accent }}
      >
        {s.content.special.cta}
      </span>
    </div>
  );
}

function GiftMock({ s, phase }: { s: Settings; phase: "box" | "diamonds" }) {
  const n = s.gift.diamonds;
  if (phase === "box") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-[64px] leading-none">🎁</p>
        <p className="font-display text-[18px] font-semibold" style={{ color: s.colors.seal }}>
          This is for you… 🎁
        </p>
        <span
          className="rounded-full px-5 py-2.5 text-[13.5px] font-semibold text-white"
          style={{ background: s.colors.accent }}
        >
          Open your gift
        </span>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
      <p className="text-[12px] uppercase tracking-[0.3em] text-[#4A2C2F]/70">You got</p>
      <p className="font-display text-[52px] font-bold leading-none text-[#2563EB]">
        {n} 💎
      </p>
      <p className="font-display text-[20px] font-semibold" style={{ color: s.colors.gold }}>
        {s.content.gift.announcement}
      </p>
      <p className="mt-3 rounded-2xl bg-white/85 px-4 py-3 text-[13.5px] leading-snug text-[#4A2C2F] shadow">
        {s.content.gift.subline.replace(/\{n\}/g, String(n))}
      </p>
    </div>
  );
}

function FinalMock({ s }: { s: Settings }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-display text-[17px] font-semibold" style={{ color: s.colors.seal }}>
        {s.content.final.lead}
      </p>
      <div className="w-full rounded-2xl bg-white px-4 py-5 shadow-[0_18px_40px_-24px_rgba(74,44,47,0.55)]">
        <p
          className="whitespace-pre-line text-[15px] font-semibold leading-relaxed"
          style={{ color: s.colors.seal }}
        >
          {s.content.final.message}
        </p>
        <p className="mt-3 text-[18px]">❤️</p>
      </div>
      <span className="rounded-full border px-4 py-2 text-[12.5px] text-[#4A2C2F]/70">
        ↺ Replay the surprise
      </span>
    </div>
  );
}

/* ------------------------------ Modal ----------------------------- */

function PreviewModal({
  settings,
  initialTab,
  onClose,
}: {
  settings: Settings;
  initialTab: StageTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<StageTab>(initialTab);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [onKeyDown]);

  const bg = `linear-gradient(180deg, ${settings.colors.bgFrom}, ${settings.colors.bgTo})`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stage preview"
      className="fixed inset-0 z-50 flex flex-col bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="mx-auto flex w-full max-w-[430px] flex-1 flex-col overflow-hidden pt-[env(safe-area-inset-top)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-[15px] font-semibold text-white">Preview (unsaved draft)</p>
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
          className="relative mx-4 flex-1 overflow-hidden rounded-3xl border-4 border-white/25 shadow-2xl"
          style={{ background: bg, minHeight: 480 }}
        >
          {tab === "envelope" && <EnvelopeMock s={settings} />}
          {tab === "celebration" && <CelebrationMock s={settings} />}
          {tab === "letter" && <LetterMock s={settings} />}
          {tab === "album" && <AlbumMock s={settings} />}
          {tab === "special" && <SpecialMock s={settings} />}
          {tab === "gift" && <GiftMock s={settings} phase="box" />}
          {tab === "diamonds" && <GiftMock s={settings} phase="diamonds" />}
          {tab === "final" && <FinalMock s={settings} />}
        </div>

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto px-4 pb-[calc(env(safe-area-inset-bottom)+12px)]">
          {STAGE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors ${
                tab === t.id
                  ? "bg-white text-[#4A2C2F]"
                  : "bg-white/20 text-white/85 hover:bg-white/30"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Form ------------------------------- */

export function MessagesForm({ initial }: { initial: Settings }) {
  const { draft, setDraft, save, status, error } = useSettingsDraft(initial);
  const [preview, setPreview] = useState<StageTab | null>(null);

  const set = (section: keyof Settings["content"], key: string, value: string) =>
    setContentField(setDraft, section, key as never, value);

  const previewBtn = (tab: StageTab) => (
    <button
      type="button"
      onClick={() => setPreview(tab)}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D94F55]/35 bg-[#FCECEF] px-3.5 text-[13px] font-semibold text-[#D94F55] transition-colors hover:bg-[#FCECEF]/70"
    >
      <Eye size={14} /> Preview
    </button>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-semibold">Messages</h1>
          <p className="mt-1 text-[14px] text-[#4A2C2F]/60">
            Every word of the experience — edit, preview, then save.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreview("envelope")}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D94F55] px-5 text-[14.5px] font-semibold text-white shadow-[0_12px_28px_-16px_rgba(217,79,85,0.95)] transition-all hover:brightness-105 active:scale-[0.98]"
        >
          <Eye size={16} /> Preview all stages
        </button>
      </div>

      <Card
        title="1 · Envelope"
        description="The letter that slides out when the envelope opens."
        actions={previewBtn("envelope")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="env-message" label="Message" hint="Line breaks are kept.">
            <TextArea
              id="env-message"
              value={draft.content.envelope.message}
              onChange={(e) => set("envelope", "message", e.target.value)}
            />
          </Field>
          <Field htmlFor="env-signature" label="Signature">
            <TextInput
              id="env-signature"
              value={draft.content.envelope.signature}
              onChange={(e) => set("envelope", "signature", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card
        title="2 · Celebration"
        description="The big headline after the envelope opens."
        actions={previewBtn("celebration")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="cel-title" label="Headline">
            <TextInput
              id="cel-title"
              value={draft.content.celebration.title}
              onChange={(e) => set("celebration", "title", e.target.value)}
            />
          </Field>
          <Field htmlFor="cel-subtitle" label="Subtitle">
            <TextInput
              id="cel-subtitle"
              value={draft.content.celebration.subtitle}
              onChange={(e) => set("celebration", "subtitle", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card
        title="3 · Letter"
        description="The full handwritten letter. Line breaks become paragraph breaks."
        actions={previewBtn("letter")}
      >
        <Field htmlFor="letter-body" label="Letter body">
          <TextArea
            id="letter-body"
            className="min-h-[220px]"
            value={draft.content.letter.body}
            onChange={(e) => set("letter", "body", e.target.value)}
          />
        </Field>
      </Card>

      <Card
        title="4 · Album"
        description="Text shown above the photos."
        actions={previewBtn("album")}
      >
        <Field htmlFor="album-desc" label="Description">
          <TextArea
            id="album-desc"
            value={draft.content.album.description}
            onChange={(e) => set("album", "description", e.target.value)}
          />
        </Field>
      </Card>

      <Card
        title="5 · Arabic message"
        description="Shown right-to-left with the Amiri font."
        actions={previewBtn("special")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="ar-body" label="Message (Darija)">
            <TextArea
              id="ar-body"
              dir="rtl"
              lang="ar"
              className="min-h-[130px] text-right"
              value={draft.content.special.messageAr}
              onChange={(e) => set("special", "messageAr", e.target.value)}
            />
          </Field>
          <Field htmlFor="ar-cta" label="Button text">
            <TextInput
              id="ar-cta"
              value={draft.content.special.cta}
              onChange={(e) => set("special", "cta", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card
        title="6 · Gift & diamonds"
        description="Text around the 3D gift reveal. The diamond number itself lives in Settings."
        actions={previewBtn("gift")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="gift-announcement" label="Announcement">
            <TextInput
              id="gift-announcement"
              value={draft.content.gift.announcement}
              onChange={(e) => set("gift", "announcement", e.target.value)}
            />
          </Field>
          <Field
            htmlFor="gift-subline"
            label="Message under the number"
            hint="Use {n} for the diamond count."
          >
            <TextInput
              id="gift-subline"
              value={draft.content.gift.subline}
              onChange={(e) => set("gift", "subline", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card
        title="8 · Final message"
        description="The closing words of the whole experience."
        actions={previewBtn("final")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="final-lead" label="Lead-in line">
            <TextArea
              id="final-lead"
              className="min-h-[92px]"
              value={draft.content.final.lead}
              onChange={(e) => set("final", "lead", e.target.value)}
            />
          </Field>
          <Field htmlFor="final-message" label="Closing message">
            <TextArea
              id="final-message"
              className="min-h-[92px]"
              value={draft.content.final.message}
              onChange={(e) => set("final", "message", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-4 z-10">
        <div className="rounded-2xl border border-black/5 bg-white/95 p-4 shadow-[0_18px_44px_-24px_rgba(74,44,47,0.5)] backdrop-blur-sm">
          <SaveBar status={status} error={error} onSave={save} label="Save messages" />
        </div>
      </div>

      {preview && (
        <PreviewModal
          settings={draft}
          initialTab={preview}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}
