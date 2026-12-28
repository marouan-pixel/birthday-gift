"use client";

import { Card, ColorField, Field, SaveBar, Select, TextInput, Toggle } from "./ui";
import { useSettingsDraft } from "./useSettingsDraft";
import { STAGE_IDS, type Settings, type StageId } from "@/types";

const COLOR_FIELDS: {
  key: keyof Settings["colors"];
  label: string;
  group: string;
}[] = [
  { key: "bgFrom", label: "Background top", group: "Background" },
  { key: "bgTo", label: "Background bottom", group: "Background" },
  { key: "envelope", label: "Envelope paper", group: "Envelope" },
  { key: "envelopeDark", label: "Envelope fold", group: "Envelope" },
  { key: "seal", label: "Wax seal", group: "Envelope" },
  { key: "ribbon", label: "Ribbon", group: "Gift & accents" },
  { key: "gift", label: "Gift box", group: "Gift & accents" },
  { key: "gold", label: "Gold accents", group: "Gift & accents" },
  { key: "accent", label: "Buttons & hearts", group: "Gift & accents" },
  { key: "text", label: "Text", group: "Gift & accents" },
];

const GROUPS = ["Background", "Envelope", "Gift & accents"];

const STAGE_LABELS: Record<StageId, string> = {
  envelope: "1 · Envelope",
  celebration: "2 · Celebration",
  letter: "3 · Letter",
  album: "4 · Album",
  special: "5 · Arabic message",
  gift: "6 · Gift box",
  diamonds: "7 · Diamond reveal",
  final: "8 · Final",
};

export function GeneralSettingsForm({ initial }: { initial: Settings }) {
  const { draft, setDraft, save, status, error } = useSettingsDraft(initial);

  const setMusic = (patch: Partial<Settings["music"]>) =>
    setDraft((d) => ({ ...d, music: { ...d.music, ...patch } }));

  const activeCount = STAGE_IDS.filter((id) => draft.stages[id]).length;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[26px] font-semibold">General Settings</h1>
        <p className="mt-1 text-[14px] text-[#4A2C2F]/60">
          Colors, animations, the gift reveal, stage flow and album timing.
        </p>
      </div>

      <Card
        title="Colors"
        description="Pick with the color wheel or type a hex value like #D94F55."
      >
        <div className="flex flex-col gap-5">
          {GROUPS.map((group) => (
            <div key={group}>
              <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-[#4A2C2F]/45">
                {group}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {COLOR_FIELDS.filter((f) => f.group === group).map((f) => (
                  <ColorField
                    key={f.key}
                    id={`color-${f.key}`}
                    label={f.label}
                    value={draft.colors[f.key]}
                    onChange={(v) =>
                      setDraft((d) => ({ ...d, colors: { ...d.colors, [f.key]: v } }))
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="Gift reveal"
        description="The number that counts up when the 3D box opens."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="gift-diamonds" label="Diamond quantity" hint="1 – 999,999">
            <TextInput
              id="gift-diamonds"
              type="number"
              min={1}
              max={999999}
              value={draft.gift.diamonds}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  gift: {
                    ...d.gift,
                    diamonds: Math.max(1, Math.min(999999, Number(e.target.value) || 1)),
                  },
                }))
              }
            />
          </Field>
          <Field htmlFor="gift-announcement" label="Announcement text">
            <TextInput
              id="gift-announcement"
              value={draft.content.gift.announcement}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  content: {
                    ...d.content,
                    gift: { ...d.content.gift, announcement: e.target.value },
                  },
                }))
              }
            />
          </Field>
          <div className="sm:col-span-2">
            <Field
              htmlFor="gift-subline"
              label="Message under the number"
              hint="Use {n} where the diamond count should appear."
            >
              <TextInput
                id="gift-subline"
                value={draft.content.gift.subline}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    content: {
                      ...d.content,
                      gift: { ...d.content.gift, subline: e.target.value },
                    },
                  }))
                }
              />
            </Field>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-[#FCECEF]/60 px-4 py-4 text-center">
          <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#4A2C2F]/50">
            Preview
          </p>
          <p className="mt-1 font-display text-[34px] font-bold text-[#2563EB]">
            {draft.gift.diamonds} 💎
          </p>
          <p className="font-display text-[16px] font-semibold text-[#A92D42]">
            {draft.content.gift.announcement}
          </p>
          <p className="mt-1 text-[14px] text-[#4A2C2F]/70">
            {draft.content.gift.subline.replace(/\{n\}/g, String(draft.gift.diamonds))}
          </p>
        </div>
      </Card>

      <Card
        title={`Stages — ${activeCount} of 8 active`}
        description="Disable a stage to hide it from visitors entirely. Stages 6 and 7 share one continuous 3D scene."
      >
        <div className="grid gap-2.5 sm:grid-cols-2">
          {STAGE_IDS.map((id) => (
            <Toggle
              key={id}
              id={`stage-${id}`}
              label={STAGE_LABELS[id]}
              checked={draft.stages[id]}
              onChange={(v) =>
                setDraft((d) => ({ ...d, stages: { ...d.stages, [id]: v } }))
              }
            />
          ))}
        </div>
      </Card>

      <Card
        title="Album & animations"
        description="Manual Next/Prev is always available in the album; autoplay adds automatic advance."
      >
        <div className="flex flex-col gap-4">
          <Toggle
            id="album-autoplay"
            label="Auto-advance photos"
            checked={draft.album.autoplay}
            onChange={(v) =>
              setDraft((d) => ({ ...d, album: { ...d.album, autoplay: v } }))
            }
          />
          <Field
            htmlFor="album-delay"
            label={`Seconds per photo — ${draft.album.autoplayDelay}s`}
          >
            <Select
              id="album-delay"
              value={String(draft.album.autoplayDelay)}
              disabled={!draft.album.autoplay}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  album: { ...d.album, autoplayDelay: Number(e.target.value) },
                }))
              }
            >
              {[2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 10, 12, 15].map((s) => (
                <option key={s} value={s}>
                  {s}s
                </option>
              ))}
            </Select>
          </Field>
          <Toggle
            id="animations"
            label="Decorative animations (hearts, sparkles, confetti)"
            checked={draft.effects.animations}
            onChange={(v) =>
              setDraft((d) => ({ ...d, effects: { ...d.effects, animations: v } }))
            }
          />
          <Toggle
            id="music-enabled"
            label="Background music enabled"
            checked={draft.music.enabled}
            onChange={(v) => setMusic({ enabled: v })}
          />
          <Field
            htmlFor="music-volume"
            label={`Music volume — ${Math.round(draft.music.volume * 100)}%`}
          >
            <input
              id="music-volume"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(draft.music.volume * 100)}
              onChange={(e) => setMusic({ volume: Number(e.target.value) / 100 })}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#FCECEF] accent-[#D94F55]"
            />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-4 z-10">
        <div className="rounded-2xl border border-black/5 bg-white/95 p-4 shadow-[0_18px_44px_-24px_rgba(74,44,47,0.5)] backdrop-blur-sm">
          <SaveBar status={status} error={error} onSave={save} label="Save settings" />
        </div>
      </div>
    </div>
  );
}
