"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useAudio } from "@/components/audio/AudioProvider";
import { AmbientSparkles, FloatingHearts } from "@/components/ui/Hearts";
import { ConfettiBurst } from "@/components/ui/ConfettiBurst";
import { NextButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import type { StageProps } from "./types";

interface Balloon {
  id: number;
  left: number;
  delay: number;
  duration: number;
  scale: number;
  color: string;
  shade: string;
}

function Balloon({ b }: { b: Balloon }) {
  return (
    <div
      className="absolute bottom-[-14%]"
      style={{
        left: `${b.left}%`,
        width: `calc(46px * ${b.scale})`,
        animation: `rise-up ${b.duration}s linear ${b.delay}s infinite`,
        willChange: "transform",
      }}
      aria-hidden
    >
      <svg viewBox="0 0 60 92" className="w-full drop-shadow-[0_8px_14px_rgba(169,45,66,0.25)]">
        <ellipse cx="30" cy="30" rx="26" ry="30" fill={b.color} />
        <ellipse cx="21" cy="20" rx="8" ry="11" fill="#FFFFFF" fillOpacity="0.4" />
        <path d="M30 60 L26 67 L34 67 Z" fill={b.shade} />
        <path d="M30 67 C24 76 36 82 30 92" fill="none" stroke={b.shade} strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="30" cy="52" rx="16" ry="7" fill={b.shade} fillOpacity="0.35" />
      </svg>
    </div>
  );
}

/** Layered text-shadow gives the title a soft 3D extrusion without WebGL. */
function Title3D({ text }: { text: string }) {
  return (
    <h1
      className="text-center font-display font-bold leading-[1.06] tracking-tight"
      style={{
        fontSize: "clamp(40px, 13vw, 84px)",
        color: "var(--stage-seal)",
        textShadow:
          "0 1px 0 #C77E8F, 0 2px 0 #BC7183, 0 3px 0 #B16578, 0 4px 0 #A65A6D, 0 6px 1px rgba(120,40,55,0.35), 0 10px 24px rgba(169,45,66,0.35), 0 18px 40px rgba(169,45,66,0.2)",
      }}
    >
      <span className="gold-text">{text}</span>
      <span
        className="ml-2 inline-block align-middle"
        style={{ animation: "heart-beat 1.6s ease-in-out infinite" }}
      >
        ❤️
      </span>
    </h1>
  );
}

export function CelebrationStage({
  settings,
  onNext,
  reduced,
  effectsOn,
}: StageProps) {
  const audio = useAudio();
  const [fire, setFire] = useState(0);
  const playedRef = useRef(false);

  useEffect(() => {
    if (playedRef.current) return;
    playedRef.current = true;
    setFire((f) => f + 1);
    audio.playSfx("birthday");
  }, [audio]);

  const balloons = useMemo<Balloon[]>(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        left: 6 + ((i * 17) % 84),
        delay: (i * 1.3) % 6,
        duration: 9 + ((i * 2) % 5),
        scale: 0.8 + ((i * 13) % 5) / 10,
        color: ["#E78A96", "#F4A58C", "#D9B875", "#D94F55", "#F2B8C6", "#E8A0AE"][i % 6],
        shade: ["#C7707E", "#DE8B72", "#C2A05F", "#B23A41", "#DB96A8", "#CF8391"][i % 6],
      })),
    [],
  );

  const { title, subtitle } = settings.content.celebration;

  return (
    <StageShell>
      <AmbientSparkles count={effectsOn ? 16 : 6} />

      {effectsOn && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {balloons.map((b) => (
            <Balloon key={b.id} b={b} />
          ))}
        </div>
      )}

      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4 text-center">
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: reduced ? 0.3 : 0.9, ease: [0.22, 0.61, 0.36, 1] }}
        >
          <Title3D text={title} />
        </motion.div>

        {/* personal greeting — subtle blur-fade entrance */}
        <motion.p
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ delay: reduced ? 0.15 : 0.85, duration: reduced ? 0.3 : 0.9, ease: [0.22, 0.61, 0.36, 1] }}
          className="mt-4 font-script text-[clamp(26px,7vw,38px)] leading-tight text-[var(--stage-seal)]"
          style={{ textShadow: "0 2px 14px rgba(169,45,66,0.22)" }}
        >
          Happy Birthday, Celia ❤️
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0.1 : 0.55, duration: 0.7 }}
          className="mt-5 max-w-[320px] text-[clamp(15px,4.4vw,18px)] text-[var(--stage-text)]/85"
        >
          {subtitle}
        </motion.p>

        {effectsOn && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduced ? 0.15 : 0.9 }}
            className="mt-7 flex items-center gap-2"
          >
            {["✨", "🎂", "✨"].map((e, i) => (
              <span
                key={i}
                className="text-[22px]"
                style={{
                  animation: reduced ? "none" : `sparkle 2.6s ease-in-out ${i * 0.5}s infinite`,
                }}
              >
                {e}
              </span>
            ))}
          </motion.div>
        )}
      </div>

      {effectsOn && (
        <>
          <FloatingHearts count={reduced ? 0 : 7} />
          <ConfettiBurst fire={fire} intensity={1} />
        </>
      )}

      <div className="relative z-20 flex flex-col items-center gap-2 pb-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0.2 : 1.1 }}
        >
          <NextButton onClick={onNext}>A letter for you ✉️</NextButton>
        </motion.div>
      </div>
    </StageShell>
  );
}
