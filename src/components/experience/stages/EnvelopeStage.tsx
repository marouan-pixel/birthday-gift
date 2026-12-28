"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { motion } from "framer-motion";
import { useAudio } from "@/components/audio/AudioProvider";
import { AmbientSparkles, FloatingHearts } from "@/components/ui/Hearts";
import { ConfettiBurst } from "@/components/ui/ConfettiBurst";
import { NextButton, SkipButton } from "@/components/ui/Buttons";
import { StageShell } from "@/components/ui/StageShell";
import type { StageProps } from "./types";
import type { Envelope3DApi } from "./Envelope3D";

type Phase = "idle" | "opening" | "opened";

/** Flap flip of 178° around its top hinge (same as the original DOM flap). */
const FLAP_OPEN_RAD = (Math.PI * 178) / 180;

/** 3D envelope model — client-only (WebGL), styled loading placeholder. */
const Envelope3D = dynamic(() => import("./Envelope3D"), {
  ssr: false,
  loading: () => (
    <div className="pointer-events-none absolute inset-0 z-20 animate-pulse rounded-[18px] bg-[linear-gradient(160deg,var(--stage-envelope),var(--stage-envelope-dark))]" />
  ),
});

/**
 * Pair of metallic-gold laurel sprigs that hug the flap's diagonal edges and
 * converge beneath the wax seal. One sprig is drawn, the other mirrored around
 * the box centerline so both sides stay perfectly symmetrical.
 */
function GoldenBranches() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gid = `gold${uid}`;
  const bid = `sprig${uid}`;

  // Left sprig stem: quadratic curve from just inside the flap's top-left
  // corner down toward the seal (viewBox 100×69 matches the box's 1.45:1).
  const p0 = { x: 9, y: 6.5 };
  const cp = { x: 26, y: 12 };
  const p2 = { x: 35, y: 27.5 };
  const at = (t: number) => ({
    x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * cp.x + t ** 2 * p2.x,
    y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * cp.y + t ** 2 * p2.y,
  });
  const angleAt = (t: number) =>
    (Math.atan2(
      2 * (1 - t) * (cp.y - p0.y) + 2 * t * (p2.y - cp.y),
      2 * (1 - t) * (cp.x - p0.x) + 2 * t * (p2.x - cp.x),
    ) *
      180) /
    Math.PI;

  // Alternating leaves, tapering in length and spread toward the tip.
  const leaves = [0.2, 0.36, 0.52, 0.68, 0.83].map((t, i) => {
    const p = at(t);
    const len = 13.5 - i * 1.6;
    const w = len * 0.36;
    const rot = angleAt(t) + (i % 2 === 0 ? 42 - i * 4 : -(42 - i * 4));
    return {
      key: t,
      transform: `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${rot.toFixed(1)})`,
      d: `M0 0 Q ${(len * 0.42).toFixed(2)} ${(-w).toFixed(2)} ${len.toFixed(2)} 0 Q ${(len * 0.42).toFixed(2)} ${w.toFixed(2)} 0 0 Z`,
    };
  });
  const tipP = at(0.97);
  const tipLeaf = {
    transform: `translate(${tipP.x.toFixed(2)} ${tipP.y.toFixed(2)}) rotate(${angleAt(0.97).toFixed(1)})`,
    d: "M0 0 Q2.73 -2.34 6.5 0 Q2.73 2.34 0 0 Z",
  };

  return (
    <svg
      viewBox="0 0 100 69"
      className="pointer-events-none absolute inset-0 z-[25] h-full w-full"
      aria-hidden
    >
      <defs>
        {/* champagne-gold foil: light from the upper-left, deepening downward */}
        <linearGradient id={gid} x1="0" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#f8efd0" />
          <stop offset="30%" stopColor="#ecd9a4" />
          <stop offset="60%" stopColor="var(--stage-gold)" />
          <stop offset="82%" stopColor="#b9954f" />
          <stop offset="100%" stopColor="#96753a" />
        </linearGradient>
      </defs>
      <g id={bid}>
        <path
          d={`M${p0.x},${p0.y} Q${cp.x},${cp.y} ${p2.x},${p2.y}`}
          fill="none"
          stroke="#b9954f"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <g fill={`url(#${gid})`} stroke="#96753a" strokeOpacity="0.4" strokeWidth="0.35">
          {leaves.map((l) => (
            <path key={l.key} d={l.d} transform={l.transform} />
          ))}
          <path d={tipLeaf.d} transform={tipLeaf.transform} />
        </g>
      </g>
      <use href={`#${bid}`} transform="translate(100 0) scale(-1 1)" />
    </svg>
  );
}

