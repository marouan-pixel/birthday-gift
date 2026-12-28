"use client";

import { STAGE_IDS, type Settings, type StageId } from "@/types";

const SESSION_KEY = "celia-stage";
const INTRO_KEY = "celia-intro";

/** True once the opening film has been completed in this session. */
export function introSeen(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "done";
  } catch {
    // sessionStorage unavailable — show the film (it is the entrance).
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    sessionStorage.setItem(INTRO_KEY, "done");
  } catch {
    // ignore
  }
}

export function enabledStages(settings: Settings): StageId[] {
  const list = STAGE_IDS.filter((id) => settings.stages[id]);
  return list.length > 0 ? list : ["final"];
}

export function readStoredStage(settings: Settings): StageId {
  const stages = enabledStages(settings);
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw && (stages as string[]).includes(raw)) return raw as StageId;
  } catch {
    // sessionStorage unavailable — start from the beginning.
  }
  return stages[0];
}

export function writeStoredStage(stage: StageId): void {
  try {
    sessionStorage.setItem(SESSION_KEY, stage);
  } catch {
    // ignore
  }
}

export function clearStoredStage(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function stageIndex(stages: StageId[], stage: StageId): number {
  const i = stages.indexOf(stage);
  return i === -1 ? 0 : i;
}
