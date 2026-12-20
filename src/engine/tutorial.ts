import type { Coin } from "./types";

const LIFTED_COIN: Coin = { id: "tutorial-lift", value: 25 };
const DESTINATION: Coin[] = [
  { id: "tutorial-quarter-1", value: 25 },
  { id: "tutorial-quarter-2", value: 25 },
  { id: "tutorial-quarter-3", value: 25 },
];

const STARTING_TUBES: Coin[][] = [[LIFTED_COIN], DESTINATION];
const COMPLETED_TUBES: Coin[][] = [[], [...DESTINATION, LIFTED_COIN]];

export type TutorialStep = "lift" | "place" | "complete";

export const TUTORIAL_STEPS = {
  lift: {
    instruction: "Tap the highlighted tube to pick up the 25¢ coin.",
    tubes: STARTING_TUBES,
    selected: null,
    targetTube: 0,
  },
  place: {
    instruction: "Tap the 75¢ tube to drop the coin in.",
    tubes: STARTING_TUBES,
    selected: 0,
    targetTube: 1,
  },
  complete: {
    instruction: "Exactly $1.00! The tube is sealed.",
    tubes: COMPLETED_TUBES,
    selected: null,
    targetTube: null,
  },
} satisfies Record<TutorialStep, {
  instruction: string;
  tubes: Coin[][];
  selected: number | null;
  targetTube: number | null;
}>;

export function tutorialAfterTap(step: TutorialStep, tube: number): TutorialStep {
  if (step === "lift" && tube === TUTORIAL_STEPS.lift.targetTube) return "place";
  if (step === "place" && tube === TUTORIAL_STEPS.place.targetTube) return "complete";
  return step;
}
