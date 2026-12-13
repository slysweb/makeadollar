import { dateKeyFromDate, mulberry32, seedFromDate } from "./rng";
import {
  COIN_COUNT,
  TARGET_CENTS,
  TARGET_TUBE_COUNT,
  TUBE_CAPACITY,
  TUBE_COUNT,
  type Coin,
  type Denomination,
  type GameMode,
  type GameState,
  type Hint,
  type Move,
  type MoveRejection,
  type MoveResult,
} from "./types";

/** Four-coin groups that total exactly one dollar. Order is bottom to top. */
const GROUP_TEMPLATES: readonly Denomination[][] = [
  [25, 25, 25, 25],
  [5, 20, 25, 50],
  [10, 20, 20, 50],
];

/** The same groups in $10 units: 50¢, $1, $2, $2.50, and $5. */
const TEN_TEMPLATES: readonly Denomination[][] = [
  [250, 250, 250, 250],
  [50, 200, 250, 500],
  [100, 200, 200, 500],
];

/** The same groups in $100 units: $5, $10, $20, $25, and $50. */
const HUNDRED_TEMPLATES: readonly Denomination[][] = [
  [2500, 2500, 2500, 2500],
  [500, 2000, 2500, 5000],
  [1000, 2000, 2000, 5000],
];

export type Stake = "dollar" | "ten" | "hundred";

function goal(state: { target?: number }): number {
  return state.target ?? TARGET_CENTS;
}

function stakeRules(stake: Stake = "dollar"): {
  target: number;
  templates: readonly Denomination[][];
} {
  if (stake === "ten") return { target: 1000, templates: TEN_TEMPLATES };
  if (stake === "hundred") return { target: 10_000, templates: HUNDRED_TEMPLATES };
  return { target: TARGET_CENTS, templates: GROUP_TEMPLATES };
}

export function getTubeValue(tube: readonly { value: number }[]): number {
  let sum = 0;
  for (const coin of tube) sum += coin.value;
  return sum;
}

export function isTubeComplete(tube: readonly Coin[], target = TARGET_CENTS): boolean {
  const goal = target >= TARGET_CENTS ? target : TARGET_CENTS;
  return tube.length > 0 && getTubeValue(tube) === goal;
}

export function checkWin(state: GameState): boolean {
  const target = goal(state);
  let complete = 0;
  for (const tube of state.tubes) {
    if (tube.length === 0) continue;
    if (!isTubeComplete(tube, target)) return false;
    complete += 1;
  }
  return complete === TARGET_TUBE_COUNT;
}

export function cloneTubes(tubes: readonly (readonly Coin[])[]): Coin[][] {
  return tubes.map((tube) => tube.map((coin) => ({ id: coin.id, value: coin.value })));
}

export type PlayRules = {
  /** When false, a $1 tube can still give up its top coin. */
  lockTubes?: boolean;
};

function locksTubes(rules?: PlayRules): boolean {
  return rules?.lockTubes !== false;
}

export function rejectionFor(
  state: GameState,
  from: number,
  to: number,
  rules?: PlayRules,
): MoveRejection | null {
  if (checkWin(state)) return "won";
  if (!Number.isInteger(from) || !Number.isInteger(to)) return "range";
  if (from < 0 || to < 0 || from >= state.tubes.length || to >= state.tubes.length) {
    return "range";
  }
  if (from === to) return "same-tube";

  const source = state.tubes[from];
  const destination = state.tubes[to];
  if (!source || !destination) return "range";
  if (source.length === 0) return "empty";
  const target = goal(state);
  if (isTubeComplete(destination, target)) return "complete";
  if (locksTubes(rules) && isTubeComplete(source, target)) return "complete";

  const coin = source[source.length - 1];
  if (!coin) return "empty";
  if (getTubeValue(destination) + coin.value > target) return "amount";
  return null;
}

export function canMove(
  state: GameState,
  from: number,
  to: number,
  rules?: PlayRules,
): boolean {
  return rejectionFor(state, from, to, rules) === null;
}

export function moveCoin(
  state: GameState,
  from: number,
  to: number,
  rules?: PlayRules,
): MoveResult {
  const reason = rejectionFor(state, from, to, rules);
  if (reason) return { ok: false, state, reason };

  const tubes = cloneTubes(state.tubes);
  const coin = tubes[from]?.pop();
  if (!coin || !tubes[to]) return { ok: false, state, reason: "empty" };
  tubes[to].push(coin);

  const move: Move = { from, to, coinId: coin.id, value: coin.value };
  return {
    ok: true,
    state: {
      ...state,
      tubes,
      history: [...state.history, move],
      moves: state.moves + 1,
    },
  };
}