function WaxSeal() {
  return (
    <div className="relative h-full w-full">
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full drop-shadow-[0_8px_16px_rgba(120,20,40,0.5)]"
      >
        <defs>
          <radialGradient id="sealGrad" cx="35%" cy="28%" r="85%">
            <stop offset="0%" stopColor="#E15A6E" />
            <stop offset="45%" stopColor="var(--stage-seal)" />
            <stop offset="100%" stopColor="#6E1828" />
          </radialGradient>
          <radialGradient id="sealGloss" cx="34%" cy="26%" r="45%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* circular glossy wax body */}
        <circle cx="50" cy="50" r="47" fill="url(#sealGrad)" />
        <circle
          cx="50"
          cy="50"
          r="47"
          fill="none"
          stroke="#6E1828"
          strokeOpacity="0.55"
          strokeWidth="2.5"
        />
        {/* pressed inner rim */}
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke="#7E1F31"
          strokeOpacity="0.45"
          strokeWidth="1.8"
        />
        {/* white heart */}
        <path
          d="M50 64 C35 53 29 45.5 29 38.5 C29 32.5 34 28 40.5 28 C44.8 28 48.2 30.4 50 34.2 C51.8 30.4 55.2 28 59.5 28 C66 28 71 32.5 71 38.5 C71 45.5 65 53 50 64 Z"
          fill="#FFF8F5"
        />
        {/* glossy highlight sweep */}
        <ellipse
          cx="36"
          cy="24"
          rx="15"
          ry="9"
          fill="url(#sealGloss)"
          transform="rotate(-18 36 24)"
        />
      </svg>
    </div>
  );
}

