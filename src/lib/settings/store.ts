import { getStorage } from "@/lib/storage";
import { defaultSettings } from "./defaults";
import {
  storedSettingsSchema,
  type StoredSettings,
} from "./schema";

/**
 * Read the persisted settings, falling back to (and persisting) defaults
 * on first run. Never relies on localStorage — this is server-side storage.
 */
export async function getSettings(): Promise<StoredSettings> {
  const storage = getStorage();
  const stored = await storage.readSettings();

  if (stored) {
    const parsed = storedSettingsSchema.safeParse(stored);
    if (parsed.success) return parsed.data;
    // Corrupt/partial data: merge over defaults so the site never breaks.
    const merged = { ...defaultSettings, ...stored } as StoredSettings;
    const reparse = storedSettingsSchema.safeParse(merged);
    if (reparse.success) return reparse.data;
  }

  const fresh = storedSettingsSchema.parse(defaultSettings);
  try {
    await storage.writeSettings(fresh);
  } catch {
    // Read-only environment (e.g. Vercel without Blob configured) — still serve defaults.
  }
  return fresh;
}

export async function putSettings(
  settings: StoredSettings,
): Promise<StoredSettings> {
  const validated = storedSettingsSchema.parse(settings);
  await getStorage().writeSettings(validated);
  return validated;
}

/**
 * Apply a partial mutation to the stored settings and persist it.
 * Photos & music library are preserved unless the caller explicitly passes them.
 */
export async function updateSettings(
  patch: (current: StoredSettings) => StoredSettings,
): Promise<StoredSettings> {
  const current = await getSettings();
  const next = patch(current);
  return putSettings(next);
}