export function undoMove(state: GameState): GameState {
  const move = state.history[state.history.length - 1];
  if (!move) return state;

  const tubes = cloneTubes(state.tubes);
  const coin = tubes[move.to]?.pop();
  const source = tubes[move.from];
  if (!coin || coin.id !== move.coinId || !source) return state;
  source.push(coin);

  return {
    ...state,
    tubes,
    history: state.history.slice(0, -1),
    moves: Math.max(0, state.moves - 1),
  };
}

export function restartGame(state: GameState): GameState {
  return {
    ...state,
    tubes: cloneTubes(state.initialTubes),
    history: [],
    moves: 0,
  };
}

function serializeIds(tubes: readonly (readonly Coin[])[]): string {
  return tubes.map((tube) => tube.map((coin) => coin.id).join(",")).join("|");
}

function completeCount(tubes: readonly (readonly Coin[])[], target: number): number {
  let count = 0;
  for (const tube of tubes) {
    if (isTubeComplete(tube, target)) count += 1;
  }
  return count;
}

function canPlace(
  tubes: readonly (readonly Coin[])[],
  from: number,
  to: number,
  lockTubes: boolean,
  target: number,
): boolean {
  if (from === to) return false;
  const source = tubes[from];
  const destination = tubes[to];
  if (!source?.length || !destination) return false;
  if (isTubeComplete(destination, target)) return false;
  if (lockTubes && isTubeComplete(source, target)) return false;
  const coin = source[source.length - 1];
  if (!coin) return false;
  return getTubeValue(destination) + coin.value <= target;
}

function placeCoin(tubes: readonly (readonly Coin[])[], from: number, to: number): Coin[][] {
  const next = tubes.map((tube) => tube.slice());
  const coin = next[from]?.pop();
  if (coin) next[to]?.push(coin);
  return next;
}

function tubeKey(tubes: readonly (readonly Coin[])[]): string {
  return tubes.map((tube) => tube.map((coin) => coin.id).join(",")).join("|");
}

/**
 * Shortest first step toward sealing another tube. A move that lands on
 * exactly $1.00 is found before any longer setup, so one-move finishes win.
 */
function fastestCompletion(
  state: GameState,
  lockTubes: boolean,
): { from: number; to: number } | null {
  const tubeTarget = goal(state);
  const target = completeCount(state.tubes, tubeTarget) + 1;
  const start = state.tubes;
  const seen = new Set<string>([tubeKey(start)]);
  const queue: { tubes: Coin[][]; first: { from: number; to: number } | null }[] = [
    { tubes: start.map((tube) => tube.slice()), first: null },
  ];
  let nodes = 0;

  while (queue.length > 0 && nodes < 20000) {
    const current = queue.shift();
    if (!current) break;
    nodes += 1;
    const width = current.tubes.length;
    for (let from = 0; from < width; from++) {
      for (let to = 0; to < width; to++) {
        if (!canPlace(current.tubes, from, to, lockTubes, tubeTarget)) continue;
        const tubes = placeCoin(current.tubes, from, to);
        const first = current.first ?? { from, to };
        if (completeCount(tubes, tubeTarget) >= target) return first;
        const key = tubeKey(tubes);
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ tubes, first });
      }
    }
  }

  return null;
}

export function getHint(state: GameState, rules?: PlayRules): Hint | null {
  if (checkWin(state)) return null;
  const step = fastestCompletion(state, locksTubes(rules));
  if (step) return { type: "move", from: step.from, to: step.to };
  if (state.history.length > 0) return { type: "undo" };
  return null;
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(rng() * (index + 1));
    const current = copy[index];
    copy[index] = copy[swapIndex]!;
    copy[swapIndex] = current!;
  }
  return copy;
}

/**
 * Scramble moves are the reverse of player moves. A destination that would
 * become complete is rejected, because the player could not pick that coin
 * back up. Taking a coin off an already complete tube is allowed here so a
 * solved board can be unsolved.
 */
function listScrambleMoves(
  tubes: readonly (readonly Coin[])[],
  previous: Move | undefined,
  target: number,
): Move[] {
  const moves: Move[] = [];
  for (let from = 0; from < tubes.length; from++) {
    const source = tubes[from];
    const coin = source?.[source.length - 1];
    if (!coin) continue;

    for (let to = 0; to < tubes.length; to++) {
      if (to === from) continue;
      const destination = tubes[to];
      if (!destination || destination.length >= TUBE_CAPACITY) continue;
      const nextValue = getTubeValue(destination) + coin.value;
      // Exactly $1.00 locks a tube, so scrambling must stay strictly under it.
      if (nextValue >= target) continue;
      if (previous && previous.from === to && previous.to === from) continue;
      moves.push({ from, to, coinId: coin.id, value: coin.value });
    }
  }
  return moves;
}

