"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { AmbientSparkles, FloatingHearts } from "@/components/ui/Hearts";
import { ConfettiBurst } from "@/components/ui/ConfettiBurst";
import { NextButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import { TypewriterText } from "@/components/ui/TypewriterText";
import type { StageProps } from "./types";

const SURPRISE =
  "Thank you, my love, for everything. I will still love you forever. ❤️";

export function FinalStage({
  settings,
  onPrev,
  onReplay,
  reduced,
  effectsOn,
}: StageProps & { onReplay: () => void }) {
  const [showMessage, setShowMessage] = useState(false);
  const [showSurprise, setShowSurprise] = useState(false);
  const [typedDone, setTypedDone] = useState(false);
  // Starts at 1 so the greeting gets a celebration burst on stage entry;
  // "Tell me" increments it for a second burst on the card reveal.
  const [fire, setFire] = useState(1);
  const { lead, message } = settings.content.final;

  const reveal = () => {
    setShowMessage(true);
    setShowSurprise(false);
    setTypedDone(false);
    setFire((f) => f + 1);
  };

  // Let the card message land first, then start typing the closing line.
  useEffect(() => {
    if (!showMessage) return;
    const t = setTimeout(() => setShowSurprise(true), reduced ? 150 : 1200);
    return () => clearTimeout(t);
  }, [showMessage, reduced]);

  return (
    <StageShell>
      {effectsOn && <AmbientSparkles count={14} />}

      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-5 text-center">
        {!showMessage ? (
          <div className="flex flex-col items-center gap-7">
            {/* big greeting — staggered typography, glowing gold name */}
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.72, y: 26 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: reduced ? 0.3 : 0.95, ease: [0.22, 0.61, 0.36, 1] }}
              className="relative"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[260px] w-[min(94vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(217,184,117,0.30), rgba(217,184,117,0))",
                }}
              />
              <p
                className="text-center font-display font-semibold leading-tight text-[var(--stage-seal)]"
                style={{ fontSize: "clamp(22px,6vw,34px)" }}
              >
                {reduced ? (
                  "Happy Birthday Again,"
                ) : (
                  <>
                    <span className="sr-only">Happy Birthday Again,</span>
                    <span aria-hidden>
                      {"Happy Birthday Again,".split("").map((ch, i) => (
                        <motion.span
                          key={i}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.3 + i * 0.035, duration: 0.45, ease: [0.22, 0.61, 0.36, 1] }}
                          style={{ display: "inline-block", whiteSpace: "pre" }}
                        >
                          {ch === " " ? "\u00A0" : ch}
                        </motion.span>
                      ))}
                    </span>
                  </>
                )}
              </p>
              <p className="mt-1 flex flex-wrap items-baseline justify-center gap-x-3">
                <motion.span
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduced ? 0.15 : 0.75, duration: reduced ? 0.3 : 0.7 }}
                  className="font-display italic text-[clamp(17px,4.8vw,25px)] text-[var(--stage-text)]"
                >
                  My Wife
                </motion.span>
                <motion.span
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5, filter: "blur(10px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  transition={{ delay: reduced ? 0.2 : 1, duration: reduced ? 0.3 : 0.85, ease: [0.22, 0.61, 0.36, 1] }}
                  className="inline-block"
                >
                  <span
                    className="gold-text font-script font-bold leading-none"
                    style={{
                      fontSize: "clamp(54px,15vw,98px)",
                      display: "inline-block",
                      animation: reduced
                        ? "none"
                        : "gold-shimmer 4.5s ease-in-out infinite, gold-flare 3.4s ease-in-out 1.9s infinite",
                    }}
                  >
                    Celia
                  </span>
                </motion.span>
                <motion.span
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduced ? 0.25 : 1.6, duration: 0.5 }}
                  className="font-display font-semibold text-[clamp(22px,6vw,34px)] text-[var(--stage-seal)]"
                >
                  !{" "}
                  <span
                    style={reduced ? undefined : { animation: "heart-beat 1.6s ease-in-out infinite" }}
                  >
                    ❤️
                  </span>
                </motion.span>
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduced ? 0.1 : 0.55, duration: reduced ? 0.3 : 0.7 }}
              className="flex flex-col items-center gap-7"
            >
              <p className="max-w-[340px] font-display text-[clamp(20px,5.6vw,27px)] leading-snug text-[var(--stage-seal)]">
                {lead}
              </p>
              <NextButton onClick={reveal} className="animate-[pulse-glow_2.6s_ease-in-out_infinite]">
                Tell me ❤️
              </NextButton>
              <button
                type="button"
                onClick={onPrev}
                className="min-h-[44px] text-[14px] text-[var(--stage-text)]/55 underline decoration-[var(--stage-gold)] underline-offset-4"
              >
                back
              </button>
            </motion.div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: reduced ? 0.3 : 0.85, ease: [0.22, 0.61, 0.36, 1] }}
            className="flex w-full max-w-[430px] flex-col items-center gap-6"
          >
            <div className="paper-card paper-texture relative w-full rounded-3xl px-6 py-9">
              <span
                aria-hidden
                className="pointer-events-none absolute inset-3 rounded-2xl border border-[var(--stage-gold)]/45"
              />
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduced ? 0.1 : 0.45, duration: 0.7 }}
                className="whitespace-pre-line text-center text-[clamp(19px,5.4vw,25px)] leading-relaxed text-[var(--stage-seal)]"
                style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
              >
                {message}
              </motion.p>

              {showSurprise && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  className="mt-5 text-center text-[clamp(16px,4.6vw,21px)] leading-relaxed text-[var(--stage-seal)]"
                  style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontWeight: 600 }}
                >
                  <TypewriterText
                    text={SURPRISE}
                    speed={30}
                    reduced={reduced}
                    onDone={() => setTypedDone(true)}
                  />
                </motion.div>
              )}

              <motion.div
                initial={{ opacity: 0 }}
                animate={typedDone ? { opacity: 1 } : { opacity: 0 }}
                transition={{ duration: reduced ? 0.3 : 0.55 }}
                className="mt-6 flex items-center justify-center gap-3"
              >
                <span className="h-px w-10 bg-[var(--stage-gold)]" />
                <span
                  className="text-[20px]"
                  style={reduced ? undefined : { animation: "heart-beat 1.8s ease-in-out infinite" }}
                >
                  ❤️
                </span>
                <span className="h-px w-10 bg-[var(--stage-gold)]" />
              </motion.div>
            </div>

            {typedDone && (
              <motion.button
                type="button"
                onClick={onReplay}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0.3 : 0.5, delay: reduced ? 0 : 0.25 }}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--stage-gold)]/60 bg-white/70 px-7 text-[15px] font-medium text-[var(--stage-text)] shadow-[0_10px_28px_-16px_rgba(74,44,47,0.5)] backdrop-blur-sm transition-transform active:scale-95"
              >
                <RotateCcw size={17} aria-hidden />
                Replay the surprise
              </motion.button>
            )}
          </motion.div>
        )}
      </div>

      {effectsOn && (
        <>
          <FloatingHearts count={showMessage && !reduced ? 12 : 4} />
          <ConfettiBurst fire={fire} intensity={1.2} />
        </>
      )}
    </StageShell>
  );
}
