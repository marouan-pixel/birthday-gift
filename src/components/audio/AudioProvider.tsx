"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useFirstGesture } from "@/hooks/useFirstGesture";
import { BUNDLED_MUSIC_URL } from "@/lib/audio/bundledTrack";
import type { Settings, StageId } from "@/types";

export type SfxKind = "envelope" | "gift" | "birthday";

interface AudioApi {
  /** True once the browser has allowed playback (first user gesture). */
  unlocked: boolean;
  playing: boolean;
  muted: boolean;
  /** Swap the active stage track (crossfades; ignores duplicates). */
  setStage: (stage: StageId) => void;
  playSfx: (kind: SfxKind) => void;
  toggle: () => void;
  setMuted: (muted: boolean) => void;
}

const AudioContext = createContext<AudioApi | null>(null);

export function useAudio(): AudioApi {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error("useAudio must be used inside <AudioProvider>");
  return ctx;
}

const FADE_MS = 700;

function resolveTrack(settings: Settings, stage: StageId): string | null {
  if (!settings.music.enabled) return null;
  const { library, tracks } = settings.music;
  const requested = tracks[stage];
  // "" = the admin explicitly set this stage to "None — silence".
  if (requested === "") return null;
  // Explicit stage track, otherwise the default background loop (first
  // library track) so an uploaded song plays across the whole experience.
  const track =
    (requested ? library.find((t) => t.id === requested) : undefined) ??
    library[0];
  // Nothing configured in the library → play the track bundled with the
  // site (static asset, no upload/database/API involved).
  return track?.url ?? BUNDLED_MUSIC_URL;
}

/**
 * Single-source audio manager:
 * - exactly one background track at a time (two elements for crossfade)
 * - one-shot SFX pool that never overlaps itself
 * - iOS unlock on first gesture, volume/mute from admin settings
 */
