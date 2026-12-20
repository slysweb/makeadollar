"use client";

import { useState } from "react";
import { LayoutGroup } from "framer-motion";
import { getTubeValue } from "@/engine/engine";
import { TUTORIAL_STEPS, tutorialAfterTap, type TutorialStep } from "@/engine/tutorial";
import { TARGET_CENTS } from "@/engine/types";
import { formatTubeMark } from "@/lib/format";
import { useSettings } from "@/lib/settings";
import { playCoinSound } from "@/lib/sound";
import { Tube } from "./Tube";

export function Tutorial({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState<TutorialStep>("lift");
  const { sound } = useSettings();
  const { instruction, tubes, selected, targetTube } = TUTORIAL_STEPS[step];
  const complete = step === "complete";

  function onTube(index: number) {
    const next = tutorialAfterTap(step, index);
    if (next === step) return;
    if (sound) playCoinSound(next === "complete" ? "complete" : "move");
    setStep(next);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4 py-6">
      <header className="text-center">
        <h1 className="font-serif text-3xl text-[#2c241c]">How to play</h1>
        <p aria-live="polite" className="mt-2 min-h-10 text-sm text-[#6b5846]">
          {instruction}
        </p>
      </header>

      <section aria-label="Tutorial tubes" className="rounded-[1.8rem] bg-[#efe4d2] px-4 py-4">
        <LayoutGroup>
          <div className="mx-auto grid max-w-36 grid-cols-2 gap-4">
            {tubes.map((tube, index) => (
              <div key={index} className="grid grid-rows-[auto_1fr] gap-2">
                <p className="text-center text-sm font-semibold text-[#76531c]">
                  {formatTubeMark(getTubeValue(tube), TARGET_CENTS)}
                </p>
                <div className="h-[min(19rem,48dvh)] min-h-60">
                  <Tube
                    index={index}
                    coins={tube}
                    selected={selected === index}
                    hintFrom={step === "lift" && targetTube === index}
                    hintTo={step === "place" && targetTube === index}
                    shakeSignal={0}
                    disabled={targetTube !== index}
                    onPress={() => onTube(index)}
                  />
                </div>
              </div>
            ))}
          </div>
        </LayoutGroup>
      </section>

      <button
        type="button"
        onClick={onFinish}
        className={complete
          ? "h-12 rounded-full bg-[#8c6424] text-sm font-semibold text-[#fffaf2]"
          : "h-12 rounded-full text-sm font-medium text-[#76531c]"}
      >
        {complete ? "Play" : "Skip tutorial"}
      </button>
    </main>
  );
}
