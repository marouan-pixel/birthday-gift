"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Settings } from "@/types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Client-side draft of the settings with a typed PUT save flow. */
export function useSettingsDraft(initial: Settings) {
  const [draft, setDraft] = useState<Settings>(initial);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flashSaved = useCallback(() => {
    setStatus("saved");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setStatus("idle"), 2200);
  }, []);

  const replace = useCallback((settings: Settings) => {
    setDraft(settings);
    setError(null);
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    setStatus("saving");
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setError(
          data.error ??
            (data.issues?.[0]?.message as string | undefined) ??
            "Could not save settings",
        );
        return false;
      }
      setDraft(data.settings as Settings);
      flashSaved();
      return true;
    } catch {
      setStatus("error");
      setError("Network error — settings were not saved.");
      return false;
    }
  }, [draft, flashSaved]);

  return { draft, setDraft, replace, save, status, error };
}

/** Convenience for nested `content` updates. */
export function setContentField<K extends keyof Settings["content"]>(
  setDraft: React.Dispatch<React.SetStateAction<Settings>>,
  section: K,
  key: keyof Settings["content"][K],
  value: string,
) {
  setDraft((d) => ({
    ...d,
    content: {
      ...d.content,
      [section]: {
        ...d.content[section],
        [key]: value,
      },
    },
  }));
}
