import { checkWin } from "@/engine/engine";
import type { GameState } from "@/engine/types";
import { GAME_TIERS, type GameTier } from "./tiers";

export type DailyBest = { moves: number; elapsedMs: number };
type DailyFinish = DailyBest & { dateKey: string };

export type CoinStats = {
  coins: number;
  tens: number;
  hundreds: number;
  daily: Partial<Record<string, DailyBest>>;
};

export const EMPTY_STATS: CoinStats = { coins: 0, tens: 0, hundreds: 0, daily: {} };

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const BALANCE_FIELD = { dollar: "coins", ten: "tens", hundred: "hundreds" } as const;

function countOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function isDailyBest(value: unknown): value is DailyBest {
  if (!value || typeof value !== "object") return false;
  const { moves, elapsedMs } = value as DailyBest;
  return Number.isInteger(moves) && moves >= 0 && Number.isFinite(elapsedMs) && elapsedMs >= 0;
}

export function parseCoinStats(raw: string | null): CoinStats {
  if (!raw) return EMPTY_STATS;
  try {
    const parsed = JSON.parse(raw) as Partial<CoinStats> | null;
    if (!parsed) return EMPTY_STATS;
    const daily: CoinStats["daily"] = {};
    for (const [key, best] of Object.entries(parsed.daily ?? {})) {
      const [date, tier, extra] = key.split(":");
      if (extra === undefined && DATE_KEY.test(date) && GAME_TIERS.some(({ id }) => id === tier) && isDailyBest(best)) {
        daily[key] = { moves: best.moves, elapsedMs: best.elapsedMs };
      }
    }
    return {
      coins: countOf(parsed.coins),
      tens: countOf(parsed.tens),
      hundreds: countOf(parsed.hundreds),
      daily,
    };
  } catch {
    return EMPTY_STATS;
  }
}

export function getDailyBest(stats: CoinStats, dateKey: string | null, tier: GameTier): DailyBest | undefined {
  return dateKey ? stats.daily[`${dateKey}:${tier}`] : undefined;
}

export function recordDailyResult(
  stats: CoinStats,
  run: { state: GameState; elapsedMs: number },
  tier: GameTier,
  awardFirst = true,
): { stats: CoinStats; earned: boolean } {
  const { state, elapsedMs } = run;
  if (state.mode !== "daily" || !state.dateKey || !DATE_KEY.test(state.dateKey) || !checkWin(state)) {
    return { stats, earned: false };
  }
  const result: DailyFinish = { dateKey: state.dateKey, moves: state.moves, elapsedMs };
  if (!isDailyBest(result)) return { stats, earned: false };
  const best = getDailyBest(stats, result.dateKey, tier);
  const moves = Math.min(best?.moves ?? result.moves, result.moves);
  const time = Math.min(best?.elapsedMs ?? elapsedMs, elapsedMs);
  if (best?.moves === moves && best.elapsedMs === time) return { stats, earned: false };

  const earned = !best && awardFirst;
  const balance = BALANCE_FIELD[tier];
  return {
    stats: {
      ...stats,
      [balance]: stats[balance] + Number(earned),
      daily: { ...stats.daily, [`${result.dateKey}:${tier}`]: { moves, elapsedMs: time } },
    },
    earned,
  };
}

export function recoverDailyResults(
  stats: CoinStats,
  load: (tier: GameTier) => { state: GameState; elapsedMs: number } | null,
): CoinStats {
  let recovered = stats;
  for (const { id } of GAME_TIERS) {
    const run = load(id);
    if (run && !getDailyBest(recovered, run.state.dateKey, id)) {
      recovered = recordDailyResult(recovered, run, id, false).stats;
    }
  }
  return recovered;
}