function solutionRestores(
  start: Coin[][],
  solution: Move[],
  solved: Coin[][],
  target: number,
): boolean {
  let state: GameState = {
    tubes: cloneTubes(start),
    initialTubes: cloneTubes(start),
    history: [],
    solution,
    moves: 0,
    seed: 0,
    mode: "practice",
    dateKey: null,
    target,
  };

  for (const move of solution) {
    const top = state.tubes[move.from]?.[state.tubes[move.from].length - 1];
    if (!top || top.id !== move.coinId) return false;
    const result = moveCoin(state, move.from, move.to);
    if (!result.ok) return false;
    state = result.state;
  }

  return checkWin(state) && serializeIds(state.tubes) === serializeIds(solved);
}

function tryGenerate(
  rng: () => number,
  seed: number,
  attempt: number,
  minMoves: number,
  allowComplete: boolean,
  templates: readonly Denomination[][],
  target: number,
): { tubes: Coin[][]; solution: Move[] } | null {
  const groups: Denomination[][] = [];
  for (let index = 0; index < TARGET_TUBE_COUNT; index++) {
    const template = templates[Math.floor(rng() * templates.length)];
    if (!template) return null;
    groups.push(shuffle(template, rng));
  }
  if (new Set(groups.flat()).size < 2) return null;

  let serial = 0;
  const solved: Coin[][] = groups.map((group) =>
    group.map((value) => ({
      id: `${seed.toString(16)}-${attempt}-${serial++}`,
      value,
    })),
  );
  while (solved.length < TUBE_COUNT) solved.push([]);

  const moveTarget = 18 + Math.floor(rng() * 12);
  const tubes = cloneTubes(solved);
  const scrambled: Move[] = [];
  let guard = 0;

  while (scrambled.length < moveTarget && guard < moveTarget * 40) {
    guard += 1;
    let options = listScrambleMoves(tubes, scrambled[scrambled.length - 1], target);
    const breaking = options.filter((move) => {
      const source = tubes[move.from];
      return Boolean(source && isTubeComplete(source, target));
    });
    if (breaking.length > 0) options = breaking;
    if (options.length === 0) break;

    const choice = options[Math.floor(rng() * options.length)];
    if (!choice) break;
    const coin = tubes[choice.from]?.pop();
    const destination = tubes[choice.to];
    if (!coin || !destination) break;
    destination.push(coin);
    scrambled.push({
      from: choice.from,
      to: choice.to,
      coinId: coin.id,
      value: coin.value,
    });
  }

  if (scrambled.length < minMoves) return null;
  if (tubes.flat().length !== COIN_COUNT) return null;

  const sealed = tubes.filter((tube) => isTubeComplete(tube, target)).length;
  if (!allowComplete && sealed !== 0) return null;
  if (sealed >= TARGET_TUBE_COUNT) return null;

  const solution: Move[] = [];
  for (let index = scrambled.length - 1; index >= 0; index--) {
    const move = scrambled[index];
    if (!move) continue;
    solution.push({
      from: move.to,
      to: move.from,
      coinId: move.coinId,
      value: move.value,
    });
  }

  if (!solutionRestores(tubes, solution, solved, target)) return null;
  return { tubes, solution };
}

export function generateLevel(seed: number, stake: Stake = "dollar"): { tubes: Coin[][]; solution: Move[] } {
  const normalized = seed >>> 0;
  const rules = stakeRules(stake);
  for (let attempt = 0; attempt < 80; attempt++) {
    const minMoves = attempt < 50 ? 14 : 8;
    const allowComplete = attempt >= 65;
    const rng = mulberry32((normalized + attempt * 9973) >>> 0);
    const level = tryGenerate(
      rng,
      normalized,
      attempt,
      minMoves,
      allowComplete,
      rules.templates,
      rules.target,
    );
    if (level) return level;
  }
  throw new Error(`Unable to generate a level for seed ${normalized}`);
}

export function initializeGame(options: {
  mode: GameMode;
  seed?: number;
  date?: Date;
  salt?: number;
  stake?: Stake;
}): GameState {
  const date = options.date ?? new Date();
  let seed: number;
  if (options.mode === "daily") {
    seed = (seedFromDate(date) + (options.salt ?? 0)) >>> 0;
  } else if (options.seed !== undefined) {
    seed = options.seed >>> 0;
  } else {
    seed = Math.floor(Math.random() * 0x100000000);
  }

  const rules = stakeRules(options.stake);
  const level = generateLevel(seed, options.stake);
  return {
    tubes: cloneTubes(level.tubes),
    initialTubes: cloneTubes(level.tubes),
    history: [],
    solution: level.solution.map((move) => ({ ...move })),
    moves: 0,
    seed,
    mode: options.mode,
    dateKey: options.mode === "daily" ? dateKeyFromDate(date) : null,
    target: rules.target,
  };
}
