export const TARGET_CENTS = 100;
export const TUBE_CAPACITY = 4;
export const TARGET_TUBE_COUNT = 4;
export const BUFFER_TUBE_COUNT = 2;
export const TUBE_COUNT = TARGET_TUBE_COUNT + BUFFER_TUBE_COUNT;
export const COIN_COUNT = TARGET_TUBE_COUNT * TUBE_CAPACITY;
export const ADVANCED_BOARD_SIZES = {
  ten: { tubeCount: 6, coinCount: 20 },
  hundred: { tubeCount: 5, coinCount: 24 },
} as const;
export const MAX_COIN_COUNT = ADVANCED_BOARD_SIZES.hundred.coinCount;

export function isAdvancedBoardSize(target: number | undefined, tubeCount: number, coinCount: number): boolean {
  const size = target === 1000 ? ADVANCED_BOARD_SIZES.ten : target === 10_000 ? ADVANCED_BOARD_SIZES.hundred : null;
  return size !== null && tubeCount === size.tubeCount && coinCount === size.coinCount;
}

export function isSupportedBoardSize(target: number | undefined, tubeCount: number, coinCount: number): boolean {
  return (tubeCount === TUBE_COUNT && coinCount === COIN_COUNT) || isAdvancedBoardSize(target, tubeCount, coinCount);
}

export const DENOMS = [5, 10, 20, 25, 50] as const;
export const TEN_DENOMS = [50, 100, 200, 250, 500] as const;
export const HUNDRED_DENOMS = [500, 1000, 2000, 2500, 5000] as const;
export type Denomination =
  | (typeof DENOMS)[number]
  | (typeof TEN_DENOMS)[number]
  | (typeof HUNDRED_DENOMS)[number];

export type GameMode = "daily" | "practice";

export interface Coin {
  id: string;
  value: Denomination;
}

export interface Move {
  from: number;
  to: number;
  coinId: string;
  value: Denomination;
}

export interface GameState {
  tubes: Coin[][];
  initialTubes: Coin[][];
  history: Move[];
  solution: Move[];
  moves: number;
  seed: number;
  mode: GameMode;
  dateKey: string | null;
  /** Cents required to seal a tube. Missing saves are the $1 game. */
  target?: number;
}

export type MoveRejection =
  | "won"
  | "range"
  | "same-tube"
  | "empty"
  | "complete"
  | "capacity"
  | "amount";

export type MoveResult =
  | { ok: true; state: GameState }
  | { ok: false; state: GameState; reason: MoveRejection };

export type Hint =
  | { type: "move"; from: number; to: number }
  | { type: "undo" }
  | { type: "unavailable" };

export function isDenomination(value: number): value is Denomination {
  return (
    (DENOMS as readonly number[]).includes(value) ||
    (TEN_DENOMS as readonly number[]).includes(value) ||
    (HUNDRED_DENOMS as readonly number[]).includes(value)
  );
}
