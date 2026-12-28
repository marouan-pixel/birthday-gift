"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from "lucide-react";
import { NextButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import type { StageProps } from "./types";

/** Slight deterministic rotation so each polaroid feels hand-placed. */
function tiltFor(index: number): number {
  return [-2.4, 1.8, -1.2, 2.6, -3, 1.1][index % 6];
}

function Tape({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden
      className={`absolute -top-3 ${side === "left" ? "left-5 -rotate-12" : "right-5 rotate-12"} h-6 w-16 rounded-[2px]`}
      style={{
        background:
          "linear-gradient(180deg, rgba(244,220,160,0.75), rgba(217,184,117,0.65))",
        boxShadow: "0 2px 6px rgba(74,44,47,0.18)",
      }}
    />
  );
}

export function AlbumStage({
  settings,
  onNext,
  reduced,
  effectsOn,
}: StageProps) {
  const photos = settings.photos;
  const count = photos.length;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [auto, setAuto] = useState(settings.album.autoplay);
  const pausedRef = useRef(false);

  const go = useCallback(
    (dir: 1 | -1) => {
      if (count === 0) return;
      setDirection(dir);
      setIndex((i) => (i + dir + count) % count);
      pausedRef.current = true; // manual interaction pauses autoplay this round
    },
    [count],
  );

  // Autoplay (admin-configurable, manual nav always available).
  useEffect(() => {
    if (!auto || count < 2) return;
    const t = setInterval(() => {
      if (pausedRef.current) {
        pausedRef.current = false;
        return;
      }
      setDirection(1);
      setIndex((i) => (i + 1) % count);
    }, settings.album.autoplayDelay * 1000);
    return () => clearInterval(t);
  }, [auto, count, settings.album.autoplayDelay]);

  const photo = count > 0 ? photos[Math.min(index, count - 1)] : null;
  const caption = useMemo(() => {
    if (!photo) return "";
    return photo.caption || "our little moment ❤️";
  }, [photo]);

  const showNav = count > 1;

  return (
    <StageShell>
      <div className="relative flex w-full flex-1 flex-col items-center justify-center px-4 py-6">
        {/* header — "Sweet Whispers" translucent card */}
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0.3 : 0.85, ease: [0.22, 0.61, 0.36, 1] }}
          className="mb-5 w-[min(92vw,380px)]"
        >
          <div
            className="relative rounded-3xl border border-white/70 bg-white/55 px-6 py-5 text-center shadow-[0_10px_34px_-16px_rgba(169,45,66,0.3)] backdrop-blur-md"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-2 rounded-2xl border border-[var(--stage-gold)]/30"
            />
            <p
              className="relative font-script text-[clamp(30px,8.5vw,42px)] leading-tight text-[var(--stage-seal)]"
              style={{ textShadow: "0 2px 12px rgba(169,45,66,0.18)" }}
            >
              Sweet Whispers
            </p>
            <div className="relative mx-auto mt-1.5 mb-2.5 flex items-center justify-center gap-2">
              <span className="h-px w-10 bg-[var(--stage-gold)]/70" />
              <span className="text-[12px]">🤍</span>
              <span className="h-px w-10 bg-[var(--stage-gold)]/70" />
            </div>
            <p
              className="relative mx-auto max-w-[300px] text-center text-[clamp(13px,3.7vw,15.5px)] leading-relaxed text-[var(--stage-text)]/75"
              style={{
                fontFamily: "var(--font-cormorant)",
                fontStyle: "italic",
                fontWeight: 500,
                letterSpacing: "0.012em",
              }}
            >
              {settings.content.album.description}
            </p>
          </div>
        </motion.div>

        {/* scrapbook page */}
        <div className="relative flex w-full flex-1 items-center justify-center">
          {count === 0 ? (
            <div className="paper-card flex w-[min(88vw,360px)] flex-col items-center gap-3 rounded-2xl px-6 py-10 text-center">
              <Sparkles className="text-[var(--stage-gold)]" size={28} />
              <p className="text-[15px] text-[var(--stage-text)]/80">
                Our photos are being gathered into this little album… 📖
              </p>
              <p className="text-[13px] text-[var(--stage-text)]/50">
                (You can add them from the admin dashboard)
              </p>
            </div>
          ) : (
            <div className="relative w-[min(86vw,340px)]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.figure
                  key={photo!.id}
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, x: direction * 70, rotate: direction * 7, scale: 0.94 }
                  }
                  animate={{ opacity: 1, x: 0, rotate: tiltFor(index), scale: 1 }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, x: direction * -50, rotate: direction * -5, scale: 0.96 }
                  }
                  transition={{ duration: reduced ? 0.2 : 0.55, ease: [0.22, 0.61, 0.36, 1] }}
                  className="relative"
                  style={{ willChange: "transform" }}
                >
                  {/* washi tape */}
                  {effectsOn && (
                    <>
                      <Tape side="left" />
                      <Tape side="right" />
                    </>
                  )}

                  <div
                    className="relative rounded-[6px] bg-white p-3 pb-14 shadow-[0_2px_4px_rgba(74,44,47,0.12),0_18px_40px_-14px_rgba(169,45,66,0.4)]"
                    style={{ transform: "rotate(0deg)" }}
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[3px] bg-soft-pink">
                      <Image
                        src={photo!.url}
                        alt={caption}
                        fill
                        sizes="(max-width: 430px) 80vw, 340px"
                        className="object-cover"
                        loading="lazy"
                        placeholder="blur"
                        blurDataURL="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI1MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjUwIiBmaWxsPSIjRkNFRUNFIi8+PC9zdmc+"
                      />
                      {/* soft photo vignette */}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-0"
                        style={{
                          boxShadow: "inset 0 0 40px rgba(169,45,66,0.12)",
                        }}
                      />
                    </div>
                    <figcaption className="absolute bottom-3 left-0 right-0 text-center font-script text-[clamp(17px,5vw,21px)] text-[#5b3a3f]">
                      {caption}
                    </figcaption>
                  </div>

                  {/* golden corner */}
                  <svg
                    aria-hidden
                    viewBox="0 0 40 40"
                    className="absolute -bottom-2 -right-2 h-8 w-8 rotate-45 text-[var(--stage-gold)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 20 L20 4 L36 20" />
                  </svg>
                </motion.figure>
              </AnimatePresence>

              {/* counter */}
              <p className="mt-4 text-center text-[13px] tracking-[0.2em] text-[var(--stage-text)]/55">
                {index + 1} / {count}
              </p>
            </div>
          )}
        </div>

        {/* navigation */}
        {showNav && (
          <div className="mt-2 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous photo"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/70 bg-white/75 text-[var(--stage-seal)] shadow-[0_8px_20px_-12px_rgba(74,44,47,0.5)] transition-transform active:scale-95"
            >
              <ChevronLeft size={24} />
            </button>

            {auto && (
              <button
                type="button"
                onClick={() => setAuto((a) => !a)}
                aria-label={auto ? "Pause slideshow" : "Play slideshow"}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/70 bg-white/75 text-[var(--stage-gold)] shadow-[0_8px_20px_-12px_rgba(74,44,47,0.5)] transition-transform active:scale-95"
              >
                {auto ? <Pause size={20} /> : <Play size={20} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next photo"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/70 bg-white/75 text-[var(--stage-seal)] shadow-[0_8px_20px_-12px_rgba(74,44,47,0.5)] transition-transform active:scale-95"
            >
              <ChevronRight size={24} />
            </button>
          </div>
        )}
      </div>

      <div className="relative z-20 flex flex-col items-center gap-2 pb-2">
        <NextButton onClick={onNext}>A little surprise 🎁</NextButton>
      </div>
    </StageShell>
  );
}
