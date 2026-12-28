"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Character-by-character reveal with a soft caret. Tap/click to finish
 * immediately — respects reduced-motion by showing everything at once.
 */
export function TypewriterText({
  text,
  speed = 28,
  className = "",
  onDone,
  reduced = false,
}: {
  text: string;
  speed?: number;
  className?: string;
  onDone?: () => void;
  reduced?: boolean;
}) {
  const [count, setCount] = useState(reduced ? text.length : 0);
  const doneRef = useRef(reduced);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const finish = useRef<() => void>(() => undefined);

  useEffect(() => {
    finish.current = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      setCount(text.length);
      onDone?.();
    };
  });

  useEffect(() => {
    if (reduced) {
      onDone?.();
      return;
    }
    doneRef.current = false;
    timerRef.current = setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          if (timerRef.current) clearInterval(timerRef.current);
          if (!doneRef.current) {
            doneRef.current = true;
            onDone?.();
          }
          return c;
        }
        return c + 1;
      });
    }, speed);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, speed, reduced]);

  const done = count >= text.length;

  return (
    <div
      className={className}
      onClick={() => finish.current()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") finish.current();
      }}
      role={done ? undefined : "button"}
      tabIndex={done ? -1 : 0}
      aria-label={done ? undefined : "Tap to reveal the full message"}
    >
      {text.slice(0, count)}
      {!done && (
        <span
          aria-hidden
          className="ml-0.5 inline-block w-[2px] animate-pulse bg-[var(--stage-accent)] align-[-3px]"
          style={{ height: "1em" }}
        />
      )}
    </div>
  );
}
