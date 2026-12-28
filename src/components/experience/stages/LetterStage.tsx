"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { FloatingHearts } from "@/components/ui/Hearts";
import { NextButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import { TypewriterText } from "@/components/ui/TypewriterText";
import type { StageProps } from "./types";

export function LetterStage({
  settings,
  onNext,
  reduced,
  effectsOn,
}: StageProps) {
  const [typedDone, setTypedDone] = useState(false);
  const body = settings.content.letter.body;

  return (
    <StageShell>
      <div className="relative flex w-full flex-1 flex-col items-center justify-center px-4 py-6">
        <motion.div
          initial={
            reduced
              ? { opacity: 0 }
              : { opacity: 0, rotateX: -78, y: -30, scale: 0.96 }
          }
          animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
          transition={{ duration: reduced ? 0.3 : 1, ease: [0.22, 0.61, 0.36, 1] }}
          style={{ transformPerspective: 1200, transformOrigin: "top center" }}
          className="w-[min(92vw,430px)]"
        >
          <article
            className="paper-card paper-texture relative rounded-2xl px-6 py-7 sm:px-8"
            style={{
              boxShadow:
                "0 1px 2px rgba(169,45,66,0.08), 0 18px 44px -16px rgba(169,45,66,0.32), 0 44px 80px -40px rgba(74,44,47,0.35)",
            }}
          >
            {/* golden corner flourishes */}
            <svg
              aria-hidden
              viewBox="0 0 60 60"
              className="pointer-events-none absolute left-3 top-3 h-9 w-9 opacity-80"
              fill="none"
              stroke="var(--stage-gold)"
              strokeWidth="2"
            >
              <path d="M2 18 C2 8 8 2 18 2" />
              <path d="M8 24 C8 14 14 8 24 8" strokeOpacity="0.55" />
            </svg>
            <svg
              aria-hidden
              viewBox="0 0 60 60"
              className="pointer-events-none absolute bottom-3 right-3 h-9 w-9 rotate-180 opacity-80"
              fill="none"
              stroke="var(--stage-gold)"
              strokeWidth="2"
            >
              <path d="M2 18 C2 8 8 2 18 2" />
              <path d="M8 24 C8 14 14 8 24 8" strokeOpacity="0.55" />
            </svg>

            <div className="mb-3 flex items-center justify-center gap-2">
              <span className="h-px w-8 bg-[var(--stage-gold)]" />
              <span className="text-[18px]">❤️</span>
              <span className="h-px w-8 bg-[var(--stage-gold)]" />
            </div>

            <div
              className="whitespace-pre-line text-center text-[clamp(15px,4.3vw,17px)] leading-[1.75] text-[var(--stage-text)]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              <TypewriterText
                text={body}
                speed={22}
                reduced={reduced}
                onDone={() => setTypedDone(true)}
                className="block"
              />
            </div>

            {!typedDone && (
              <p className="mt-4 text-center text-[12px] text-[var(--stage-text)]/45">
                tap to read it all at once
              </p>
            )}
          </article>
        </motion.div>

        {effectsOn && <FloatingHearts count={reduced ? 0 : 6} />}
      </div>

      <div className="relative z-20 flex flex-col items-center gap-2 pb-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0.2 : 0.6 }}
        >
          <NextButton onClick={onNext}>Our memories 📸</NextButton>
        </motion.div>
      </div>
    </StageShell>
  );
}
