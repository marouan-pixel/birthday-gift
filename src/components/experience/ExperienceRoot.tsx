"use client";

import dynamic from "next/dynamic";
import type { Settings } from "@/types";

const ExperienceApp = dynamic(() => import("./ExperienceApp"), {
  ssr: false,
  loading: () => (
    <div
      className="stage-bg flex min-h-dvh w-full items-center justify-center"
      aria-label="Loading"
    >
      <span
        aria-hidden
        className="h-9 w-9 animate-spin rounded-full border-[3px] border-[var(--stage-gold)] border-t-transparent"
      />
    </div>
  ),
});

/**
 * Client entry for the visitor experience. The interactive tree is
 * loaded with ssr:false so sessionStorage-resumed stages render
 * without a hydration flash and Three.js never blocks first paint.
 */
export default function ExperienceRoot({ settings }: { settings: Settings }) {
  return <ExperienceApp settings={settings} />;
}
