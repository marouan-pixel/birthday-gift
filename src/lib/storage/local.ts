import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import type { StoredSettings } from "@/lib/settings/schema";

export interface PutFileResult {
  url: string;
}

export interface StorageAdapter {
  readonly mode: "local" | "blob";
  readSettings(): Promise<StoredSettings | null>;
  writeSettings(settings: StoredSettings): Promise<void>;
  /** Persist a binary file; returns its public URL. */
  putFile(filename: string, data: Buffer, contentType: string): Promise<PutFileResult>;
  /** Delete a file previously returned by putFile (url). Missing files are OK. */
  deleteFile(url: string): Promise<void>;
}

const UPLOADS_DIR = "uploads";

function localDataPath(): string {
  return path.join(process.cwd(), "data");
}

function localUploadsPath(): string {
  return path.join(localDataPath(), UPLOADS_DIR);
}

export const localAdapter: StorageAdapter = {
  mode: "local",

  async readSettings() {
    try {
      const raw = await readFile(path.join(localDataPath(), "settings.json"), "utf8");
      return JSON.parse(raw) as StoredSettings;
    } catch {
      return null;
    }
  },

  async writeSettings(settings) {
    const dir = localDataPath();
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, "settings.json");
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(settings, null, 2), "utf8");
    await rename(tmp, file);
  },

  async putFile(filename, data) {
    const dir = localUploadsPath();
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, filename), data);
    return { url: `/${UPLOADS_DIR}/${filename}` };
  },

  async deleteFile(url) {
    if (!url.startsWith(`/${UPLOADS_DIR}/`)) return;
    const name = path.basename(url);
    if (!name || name.includes("..")) return;
    try {
      const { rm } = await import("fs/promises");
      await rm(path.join(localUploadsPath(), name), { force: true });
    } catch {
      // ignore — file may already be gone
    }
  },
};
