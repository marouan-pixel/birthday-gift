import { blobAdapter } from "./blob";
import { localAdapter, type StorageAdapter } from "./local";

export type { StorageAdapter };

/**
 * Storage backend selection:
 * - Vercel Blob when BLOB_READ_WRITE_TOKEN is configured (production / serverless)
 * - Local filesystem otherwise (development & self-hosted servers)
 */
export function getStorage(): StorageAdapter {
  if (process.env.BLOB_READ_WRITE_TOKEN) return blobAdapter;
  return localAdapter;
}

export function getStorageMode(): "local" | "blob" {
  return getStorage().mode;
}
