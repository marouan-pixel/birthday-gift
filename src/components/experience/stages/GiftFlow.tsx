"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Gift } from "lucide-react";
import { useAudio } from "@/components/audio/AudioProvider";
import { AmbientSparkles, FloatingHearts } from "@/components/ui/Hearts";
import { ConfettiBurst } from "@/components/ui/ConfettiBurst";
import { NextButton, SkipButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import type { GiftPhase } from "@/components/gift/GiftScene";
import type { StageProps } from "./types";

const GiftScene = dynamic(() => import("@/components/gift/GiftScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <span
        aria-hidden
        className="h-10 w-10 animate-spin rounded-full border-[3px] border-[var(--stage-gold)] border-t-transparent"
      />
    </div>
  ),
});

function useCountUp(target: number, run: boolean, reduced: boolean): number {
  const [value, setValue] = useState(reduced ? target : 0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!run || reduced) return;
    const t0 = performance.now();
    const duration = 1500;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, run, reduced]);

  return value;
}

interface GiftFlowProps extends StageProps {
  startPhase: GiftPhase;
  onFinished: () => void;
}

/**
 * The BIG surprise: gift box (shake → gold glow → lid opens) followed by
 * the floating 3D diamond reveal. One persistent WebGL canvas is shared
 * across the "gift" and "diamonds" stages so the scene never remounts.
 */
export function GiftFlow({
  settings,
  startPhase,
  onFinished,
  reduced,
  effectsOn,
}: GiftFlowProps) {
  const [phase, setPhase] = useState<GiftPhase>(startPhase);
  const [burst, setBurst] = useState(0);
  const audio = useAudio();
  const diamonds = settings.gift.diamonds;
  const count = useCountUp(diamonds, phase === "diamond", reduced);
  const downXY = useRef({ x: 0, y: 0 });

  const opening = useCallback(() => {
    if (phase !== "box") return;
    audio.playSfx("gift");
    setPhase("opening");
  }, [audio, phase]);

  const onOpened = useCallback(() => {
    setPhase("diamond");
    setBurst((b) => b + 1);
  }, []);

  const skip = useCallback(() => {
    setPhase("diamond");
    setBurst((b) => b + 1);
  }, []);

  const { subline } = settings.content.gift;
  const sub = subline.replace(/\{n\}/g, String(diamonds));

  return (
    <StageShell>
      {effectsOn && <AmbientSparkles count={phase === "diamond" ? 16 : 8} />}

      {/* 3D scene fills the stage */}
      <div
        className="absolute inset-0 z-0"
        onPointerDown={(e) => {
          downXY.current.x = e.clientX;
          downXY.current.y = e.clientY;
        }}
        onClick={(e) => {
          if (phase !== "box") return;
          // A drag-to-orbit also ends in a click — only a tap opens the box.
          if (Math.hypot(e.clientX - downXY.current.x, e.clientY - downXY.current.y) > 8)
            return;
          opening();
        }}
        aria-hidden={phase !== "box"}
      >
        <GiftScene
          phase={phase}
          colors={{
            gift: settings.colors.gift,
            ribbon: settings.colors.ribbon,
            gold: settings.colors.gold,
          }}
          reduced={reduced}
          onOpened={onOpened}
        />
      </div>

      {/* ---------- Phase: closed gift box ---------- */}
      {phase === "box" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between px-4 safe-t safe-b">
          <motion.p
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="mt-6 max-w-[300px] text-center font-display text-[clamp(20px,5.6vw,28px)] font-semibold text-[var(--stage-seal)]"
          >
            This is for you… 🎁
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.7 }}
            className="pointer-events-auto flex flex-col items-center gap-2"
          >
            <NextButton
              onClick={opening}
              className="animate-[pulse-glow_2.6s_ease-in-out_infinite] gap-2"
            >
              <Gift size={19} aria-hidden />
              Open your gift
            </NextButton>
            <p className="text-[13px] text-[var(--stage-text)]/55">
              (or tap the box)
            </p>
          </motion.div>
        </div>
      )}

      {/* ---------- Phase: opening ---------- */}
      {phase === "opening" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 pb-4 safe-b">
          <div className="pointer-events-auto">
            <SkipButton onClick={skip}>Skip animation</SkipButton>
          </div>
        </div>
      )}

      {/* ---------- Phase: diamond reveal ---------- */}
      {phase === "diamond" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between px-4 safe-t safe-b">
          <div className="mt-[12vh] flex flex-col items-center text-center">
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="font-display text-[clamp(15px,4.2vw,18px)] tracking-[0.3em] text-[var(--stage-text)]/70 uppercase"
            >
              You got
            </motion.p>

            <motion.h2
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 0.61, 0.36, 1] }}
              className="gold-text mt-1 font-display text-[clamp(44px,14vw,76px)] font-bold leading-none"
              style={{
                filter: "drop-shadow(0 8px 22px rgba(217,184,117,0.45))",
              }}
            >
              {count} 💎
            </motion.h2>
          </div>

          {/* Final romantic message — fades in only after the box opening and
              the entire reveal animation have finished (last entrance ends at
              ~1.85s; count-up ends at 1.5s). Only in the full gift experience. */}
          {startPhase === "box" && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: reduced ? 0.5 : 2.2,
                duration: reduced ? 0.4 : 1.1,
                ease: [0.22, 0.61, 0.36, 1],
              }}
              className="pointer-events-none mx-auto w-full max-w-[430px] px-2 text-center"
            >
              <p className="font-script text-[clamp(16px,4.2vw,19px)] leading-relaxed text-[var(--stage-text)]">
                {"Thank you, my love, for everything. ❤️"}
              </p>
              <p className="mt-2.5 font-script text-[clamp(15px,4vw,17.5px)] leading-relaxed text-[var(--stage-text)]/90">
                {"I will keep loving you for all my life, and I promise you that I'm getting closer to ending this distance between us."}
              </p>
              <p className="mt-2.5 font-script text-[clamp(15px,4vw,17.5px)] leading-relaxed text-[var(--stage-text)]/90">
                {"I promise, my love, that the day when we finally won't have to be apart anymore is getting closer."}
              </p>
              <p className="mt-2.5 font-script text-[clamp(16px,4.2vw,19px)] leading-relaxed text-[var(--stage-text)]">
                {"Forever yours. ❤️"}
              </p>
            </motion.div>
          )}

          <div className="pointer-events-auto mb-4 flex w-full max-w-[420px] flex-col items-center gap-4">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.95, duration: 0.7 }}
              className="rounded-2xl bg-white/75 px-5 py-3 text-center text-[clamp(15px,4.3vw,17px)] leading-snug text-[var(--stage-text)] shadow-[0_14px_36px_-18px_rgba(169,45,66,0.45)] backdrop-blur-sm"
            >
              {sub}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.35 }}
            >
              <NextButton onClick={onFinished}>One last thing ✉️</NextButton>
            </motion.div>
          </div>
        </div>
      )}

      {effectsOn && (
        <>
          <FloatingHearts count={phase === "diamond" ? 8 : 0} />
          <ConfettiBurst fire={burst} intensity={1.1} />
        </>
      )}
    </StageShell>
  );
}