export function AudioProvider({
  settings,
  children,
}: {
  settings: Settings;
  children: ReactNode;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMutedState] = useState(false);

  const aRef = useRef<HTMLAudioElement | null>(null);
  const bRef = useRef<HTMLAudioElement | null>(null);
  const activeRef = useRef<"a" | "b">("a");
  const stageRef = useRef<StageId | null>(null);
  const targetRef = useRef<string | null>(null);
  const fadeRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsRef = useRef(settings);
  /** Synchronous unlock flag — React state can't be read inside the gesture. */
  const unlockedRef = useRef(false);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Stable music elements (hidden) + a small SFX element.
  const ensureEl = useCallback((which: "a" | "b"): HTMLAudioElement => {
    const ref = which === "a" ? aRef : bRef;
    if (!ref.current) {
      const el = new Audio();
      el.preload = "none";
      el.loop = true;
      ref.current = el;
    }
    return ref.current;
  }, []);

  const fadeTo = useCallback((el: HTMLAudioElement, volume: number, ms: number) => {
    if (fadeRef.current) clearTimeout(fadeRef.current);
    const start = el.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      el.volume = Math.max(0, Math.min(1, start + (volume - start) * p));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, []);

  const startTrack = useCallback(
    (url: string) => {
      const nextWhich = activeRef.current === "a" ? "b" : "a";
      const next = ensureEl(nextWhich);
      const prev = ensureEl(activeRef.current);
      const vol = settingsRef.current.music.volume;

      next.pause();
      next.src = url;
      next.volume = muted ? 0 : 0;
      next.loop = true;
      activeRef.current = nextWhich;
      targetRef.current = url;

      const playPromise = next.play();
      if (playPromise) {
        playPromise
          .then(() => {
            if (targetRef.current !== url) return;
            fadeTo(next, muted ? 0 : vol, FADE_MS);
            fadeTo(prev, 0, FADE_MS);
            setTimeout(() => {
              if (activeRef.current !== (nextWhich === "a" ? "b" : "a")) {
                prev.pause();
                prev.currentTime = 0;
              }
            }, FADE_MS + 60);
            setPlaying(true);
          })
          .catch(() => {
            // Autoplay blocked — will retry after next gesture.
            setPlaying(false);
          });
      }
    },
    [ensureEl, fadeTo, muted],
  );

  const applyStage = useCallback(
    (stage: StageId) => {
      stageRef.current = stage;
      if (!unlockedRef.current) return;
      const url = resolveTrack(settingsRef.current, stage);
      targetRef.current = url;
      if (!url) {
        // No track for this stage → fade current out.
        const cur = ensureEl(activeRef.current);
        fadeTo(cur, 0, FADE_MS);
        setTimeout(() => {
          if (!targetRef.current) {
            cur.pause();
            setPlaying(false);
          }
        }, FADE_MS + 60);
        return;
      }
      const cur = ensureEl(activeRef.current);
      if (cur.src === url || cur.src.endsWith(url)) {
        // Same track keeps playing; restore volume if it was faded.
        if (cur.paused) {
          cur.play().catch(() => undefined);
        }
        fadeTo(cur, muted ? 0 : settingsRef.current.music.volume, FADE_MS);
        setPlaying(true);
        return;
      }
      startTrack(url);
    },
    [ensureEl, fadeTo, startTrack, muted],
  );

  const setStage = useCallback(
    (stage: StageId) => {
      if (stageRef.current === stage) return;
      applyStage(stage);
    },
    [applyStage],
  );

  const unlock = useCallback(() => {
    if (unlockedRef.current) return;
    unlockedRef.current = true;
    setUnlocked(true);
    // Start the current stage's track synchronously inside the gesture —
    // required for iOS Safari and so the "Open envelope" tap itself starts
    // the music without needing a second interaction.
    if (stageRef.current) applyStage(stageRef.current);
  }, [applyStage]);

  useFirstGesture(unlock);

  const playSfx = useCallback(
    (kind: SfxKind) => {
      if (!unlockedRef.current || muted) return;
      const id = settingsRef.current.music.sfx[kind];
      if (!id) return;
      const track = settingsRef.current.music.library.find((t) => t.id === id);
      if (!track) return;
      const el = new Audio(track.url);
      el.volume = settingsRef.current.music.volume;
      el.play().catch(() => undefined);
    },
    [muted],
  );

  const toggle = useCallback(() => {
    let url = targetRef.current;
    if (!url) {
      // Nothing resolved yet (e.g. music added after load) — bootstrap
      // from the current stage so the pill always works.
      url = stageRef.current
        ? resolveTrack(settingsRef.current, stageRef.current)
        : null;
      if (!url) return;
      startTrack(url);
      return;
    }
    const cur = ensureEl(activeRef.current);
    if (cur.paused || cur.volume === 0) {
      cur.play()
        .then(() => {
          fadeTo(cur, muted ? 0 : settingsRef.current.music.volume, 300);
          setPlaying(true);
        })
        .catch(() => undefined);
    } else {
      fadeTo(cur, 0, 300);
      setTimeout(() => cur.pause(), 320);
      setPlaying(false);
    }
  }, [ensureEl, fadeTo, muted, startTrack]);

  const setMuted = useCallback(
    (next: boolean) => {
      setMutedState(next);
      const cur = ensureEl(activeRef.current);
      fadeTo(cur, next ? 0 : settingsRef.current.music.volume, 250);
      if (!next && cur.paused && targetRef.current) {
        cur.play().then(() => setPlaying(true)).catch(() => undefined);
      }
    },
    [ensureEl, fadeTo],
  );

  // Volume changes from admin settings apply live.
  useEffect(() => {
    if (muted) return;
    const cur = aRef.current ?? bRef.current;
    if (cur && !cur.paused && targetRef.current) {
      cur.volume = settings.music.volume;
    }
  }, [settings.music.volume, muted]);

  // Stop everything on unmount (avoids leaking audio across navigations).
  useEffect(() => {
    return () => {
      [aRef.current, bRef.current].forEach((el) => {
        if (el) {
          el.pause();
          el.src = "";
        }
      });
      if (fadeRef.current) clearTimeout(fadeRef.current);
    };
  }, []);

  const api = useMemo<AudioApi>(
    () => ({ unlocked, playing, muted, setStage, playSfx, toggle, setMuted }),
    [unlocked, playing, muted, setStage, playSfx, toggle, setMuted],
  );

  return <AudioContext.Provider value={api}>{children}</AudioContext.Provider>;
}
