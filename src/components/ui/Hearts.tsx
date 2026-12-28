"use client";

import { useMemo } from "react";

interface HeartSpec {
  left: number;
  size: number;
  delay: number;
  duration: number;
  hue: string;
  opacity: number;
}

/**
 * CSS-only rising hearts — cheap on GPUs (transform/opacity only).
 */
export function FloatingHearts({
  count = 8,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  const hearts = useMemo<HeartSpec[]>(() => {
    const palette = ["#E78A96", "#D94F55", "#F4A58C", "#A92D42", "#F2B8C6"];
    return Array.from({ length: count }, (_, i) => ({
      left: 4 + ((i * 37) % 92),
      size: 14 + ((i * 13) % 18),
      delay: (i * 1.4) % 7,
      duration: 7 + ((i * 3) % 6),
      hue: palette[i % palette.length],
      opacity: 0.35 + ((i * 17) % 40) / 100,
    }));
  }, [count]);

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {hearts.map((h, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          fill={h.hue}
          className="absolute bottom-[-30px]"
          style={{
            left: `${h.left}%`,
            width: h.size,
            height: h.size,
            opacity: h.opacity,
            animation: `rise-up ${h.duration}s linear ${h.delay}s infinite`,
            willChange: "transform",
          }}
        >
          <path d="M12 21s-7.5-4.9-10-9.4C.4 8.3 2.3 4.5 6 4.5c2.2 0 3.6 1.2 4.4 2.4.3.4.9.4 1.2 0C12.4 5.7 13.8 4.5 16 4.5c3.7 0 5.6 3.8 4 7.1C19.5 16.1 12 21 12 21z" />
        </svg>
      ))}
    </div>
  );
}

interface DotSpec {
  left: number;
  top: number;
  size: number;
  delay: number;
}

/** Ambient twinkling particles for soft backgrounds. */
export function AmbientSparkles({ count = 14 }: { count?: number }) {
  const dots = useMemo<DotSpec[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: (i * 61 + 7) % 97,
        top: (i * 43 + 11) % 92,
        size: 3 + ((i * 5) % 5),
        delay: (i * 0.9) % 5,
      })),
    [count],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {dots.map((d, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${d.left}%`,
            top: `${d.top}%`,
            width: d.size,
            height: d.size,
            background: "var(--stage-gold)",
            animation: `sparkle ${3 + (i % 3)}s ease-in-out ${d.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
