import {
  MAX_COIN_COUNT,
  DENOMS,
  HUNDRED_DENOMS,
  TARGET_CENTS,
  TEN_DENOMS,
  isSupportedBoardSize,
  isDenomination,
  type Coin,
  type GameMode,
  type GameState,
  type Move,
} from "@/engine/types";
import type { GameTier } from "@/lib/tiers";
import { dateKeyFromDate } from "@/engine/rng";
import { archiveDailyRun, findDailyRun, type DailyArchive } from "./daily-saves";

const STORAGE_KEY = "make-a-dollar:v1";

export interface SavedRun {
  state: GameState;
  elapsedMs: number;
}

interface TierSlot {
  daily: SavedRun | null;
  practice: SavedRun | null;
}

interface SaveFile {
  version: 1;
  daily: SavedRun | null;
  practice: SavedRun | null;
  ten: TierSlot;
  hundred: TierSlot;
  archive?: DailyArchive<SavedRun>;
}

function emptySlot(): TierSlot {
  return { daily: null, practice: null };
}

function emptyFile(): SaveFile {
  return { version: 1, daily: null, practice: null, ten: emptySlot(), hundred: emptySlot() };
}

function readSlot(value: unknown): TierSlot {
  if (!value || typeof value !== "object") return emptySlot();
  const slot = value as Partial<TierSlot>;
  return { daily: slot.daily ?? null, practice: slot.practice ?? null };
}

function isCoin(value: unknown): value is Coin {
  if (!value || typeof value !== "object") return false;
  const coin = value as Coin;
  return (
    typeof coin.id === "string" &&
    coin.id.length > 0 &&
    typeof coin.value === "number" &&
    isDenomination(coin.value)
  );
}

function isTube(value: unknown): value is Coin[] {
  return Array.isArray(value) && value.length <= MAX_COIN_COUNT && value.every(isCoin);
}

function isMove(value: unknown): value is Move {
  if (!value || typeof value !== "object") return false;
  const move = value as Move;
  return (
    Number.isInteger(move.from) &&
    Number.isInteger(move.to) &&
    move.from >= 0 &&
    move.to >= 0 &&
    typeof move.coinId === "string" &&
    typeof move.value === "number" &&
    isDenomination(move.value)
  );
}

function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const state = value as GameState;
  if (state.mode !== "daily" && state.mode !== "practice") return false;
  if (!Array.isArray(state.tubes) || !Array.isArray(state.initialTubes)) return false;
  if (state.tubes.length !== state.initialTubes.length) return false;
  if (!state.tubes.every(isTube) || !state.initialTubes.every(isTube)) return false;
  const coinCount = state.initialTubes.flat().length;
  if (!isSupportedBoardSize(state.target, state.tubes.length, coinCount) || state.tubes.flat().length !== coinCount) return false;
  if (!Array.isArray(state.history) || !state.history.every(isMove)) return false;
  if (!Array.isArray(state.solution) || !state.solution.every(isMove)) return false;
  if (!Number.isInteger(state.moves) || state.moves < 0) return false;
  if (typeof state.seed !== "number" || !Number.isFinite(state.seed)) return false;
  if (state.dateKey !== null && typeof state.dateKey !== "string") return false;
  if (
    state.target !== undefined &&
    state.target !== TARGET_CENTS &&
    state.target !== 1000 &&
    state.target !== 10_000
  ) {
    return false;
  }
  return true;
}

function usesDenoms(state: GameState, allowed: readonly number[]): boolean {
  const coins = [...state.tubes.flat(), ...state.initialTubes.flat()];
  const moves = [...state.history, ...state.solution];
  return (
    coins.every((coin) => allowed.includes(coin.value)) &&
    moves.every((move) => allowed.includes(move.value))
  );
}

export function readRun(
  raw: string | null,
  mode: GameMode,
  today: string,
  tier: GameTier = "dollar",
): SavedRun | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveFile> | null;
    if (!parsed || parsed.version !== 1) return null;
    const current = tier === "dollar" ? parsed[mode] : parsed[tier]?.[mode];
    const run = mode === "daily" ? findDailyRun(current, parsed.archive, today, tier) : current;
    if (!run || typeof run !== "object") return null;
    if (typeof run.elapsedMs !== "number" || !Number.isFinite(run.elapsedMs) || run.elapsedMs < 0) {
      return null;
    }
    if (!isGameState(run.state) || run.state.mode !== mode) return null;
    if (mode === "daily" && run.state.dateKey !== today) return null;
    if (tier === "ten") {
      if (run.state.target !== 1000 || !usesDenoms(run.state, TEN_DENOMS)) return null;
    } else if (tier === "hundred") {
      if (run.state.target !== 10_000 || !usesDenoms(run.state, HUNDRED_DENOMS)) return null;
    } else if ((run.state.target ?? TARGET_CENTS) !== TARGET_CENTS || !usesDenoms(run.state, DENOMS)) {
      return null;
    }
    return { state: run.state, elapsedMs: run.elapsedMs };
  } catch {
    return null;
  }
}

function readFile(): SaveFile {
  if (typeof window === "undefined") return emptyFile();
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<SaveFile> | null;
    if (!parsed || parsed.version !== 1) return emptyFile();
    return {
      version: 1,
      daily: parsed.daily ?? null,
      practice: parsed.practice ?? null,
      ten: readSlot(parsed.ten),
      hundred: readSlot(parsed.hundred),
      archive: parsed.archive,
    };
  } catch {
    return emptyFile();
  }
}

export function loadRun(mode: GameMode, today: string, tier: GameTier = "dollar"): SavedRun | null {
  if (typeof window === "undefined") return null;
  try {
    return readRun(window.localStorage.getItem(STORAGE_KEY), mode, today, tier);
  } catch {
    return null;
  }
}

export function loadDailyRunForRecovery(tier: GameTier): SavedRun | null {
  const file = readFile();
  const saved = tier === "dollar" ? file.daily : file[tier].daily;
  const dateKey = saved?.state?.dateKey;
  return typeof dateKey === "string" ? loadRun("daily", dateKey, tier) : null;
}

export function saveRun(mode: GameMode, run: SavedRun, tier: GameTier = "dollar"): void {
  if (typeof window === "undefined") return;
  try {
    const file = readFile();
    const next: SaveFile = { ...file, version: 1 };
    if (mode === "daily" && run.state.dateKey) {
      const current = tier === "dollar" ? file.daily : file[tier].daily;
      if (current?.state?.dateKey !== run.state.dateKey) {
        if (run.state.dateKey !== dateKeyFromDate(new Date())) {
          next.archive = archiveDailyRun(file.archive, run, tier);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          return;
        }
        next.archive = archiveDailyRun(file.archive, current, tier);
      }
    }
    if (tier === "dollar") {
      next[mode] = run;
    } else {
      next[tier] = { ...file[tier], [mode]: run };
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode and full storage still leave the current session playable.
  }
}
