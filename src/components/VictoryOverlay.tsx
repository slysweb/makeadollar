"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { GameMode } from "@/engine/types";
import { formatDuration, shareMessage, shareResult } from "@/lib/format";
import type { DailyBest } from "@/lib/daily-results";
import { useCoinStats } from "@/lib/stats";
import type { GameTier } from "@/lib/tiers";
import { DollarCoin } from "./DollarCoin";

const SPARKS = [
  { left: "16%", delay: 0 },
  { left: "28%", delay: 0.15 },
  { left: "42%", delay: 0.05 },
  { left: "58%", delay: 0.22 },
  { left: "70%", delay: 0.08 },
  { left: "82%", delay: 0.18 },
];

export function VictoryOverlay({
  mode,
  moves,
  elapsedMs,
  dateKey,
  archived,
  justEarned,
  goalLabel = "$1.00",
  reward = "dollar",
  dailyBest,
  onReplay,
  onNextPractice,
}: {
  mode: GameMode;
  moves: number;
  elapsedMs: number;
  dateKey: string | null;
  archived: boolean;
  justEarned: boolean;
  goalLabel?: string;
  reward?: GameTier;
  dailyBest?: DailyBest;
  onReplay: () => void;
  onNextPractice?: () => void;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const stats = useCoinStats();
  const coins = reward === "ten" ? stats.tens : reward === "hundred" ? stats.hundreds : stats.coins;
  const rewardFace = reward === "ten" ? "$10" : reward === "hundred" ? "$100" : "$1";
  const rewardName =
    reward === "ten" ? "10-dollar coin" : reward === "hundred" ? "100-dollar coin" : "coin";
  const [shareState, setShareState] = useState<"idle" | "copied" | "manual">("idle");
  const result = shareResult({ mode, dateKey, moves, elapsedMs, tier: reward });
  const message = shareMessage(result);

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(message);
      setShareState("copied");
    } catch {
      setShareState("manual");
    }
  }

  async function onShare() {
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(result))) {
        await navigator.share(result);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    await copyResult();
  }

  return (
    <motion.div
      className="absolute inset-0 z-30 flex overflow-y-auto bg-[#f3ecdf]/88 px-5 py-5 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
    >
      <motion.div
        className="relative m-auto w-full max-w-sm overflow-hidden rounded-[1.8rem] border border-white/80 bg-[#fffaf3] px-6 pt-10 pb-6 text-center shadow-[0_20px_50px_rgba(90,60,20,0.12)]"
        initial={reduceMotion ? false : { y: 16, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
      >
        {SPARKS.map((spark) => (
          <motion.span
            key={spark.left}
            className="absolute top-6 h-1.5 w-1.5 rounded-full bg-[#e0b85a]"
            style={{ left: spark.left }}
            initial={{ opacity: 0, y: 8 }}
            animate={
              reduceMotion
                ? { opacity: 0.8, y: 0 }
                : { opacity: [0, 1, 0], y: [8, -18, -28] }
            }
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 1.6, delay: spark.delay, repeat: Infinity, repeatDelay: 0.4 }
            }
          />
        ))}
        <div
          className={`mx-auto ${rewardFace === "$100" ? "h-24 w-24" : rewardFace === "$10" ? "h-20 w-20" : "h-16 w-16"}`}
        >
          <DollarCoin label={rewardFace} />
        </div>
        <h2 id="victory-title" className="font-serif mt-4 text-3xl text-[#2c241c]">
          {goalLabel === "$100.00"
            ? "You made 100 dollars"
            : goalLabel === "$10.00"
              ? "You made 10 dollars"
              : "You made a dollar"}
        </h2>
        <p className="mt-1 text-sm text-[#7d6b58]">Four tubes, exactly {goalLabel} each.</p>
        {mode === "daily" && !archived && (justEarned || dailyBest) ? (
          <p className="mt-2 text-sm text-[#8c6424]">
            {justEarned ? `${rewardName} earned · ` : "Daily reward claimed · "}
            {coins} {coins === 1 ? rewardName : `${rewardName}s`} won
          </p>
        ) : null}
        <dl className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#f6f0e6] px-3 py-3">
            <dt className="text-xs tracking-wide text-[#7d6b58] uppercase">Moves</dt>
            <dd className="mt-1 text-2xl font-medium tabular-nums">{moves}</dd>
          </div>
          <div className="rounded-2xl bg-[#f6f0e6] px-3 py-3">
            <dt className="text-xs tracking-wide text-[#7d6b58] uppercase">Time</dt>
            <dd className="mt-1 text-2xl font-medium tabular-nums">{formatDuration(elapsedMs)}</dd>
          </div>
        </dl>
        {mode === "daily" && dailyBest ? (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm text-[#6b5846]">
            <div>
              <dt>{archived ? "Fewest moves" : "Fewest moves today"}</dt>
              <dd className="font-semibold tabular-nums">{dailyBest.moves}</dd>
            </div>
            <div>
              <dt>{archived ? "Fastest time" : "Fastest time today"}</dt>
              <dd className="font-semibold tabular-nums">{formatDuration(dailyBest.elapsedMs)}</dd>
            </div>
          </dl>
        ) : null}
        <div className="mt-6 flex flex-col gap-3">
          <div className={mode === "daily" ? "grid grid-cols-2 gap-2" : "grid"}>
            <button
              type="button"
              onClick={() => void onShare()}
              className="h-12 rounded-full border border-[#e6d8c4] bg-white text-sm font-medium"
            >
              {mode !== "daily" && shareState === "copied" ? "Copied result" : "Share result"}
            </button>
            {mode === "daily" ? (
              <button
                type="button"
                onClick={() => void copyResult()}
                className="h-12 rounded-full border border-[#e6d8c4] bg-white text-sm font-medium"
                aria-live="polite"
              >
                {shareState === "copied" ? "Copied result" : "Copy result"}
              </button>
            ) : null}
          </div>
          {shareState === "manual" ? (
            <p className="text-xs leading-5 text-[#7d6b58] select-all whitespace-pre-wrap [overflow-wrap:anywhere]">{message}</p>
          ) : null}
          {mode === "daily" ? (
            <Link
              href="/play/practice"
              className="flex h-12 items-center justify-center rounded-full bg-[#8c6424] text-sm font-medium text-[#fffaf2]"
            >
              Next challenge
            </Link>
          ) : (
            <button
              type="button"
              onClick={onNextPractice}
              className="h-12 rounded-full bg-[#8c6424] text-sm font-medium text-[#fffaf2]"
            >
              Next challenge
            </button>
          )}
          <button type="button" onClick={onReplay} className="h-10 text-sm text-[#7d6b58]">
            {mode === "daily" && !archived ? "Replay today" : "Replay puzzle"}
          </button>
          <Link href="/" className="h-10 text-sm text-[#7d6b58]">
            Home
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
