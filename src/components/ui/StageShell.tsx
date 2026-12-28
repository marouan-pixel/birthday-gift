"use client";

import type { CSSProperties, ReactNode } from "react";

/**
 * Full-viewport stage frame: brand gradient, safe-area aware centering,
 * and no horizontal overflow. Every stage renders inside this.
 */
export function StageShell({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`stage-bg relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden px-4 safe-t safe-b ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}
