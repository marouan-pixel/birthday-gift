"use client";

import { motion } from "framer-motion";
import { Gift } from "lucide-react";
import { AmbientSparkles } from "@/components/ui/Hearts";
import { NextButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import type { StageProps } from "./types";

export function SpecialMessageStage({
  settings,
  onNext,
  reduced,
  effectsOn,
}: StageProps) {
  const { messageAr, cta } = settings.content.special;

  return (
    <StageShell>
      {effectsOn && <AmbientSparkles count={10} />}

      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-5 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: reduced ? 0.3 : 1, ease: [0.22, 0.61, 0.36, 1] }}
          className="w-full max-w-[430px]"
        >
          <div className="paper-card paper-texture relative rounded-3xl px-6 py-9 sm:px-8">
            {/* golden frame line */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-3 rounded-2xl border border-[var(--stage-gold)]/45"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-[14px] rounded-xl border border-[var(--stage-gold)]/25"
            />

            <p
              dir="rtl"
              lang="ar"
              className="relative text-[clamp(19px,5.6vw,25px)] leading-[2] text-[var(--stage-text)]"
              style={{ fontFamily: "var(--font-arabic)" }}
            >
              {messageAr}
            </p>

            <div className="relative mt-6 flex items-center justify-center gap-3">
              <span className="h-px w-10 bg-[var(--stage-gold)]" />
              <span className="text-[16px]">✨</span>
              <span className="h-px w-10 bg-[var(--stage-gold)]" />
            </div>

            {/* Arabic surprise — delayed pop-in with a soft golden glow */}
            <motion.p
              dir="rtl"
              lang="ar"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: reduced ? 0.3 : 1.7, duration: reduced ? 0.3 : 0.85, ease: [0.22, 0.61, 0.36, 1] }}
              className="relative mt-5 text-center text-[clamp(17px,5vw,22px)] leading-[1.9] text-[var(--stage-seal)]"
              style={{
                fontFamily: "var(--font-arabic)",
                animation: reduced ? "none" : "text-glow 3.2s ease-in-out 2.4s infinite",
              }}
            >
              هذه مجرد بداية مفاجآتكِ! ❤️
            </motion.p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0.15 : 1.1, duration: 0.7 }}
          className="mt-8"
        >
          <NextButton
            onClick={onNext}
            className="animate-[pulse-glow_2.6s_ease-in-out_infinite] gap-3 px-9"
          >
            <Gift size={19} aria-hidden />
            {cta}
          </NextButton>
        </motion.div>
      </div>
    </StageShell>
  );
}
