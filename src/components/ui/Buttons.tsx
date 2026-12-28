"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

interface NextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "ghost";
}

export function NextButton({
  children,
  variant = "primary",
  className = "",
  ...rest
}: NextButtonProps) {
  const base =
    "relative inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-8 text-[16px] font-semibold tracking-wide transition-transform duration-200 active:scale-[0.97] disabled:opacity-40";
  const styles =
    variant === "primary"
      ? "bg-[var(--stage-accent)] text-white shadow-[0_10px_30px_-10px_rgba(169,45,66,0.65)] hover:brightness-105"
      : "bg-white/70 text-[var(--stage-text)] shadow-[0_6px_20px_-12px_rgba(74,44,47,0.5)] backdrop-blur-sm hover:bg-white/90";
  return (
    <button type="button" className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function SkipButton({
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-[44px] items-center text-[14px] text-[var(--stage-text)]/60 underline decoration-[var(--stage-gold)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--stage-text)] ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
