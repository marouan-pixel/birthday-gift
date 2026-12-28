import type { Settings } from "@/types";

export interface StageProps {
  settings: Settings;
  onNext: () => void;
  onPrev: () => void;
  reduced: boolean;
  effectsOn: boolean;
}
