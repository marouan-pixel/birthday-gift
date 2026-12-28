import { del, head, put } from "@vercel/blob";
import type { StoredSettings } from "@/lib/settings/schema";
import type { StorageAdapter } from "./local";

const SETTINGS_KEY = "settings.json";
const MEDIA_DIR = "media";

function token(): string {
  const t = process.env.BLOB_READ_WRITE_TOKEN;
  if (!t) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN is not set. Enable Vercel Blob (npx vercel blob enable) for production storage.",
    );
  }
  return t;
}

export const blobAdapter: StorageAdapter = {
  mode: "blob",

  async readSettings() {
    try {
      const info = await head(SETTINGS_KEY, { token: token() });
      const res = await fetch(info.url, { cache: "no-store" });
      if (!res.ok) return null;
      return (await res.json()) as StoredSettings;
    } catch {
      return null;
    }
  },

  async writeSettings(settings) {
    await put(SETTINGS_KEY, JSON.stringify(settings, null, 2), {
      token: token(),
      access: "public",
      allowOverwrite: true,
      contentType: "application/json",
    });
  },

  async putFile(filename, data, contentType) {
    const { url } = await put(`${MEDIA_DIR}/${filename}`, data, {
      token: token(),
      access: "public",
      allowOverwrite: false,
      contentType,
    });
    return { url };
  },

  async deleteFile(url) {
    try {
      await del(url, { token: token() });
    } catch {
      // File may already be gone.
    }
  },
};
