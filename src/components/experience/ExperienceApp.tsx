"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AudioProvider, useAudio } from "@/components/audio/AudioProvider";
import { EnvelopeStage } from "@/components/experience/stages/EnvelopeStage";
import { CelebrationStage } from "@/components/experience/stages/CelebrationStage";
import { LetterStage } from "@/components/experience/stages/LetterStage";
import { AlbumStage } from "@/components/experience/stages/AlbumStage";
import { SpecialMessageStage } from "@/components/experience/stages/SpecialMessageStage";
import { GiftFlow } from "@/components/experience/stages/GiftFlow";
import { FinalStage } from "@/components/experience/stages/FinalStage";
import { IntroFilm } from "@/components/experience/intro/IntroFilm";
import {
  clearStoredStage,
  enabledStages,
  introSeen,
  markIntroSeen,
  readStoredStage,
  stageIndex,
  writeStoredStage,
} from "@/lib/experience/stages";
import type { Settings, StageId } from "@/types";

function themeStyle(settings: Settings): React.CSSProperties {
  const c = settings.colors;
  return {
    "--stage-bg-from": c.bgFrom,
    "--stage-bg-to": c.bgTo,
    "--stage-envelope": c.envelope,
    "--stage-envelope-dark": c.envelopeDark,
    "--stage-seal": c.seal,
    "--stage-ribbon": c.ribbon,
    "--stage-gift": c.gift,
    "--stage-gold": c.gold,
    "--stage-accent": c.accent,
    "--stage-text": c.text,
  } as React.CSSProperties;
}

function StageController({ settings }: { settings: Settings }) {
  const stages = useMemo(() => enabledStages(settings), [settings]);
  const [stage, setStage] = useState<StageId>(() => readStoredStage(settings));
  const [introDone, setIntroDone] = useState<boolean>(() => introSeen());
  const reduced = useReducedMotion() ?? false;
  const audio = useAudio();
  const audioRef = useRef(audio);

  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);

  const effectsOn = settings.effects.animations;

  const goTo = useCallback(
    (next: StageId) => {
      writeStoredStage(next);
      setStage(next);
    },
    [],
  );

  const next = useCallback(() => {
    const i = stageIndex(stages, stage);
    const n = stages[i + 1];
    if (n) goTo(n);
  }, [goTo, stage, stages]);

  const prev = useCallback(() => {
    const i = stageIndex(stages, stage);
    const n = stages[i - 1];
    if (n) goTo(n);
  }, [goTo, stage, stages]);

  /** Final CTA of the gift flow: the gift stage already showed the full
   *  reveal, so skip the duplicate "diamonds" stage and land directly on
   *  the final message (fall back to it if the final stage is disabled). */
  const finishFlow = useCallback(() => {
    const i = stageIndex(stages, stage);
    let target = stages[i + 1];
    if (stage === "gift" && target === "diamonds" && stages[i + 2]) {
      target = stages[i + 2];
    }
    if (target) goTo(target);
  }, [goTo, stage, stages]);

  // Keep the stage track in sync (music follows the story).
  useEffect(() => {
    audioRef.current.setStage(stage);
  }, [stage]);

  const replay = useCallback(() => {
    clearStoredStage();
    window.location.reload();
  }, []);

  /** The film's "Enter" — commit the intro and reveal the stages. */
  const enterExperience = useCallback(() => {
    markIntroSeen();
    setIntroDone(true);
  }, []);

  const transition = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, duration: 0.2 }
    : {
        initial: { opacity: 0, y: 26, scale: 0.985 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -18, scale: 0.99 },
        transition: { duration: 0.55, ease: [0.22, 0.61, 0.36, 1] as const },
      };

  const common = {
    settings,
    onNext: next,
    onPrev: prev,
    reduced,
    effectsOn,
  };

  const renderStage = () => {
    switch (stage) {
      case "envelope":
        return <EnvelopeStage key="envelope" {...common} />;
      case "celebration":
        return <CelebrationStage key="celebration" {...common} />;
      case "letter":
        return <LetterStage key="letter" {...common} />;
      case "album":
        return <AlbumStage key="album" {...common} />;
      case "special":
        return <SpecialMessageStage key="special" {...common} />;
      case "gift":
      case "diamonds":
        return (
          <GiftFlow
            key="gift-flow"
            {...common}
            startPhase={stage === "diamonds" ? "diamond" : "box"}
            onFinished={finishFlow}
          />
        );
      case "final":
        return <FinalStage key="final" {...common} onReplay={replay} />;
      default:
        return null;
    }
  };

  // Opening film first — the stages stay unmounted until it is entered,
  // so no stage timers/autoplay run behind it. Music still arms on the
  // first gesture (the bow draw) because setStage() has already run above.
  if (!introDone) {
    return (
      <div className="relative min-h-dvh w-full" style={themeStyle(settings)}>
        <IntroFilm reduced={reduced} onEnter={enterExperience} />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh w-full" style={themeStyle(settings)}>
      <AnimatePresence mode="wait">
        <motion.div key={stage} {...transition} className="min-h-dvh">
          {renderStage()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function ExperienceApp({ settings }: { settings: Settings }) {
  return (
    <AudioProvider settings={settings}>
      <StageController settings={settings} />
    </AudioProvider>
  );
}

export default ExperienceApp;
