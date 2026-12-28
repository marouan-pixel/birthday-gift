"use client";

import { Music, Pause } from "lucide-react";
import { useAudio } from "@/components/audio/AudioProvider";

/**
 * Minimal floating music control — only meaningful after the visitor's
 * first interaction (iOS autoplay policy) and when music is configured.
 */
export function MusicPill() {
  const { unlocked, playing, muted, toggle, setMuted } = useAudio();

  if (!unlocked) return null;

  return (
    <div className="pointer-events-auto fixed right-3 z-50 mb-safe" style={{ bottom: 0 }}>
      <div className="flex items-center gap-1 rounded-full border border-white/60 bg-white/70 p-1 shadow-[0_8px_24px_-12px_rgba(74,44,47,0.4)] backdrop-blur-md">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause music" : "Play music"}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--stage-accent)] transition-colors hover:bg-white/80"
        >
          {playing && !muted ? (
            <Pause size={20} fill="currentColor" />
          ) : (
            <Music size={20} />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMuted(!muted)}
          aria-label={muted ? "Unmute" : "Mute"}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--stage-text)]/70 transition-colors hover:bg-white/80"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M11 5 6 9H3v6h3l5 4V5z" />
            {muted ? (
              <>
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </>
            ) : (
              <>
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                <path d="M18.5 5.5a9 9 0 0 1 0 13" />
              </>
            )}
          </svg>
        </button>
      </div>
    </div>
  );
}