export function EnvelopeStage({
  settings,
  onNext,
  reduced,
  effectsOn,
}: StageProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [burst, setBurst] = useState(0);
  const audio = useAudio();

  const wrapRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const sealRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const apiRef = useRef<Envelope3DApi | null>(null);
  const settledRef = useRef(false);
  const readyRef = useRef<{ promise: Promise<void>; resolve: () => void } | null>(null);

  const getReady = useCallback(() => {
    if (!readyRef.current) {
      let resolve!: () => void;
      const promise = new Promise<void>((r) => {
        resolve = r;
      });
      readyRef.current = { promise, resolve };
    }
    return readyRef.current;
  }, []);

  const handle3DReady = useCallback(
    (api: Envelope3DApi) => {
      apiRef.current = api;
      // If the visitor already skipped past the opening, apply it retroactively.
      if (settledRef.current && api.flapPivot) {
        gsap.set(api.flapPivot.rotation, { x: FLAP_OPEN_RAD });
      }
      getReady().resolve();
    },
    [getReady],
  );

  useEffect(() => {
    return () => {
      tlRef.current?.kill();
    };
  }, []);

  const settleOpened = useCallback(() => {
    settledRef.current = true;
    const flapPivot = apiRef.current?.flapPivot;
    if (flapPivot) gsap.set(flapPivot.rotation, { x: FLAP_OPEN_RAD });
    gsap.set(sealRef.current, { opacity: 0 });
    gsap.set(letterRef.current, { opacity: 0 });
    gsap.set(wrapRef.current, { scale: 0.92, opacity: 0.5, y: 26 });
    gsap.set(messageRef.current, { opacity: 1, scale: 1, y: 0 });
    setPhase("opened");
    setBurst((b) => b + 1);
  }, []);

  const open = useCallback(async () => {
    if (phase !== "idle") return;
    audio.playSfx("envelope");
    setPhase("opening");

    // Wait for the 3D model (normally already loaded since stage mount).
    await getReady().promise;
    if (settledRef.current) return; // skipped while waiting

    if (reduced) {
      settleOpened();
      return;
    }

    const flapPivot = apiRef.current?.flapPivot ?? null;
    const tl = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onComplete: () => {
        settledRef.current = true;
        setPhase("opened");
        setBurst((b) => b + 1);
      },
    });
    tlRef.current = tl;

    tl.to(sealRef.current, { scale: 0.88, rotate: -7, duration: 0.32, ease: "power2.in" })
      .to(sealRef.current, { scale: 1.3, opacity: 0, rotate: 16, duration: 0.4, ease: "power2.out" });

    if (flapPivot) {
      tl.to(flapPivot.rotation, { x: FLAP_OPEN_RAD, duration: 0.95 }, "-=0.12");
    }

    tl.to(letterRef.current, { yPercent: -128, duration: 0.85, ease: "power3.out" }, "-=0.5")
      .to(letterRef.current, { opacity: 0, duration: 0.35 }, "-=0.18")
      .to(
        wrapRef.current,
        { scale: 0.9, opacity: 0.45, y: 30, duration: 0.6, ease: "power2.out" },
        "-=0.45",
      )
      .fromTo(
        messageRef.current,
        { opacity: 0, scale: 0.93, y: 22 },
        { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: "power2.out" },
        "-=0.3",
      )
      .fromTo(
        controlsRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.45 },
        "-=0.35",
      );
  }, [audio, phase, reduced, settleOpened, getReady]);

  const skip = useCallback(() => {
    tlRef.current?.kill();
    settleOpened();
  }, [settleOpened]);

  const { message, signature } = settings.content.envelope;

  return (
    <StageShell>
      <AmbientSparkles count={effectsOn ? 14 : 6} />

      <div className="relative flex w-full flex-1 flex-col items-center justify-center">
        {/* ---------- Envelope ---------- */}
        <div
          ref={wrapRef}
          className="relative"
          style={{ perspective: "1400px", width: "min(84vw, 350px)" }}
        >
          {/* soft ground shadow underneath the envelope */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-[7%] right-[7%] -bottom-[4.5%] h-[9%] rounded-[50%] bg-[rgba(130,40,55,0.30)] blur-xl"
          />
          <div
            className="relative aspect-[1.45/1] w-full"
            style={{ transformStyle: "preserve-3d" }}
            aria-label="Romantic envelope with a wax seal"
            role="img"
            onClick={open}
          >
            {/* letter inside — slides out from behind the 3D envelope */}
            <div
              ref={letterRef}
              className="paper-card absolute left-[7%] right-[7%] top-[7%] bottom-[13%] z-10 flex flex-col items-center justify-center rounded-[10px] px-4 text-center"
              style={{ willChange: "transform" }}
            >
              <span className="font-script text-[clamp(18px,5vw,24px)] text-[var(--stage-seal)]">
                Open me 💌
              </span>
            </div>

            {/* 3D envelope model (extends above the box for the opened flap) */}
            <Envelope3D
              colors={{
                envelope: settings.colors.envelope,
                envelopeDark: settings.colors.envelopeDark,
              }}
              onReady={handle3DReady}
            />

            {/* circular wax seal with the white heart, centered on the flap tip */}
            <div
              ref={sealRef}
              className="pointer-events-none absolute left-1/2 top-[58.3%] z-30 aspect-square h-[46.4%] -translate-x-1/2 -translate-y-1/2"
              style={{ willChange: "transform" }}
            >
              <WaxSeal />
            </div>

            {/* metallic-gold laurel sprigs along the flap edges, framing the seal */}
            <GoldenBranches />
          </div>
        </div>

        {/* ---------- Revealed message ---------- */}
        <div
          ref={messageRef}
          className="pointer-events-none absolute inset-x-0 top-1/2 z-30 mx-auto w-[min(88vw,400px)] -translate-y-1/2 opacity-0"
          style={{ willChange: "transform, opacity" }}
        >
          <div className="paper-card paper-texture rounded-2xl px-6 py-7 text-center shadow-[0_30px_70px_-30px_rgba(169,45,66,0.45)]">
            <p className="whitespace-pre-line text-[clamp(15px,4.2vw,17px)] leading-relaxed text-[var(--stage-text)]">
              {message}
            </p>
            <p className="mt-4 font-script text-[clamp(18px,5vw,22px)] text-[var(--stage-seal)]">
              {signature}
            </p>
          </div>
        </div>

        {effectsOn && <FloatingHearts key={`h-${burst}`} count={burst > 0 ? 10 : 0} />}
        <ConfettiBurst fire={burst} intensity={0.7} />
      </div>

      {/* ---------- Controls ---------- */}
      <div
        ref={controlsRef}
        className="relative z-40 flex min-h-[128px] flex-col items-center gap-2 pt-4 pb-2"
      >
        {phase === "idle" && (
          <>
            <NextButton onClick={open} className="animate-[pulse-glow_2.8s_ease-in-out_infinite]">
              Open envelope
            </NextButton>
            <SkipButton onClick={skip}>Skip animation</SkipButton>
          </>
        )}
        {phase === "opening" && (
          <SkipButton onClick={skip}>Skip animation</SkipButton>
        )}
        {phase === "opened" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <NextButton onClick={onNext}>Continue ❤️</NextButton>
          </motion.div>
        )}
      </div>
    </StageShell>
  );
}
