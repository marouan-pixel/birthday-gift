"use client";

import { useEffect } from "react";

const CAPTURE: AddEventListenerOptions = { capture: true, passive: true };

/**
 * iOS Safari blocks media playback until it happens inside a user gesture.
 * We capture the first pointer/touch event so the audio manager can unlock
 * itself — and start the current track — before any React click handler
 * runs (capture phase guarantees the unlock wins the race with the
 * "Open envelope" button's own handler).
 */
export function useFirstGesture(onGesture: () => void): void {
  useEffect(() => {
    let done = false;
    const handler = () => {
      if (done) return;
      done = true;
      onGesture();
      window.removeEventListener("pointerdown", handler, CAPTURE);
      window.removeEventListener("touchend", handler, CAPTURE);
      window.removeEventListener("keydown", handler, CAPTURE);
    };
    window.addEventListener("pointerdown", handler, CAPTURE);
    window.addEventListener("touchend", handler, CAPTURE);
    window.addEventListener("keydown", handler, CAPTURE);
    return () => {
      window.removeEventListener("pointerdown", handler, CAPTURE);
      window.removeEventListener("touchend", handler, CAPTURE);
      window.removeEventListener("keydown", handler, CAPTURE);
    };
  }, [onGesture]);
}
