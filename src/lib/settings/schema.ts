import { z } from "zod";

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color like #FCECEF");

const stageIdEnum = z.enum([
  "envelope",
  "celebration",
  "letter",
  "album",
  "special",
  "gift",
  "diamonds",
  "final",
]);

const contentSchema = z.object({
  envelope: z.object({
    message: z.string().max(600),
    signature: z.string().max(120),
  }),
  celebration: z.object({
    title: z.string().max(120),
    subtitle: z.string().max(200),
  }),
  letter: z.object({
    body: z.string().max(4000),
  }),
  album: z.object({
    description: z.string().max(600),
  }),
  special: z.object({
    messageAr: z.string().max(800),
    cta: z.string().max(120),
  }),
  gift: z.object({
    announcement: z.string().max(200),
    subline: z.string().max(400),
  }),
  final: z.object({
    lead: z.string().max(300),
    message: z.string().max(800),
  }),
});

const colorsSchema = z.object({
  bgFrom: hexColor,
  bgTo: hexColor,
  envelope: hexColor,
  envelopeDark: hexColor,
  seal: hexColor,
  ribbon: hexColor,
  gift: hexColor,
  gold: hexColor,
  accent: hexColor,
  text: hexColor,
});

const audioTrackSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(200),
  url: z.string().min(1).max(2048),
});

const musicSchema = z.object({
  enabled: z.boolean(),
  volume: z.number().min(0).max(1),
  library: z.array(audioTrackSchema).max(60),
  tracks: z.partialRecord(stageIdEnum, z.string().max(64)),
  sfx: z.object({
    envelope: z.string().max(64).optional(),
    gift: z.string().max(64).optional(),
    birthday: z.string().max(64).optional(),
  }),
});

const photoSchema = z.object({
  id: z.string().min(1).max(64),
  url: z.string().min(1).max(2048),
  caption: z.string().max(300),
  name: z.string().max(300).optional(),
});

export const stageTogglesSchema = z.object({
  envelope: z.boolean(),
  celebration: z.boolean(),
  letter: z.boolean(),
  album: z.boolean(),
  special: z.boolean(),
  gift: z.boolean(),
  diamonds: z.boolean(),
  final: z.boolean(),
});

export const settingsSchema = z.object({
  content: contentSchema,
  colors: colorsSchema,
  music: musicSchema,
  album: z.object({
    autoplay: z.boolean(),
    autoplayDelay: z.number().min(2).max(15),
  }),
  gift: z.object({
    diamonds: z.number().int().min(1).max(999999),
  }),
  effects: z.object({
    animations: z.boolean(),
  }),
  stages: stageTogglesSchema,
});

/** Full record shape (settings + photos) used for storage & responses. */
export const storedSettingsSchema = settingsSchema.extend({
  photos: z.array(photoSchema).max(100),
});

export type StoredSettings = z.infer<typeof storedSettingsSchema>;
