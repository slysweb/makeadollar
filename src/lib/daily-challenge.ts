import { dateKeyFromDate } from "@/engine/rng";
import { GAME_TIERS, type GameTier } from "./tiers";

export type DailyChallenge = { dateKey: string; tier: GameTier };

export function dailyDate(dateKey: string): Date | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!parts) return null;
  const [, year, month, day] = parts;
  const date = new Date(Number(year), Number(month) - 1, Number(day), 12);
  return dateKeyFromDate(date) === dateKey ? date : null;
}

export function readDailyChallenge(dateKey: unknown, tier: unknown): DailyChallenge | null {
  const match = GAME_TIERS.find((item) => item.id === tier);
  return typeof dateKey === "string" && dailyDate(dateKey) && match ? { dateKey, tier: match.id } : null;
}

function dailyChallengePath({ dateKey, tier }: DailyChallenge): string {
  return `/play/daily?date=${encodeURIComponent(dateKey)}&tier=${tier}`;
}

export function dailyChallengeUrl(challenge: DailyChallenge): string {
  return `https://makeadollar.app${dailyChallengePath(challenge)}`;
}

export function dailyChallengeAppUrl(challenge: DailyChallenge): string {
  return `makeadollar://${dailyChallengePath(challenge)}`;
}
