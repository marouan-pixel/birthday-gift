"use client";

import type { ReactNode } from "react";
import { Loader2, Check, AlertCircle } from "lucide-react";
import type { SaveStatus } from "./useSettingsDraft";

export function Card({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-[0_10px_30px_-20px_rgba(74,44,47,0.35)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[19px] font-semibold text-[#4A2C2F]">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-[13px] leading-relaxed text-[#4A2C2F]/60">
              {description}
            </p>
          )}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-[13px] font-semibold tracking-wide text-[#4A2C2F]/80"
      >
        {label}
      </label>
      {children}
      {hint && <p className="text-[12px] text-[#4A2C2F]/50">{hint}</p>}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-black/10 bg-[#FFFCFA] px-3.5 py-2.5 text-[15px] text-[#4A2C2F] outline-none transition-colors placeholder:text-[#4A2C2F]/35 focus:border-[#D94F55]/60 focus:ring-2 focus:ring-[#D94F55]/15";

export function TextInput(
  props: React.InputHTMLAttributes<HTMLInputElement>,
) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function TextArea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return (
    <textarea
      {...props}
      className={`${inputClass} min-h-[110px] resize-y leading-relaxed ${props.className ?? ""}`}
    />
  );
}

export function Select(
  props: React.SelectHTMLAttributes<HTMLSelectElement>,
) {
  return (
    <select {...props} className={`${inputClass} appearance-none ${props.className ?? ""}`} />
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-black/8 bg-[#FFFCFA] px-4 py-3"
    >
      <span className="text-[14.5px] font-medium text-[#4A2C2F]">{label}</span>
      <span className="relative inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="block h-7 w-12 rounded-full bg-black/15 transition-colors peer-checked:bg-[#D94F55]" />
        <span className="absolute left-1 top-1 block h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function ColorField({
  label,
  value,
  onChange,
  id,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  id: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-black/8 bg-[#FFFCFA] px-3 py-2.5">
      <label htmlFor={id} className="text-[14px] font-medium text-[#4A2C2F]">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-lg border border-black/10 bg-white p-1"
        />
        <input
          type="text"
          value={value.toUpperCase()}
          onChange={(e) => {
            const v = e.target.value;
            if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v.length === 7 ? v : value);
          }}
          onBlur={(e) => {
            if (!/^#[0-9a-fA-F]{6}$/.test(e.target.value)) onChange(value);
          }}
          aria-label={`${label} hex`}
          className="w-[86px] rounded-lg border border-black/10 bg-white px-2 py-1.5 font-mono text-[13px] uppercase outline-none focus:border-[#D94F55]/60"
        />
      </div>
    </div>
  );
}

export function SaveBar({
  status,
  error,
  onSave,
  label = "Save changes",
}: {
  status: SaveStatus;
  error: string | null;
  onSave: () => void;
  label?: string;
}) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onSave}
        disabled={status === "saving"}
        className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#D94F55] px-7 text-[15px] font-semibold text-white shadow-[0_10px_26px_-14px_rgba(217,79,85,0.9)] transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
      >
        {status === "saving" && <Loader2 size={16} className="animate-spin" />}
        {label}
      </button>
      {status === "saved" && (
        <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#2E7D4F]">
          <Check size={16} /> Saved
        </span>
      )}
      {status === "error" && error && (
        <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#B3261E]">
          <AlertCircle size={16} /> {error}
        </span>
      )}
    </div>
  );
}
