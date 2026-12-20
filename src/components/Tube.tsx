"use client";

import { useEffect } from "react";
import { motion, useAnimation } from "framer-motion";
import { getTubeValue, isTubeComplete } from "@/engine/engine";
import type { Coin } from "@/engine/types";
import { formatCoin, formatTubeMark } from "@/lib/format";
import { CoinFace } from "./CoinFace";

export function Tube({
  index,
  coins,
  selected,
  hintFrom,
  hintTo,
  shakeSignal,
  onPress,
  target = 100,
  disabled = false,
}: {
  index: number;
  coins: Coin[];
  selected: boolean;
  hintFrom: boolean;
  hintTo: boolean;
  shakeSignal: number;
  onPress: () => void;
  target?: number;
  disabled?: boolean;
}) {
  const controls = useAnimation();
  const complete = isTubeComplete(coins, target);
  const total = getTubeValue(coins);

  useEffect(() => {
    if (shakeSignal === 0) return;
    void controls.start({
      x: [0, -6, 6, -4, 4, 0],
      transition: { duration: 0.38 },
    });
  }, [controls, shakeSignal]);

  const topId = coins[coins.length - 1]?.id;
  const stack = [...coins].reverse();
  const dense = stack.length > 5;
  const highlight =
    selected || hintFrom
      ? "ring-[#2f9e5f]"
      : complete
        ? "ring-[#d7b25a]"
        : hintTo
          ? "ring-[#3b7fc4]"
          : "ring-transparent";

  const coinCount = coins.length;
  const hintLabel = hintFrom ? "From" : hintTo ? "To" : null;
  const label = complete
    ? `Tube ${index + 1}${selected ? ", selected" : ""}, complete, ${formatCoin(target)}`
    : coinCount === 0
      ? `Tube ${index + 1}, empty`
      : `Tube ${index + 1}${selected ? ", selected" : ""}, ${coinCount} ${coinCount === 1 ? "coin" : "coins"}, ${formatTubeMark(total, target)}`;

  return (
    <motion.button
      type="button"
      animate={controls}
      onClick={onPress}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={hintLabel ? `${label}, hint ${hintLabel.toLowerCase()}` : label}
      data-testid={`tube-${index}`}
      className={`relative h-full w-full touch-manipulation rounded-[1.6rem] ring-2 outline-none ${highlight} focus-visible:ring-[#8c6424]`}
    >
      <span className="pointer-events-none absolute inset-x-1 top-0 z-20 h-2.5 rounded-full border border-white/80 bg-white/55 shadow-sm" />
      {hintLabel ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-1/2 z-30 -translate-x-1/2 rounded-full px-1.5 text-[10px] leading-4 font-semibold text-white ${hintFrom ? "bg-[#216744]" : "bg-[#255d92]"}`}
        >
          {hintLabel}
        </span>
      ) : null}
      <span className="absolute inset-x-1 top-1.5 bottom-0 rounded-b-[1.2rem] border-x border-b border-white/80 bg-white/35 shadow-[inset_0_-12px_16px_rgba(120,90,40,0.05)]">
        <span className="pointer-events-none absolute inset-y-3 left-1 w-px bg-white/80" />
        <span className={`flex h-full flex-col justify-end px-1 pt-4 pb-2.5 [container-type:size] ${dense ? "gap-1" : "gap-1.5"}`}>
          {stack.map((coin) => (
            <span
              key={coin.id}
              className="mx-auto aspect-square w-full max-w-full shrink-0"
              style={
                dense
                  ? {
                      width: `min(100cqi, calc(100cqb / ${stack.length} - 0.25rem))`,
                    }
                  : undefined
              }
            >
              <CoinFace coin={coin} layout lifted={selected && coin.id === topId} target={target} />
            </span>
          ))}
        </span>
      </span>
    </motion.button>
  );
}
