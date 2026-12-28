export const STAGE_IDS = [
  "envelope",
  "celebration",
  "letter",
  "album",
  "special",
  "gift",
  "diamonds",
  "final",
] as const;

export type StageId = (typeof STAGE_IDS)[number];

export type StorageMode = "local" | "blob";

export interface PhotoRecord {
  id: string;
  url: string;
  caption: string;
  /** Original file name (informational) */
  name?: string;
}

export interface AudioTrack {
  id: string;
  name: string;
  url: string;
}

export interface StageToggles {
  envelope: boolean;
  celebration: boolean;
  letter: boolean;
  album: boolean;
  special: boolean;
  gift: boolean;
  diamonds: boolean;
  final: boolean;
}

export interface SettingsContent {
  envelope: {
    /** Message revealed on the letter that slides out of the envelope */
    message: string;
    signature: string;
  };
  celebration: {
    title: string;
    subtitle: string;
  };
  letter: {
    /** Full personal letter — plain text, newlines become paragraph breaks */
    body: string;
  };
  album: {
    description: string;
  };
  special: {
    messageAr: string;
    cta: string;
  };
  gift: {
    announcement: string;
    subline: string;
  };
  final: {
    lead: string;
    message: string;
  };
}

export interface SettingsColors {
  bgFrom: string;
  bgTo: string;
  envelope: string;
  envelopeDark: string;
  seal: string;
  ribbon: string;
  gift: string;
  gold: string;
  accent: string;
  text: string;
}

export interface SettingsMusic {
  enabled: boolean;
  /** Master volume 0–1 */
  volume: number;
  library: AudioTrack[];
  /** Background track per stage (stage id → track id) */
  tracks: Partial<Record<StageId, string>>;
  /** One-shot sound effects (track id) */
  sfx: {
    envelope?: string;
    gift?: string;
    birthday?: string;
  };
}

export interface SettingsAlbum {
  /** Manual next/prev is always available; this enables auto-advance */
  autoplay: boolean;
  autoplayDelay: number;
}

export interface SettingsGift {
  diamonds: number;
}

export interface SettingsEffects {
  /** Master switch for decorative animations (particles, confetti…) */
  animations: boolean;
}

export interface Settings {
  content: SettingsContent;
  colors: SettingsColors;
  music: SettingsMusic;
  album: SettingsAlbum;
  gift: SettingsGift;
  effects: SettingsEffects;
  stages: StageToggles;
  photos: PhotoRecord[];
}

/** What admin clients send when saving general settings (photos & library are managed by their own endpoints). */
export type SettingsDraft = Omit<Settings, "photos"> & {
  photos?: PhotoRecord[];
};

export interface AdminMeta {
  storage: StorageMode;
}
