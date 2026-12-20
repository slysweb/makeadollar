import type { GameMode } from "@/engine/types";
import { dailyChallengeUrl, readDailyChallenge } from "./daily-challenge";
import { tierById, type GameTier } from "./tiers";

export function formatCoin(cents: number): string {
  if (cents < 100) return `${cents}¢`;
  if (cents % 100 === 0) return `$${cents / 100}`;
  return formatCents(cents);
}

export function formatTubeMark(cents: number, target: number): string {
  if (cents === target) return formatCoin(target);
  if (target <= 100) return `${cents}¢`;
  return formatCoin(cents);
}

export function formatCents(cents: number): string {
  const negative = cents < 0;
  const absolute = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  return `${negative ? "-" : ""}$${dollars}.${String(remainder).padStart(2, "0")}`;
}

export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) return dateKey;
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function shareResult(input: {
  mode: GameMode;
  dateKey: string | null;
  moves: number;
  elapsedMs: number;
  tier: GameTier;
}) {
  const title = tierById(input.tier).label;
  const time = formatDuration(input.elapsedMs);
  const moves = `${input.moves} ${input.moves === 1 ? "move" : "moves"}`;
  const stats = `Solved in ${moves} · ${time}`;
  const challenge = input.mode === "daily" ? readDailyChallenge(input.dateKey, input.tier) : null;
  if (!challenge) return { title, text: `${title} · Practice\n${stats}` };
  return {
    title: "Make a Dollar Daily Challenge",
    text: `Make a Dollar · Daily Challenge · ${challenge.dateKey} · ${formatCoin(tierById(input.tier).target)}\n${stats}`,
    url: dailyChallengeUrl(challenge),
  };
}

export function shareMessage(result: ReturnType<typeof shareResult>): string {
  return result.url ? `${result.text}\n${result.url}` : result.text;
}
