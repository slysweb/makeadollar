import { dateKeyFromDate, mulberry32, seedFromDate } from "./rng";
import { HUNDRED_LEVELS, TEN_LEVELS } from "./advanced-levels";
import { searchSolution } from "./solver";
import {
  COIN_COUNT,
  TARGET_CENTS,
  TARGET_TUBE_COUNT,
  TUBE_CAPACITY,
  TUBE_COUNT,
  isAdvancedBoardSize,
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

export type Stake = "dollar" | "ten" | "hundred";

function goal(state: { target?: number }): number {
  return state.target ?? TARGET_CENTS;
}

function stakeTarget(stake: Stake = "dollar"): number {
  if (stake === "ten") return 1000;
  if (stake === "hundred") return 10_000;
  return TARGET_CENTS;
}

export function minimumMoveCount(state: GameState): number | null {
  return isAdvancedBoardSize(state.target, state.initialTubes.length, state.initialTubes.flat().length) && state.solution.length > 0
    ? state.solution.length
    : null;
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

export function* searchHint(state: GameState, rules?: PlayRules): Generator<void, Hint | null> {
  if (checkWin(state)) return null;
  const target = goal(state);
  const lockTubes = locksTubes(rules);
  const plan = state.solution.slice(state.history.length);
  if (plan.length > 0) {
    let tubes = state.tubes;
    // Check the whole suffix against the actual stacks, including resumed games.
    for (const move of plan) {
      if (tubes[move.from]?.at(-1)?.id !== move.coinId ||
        !canPlace(tubes, move.from, move.to, lockTubes, target)) break;
      tubes = placeCoin(tubes, move.from, move.to);
    }
    if (checkWin({ ...state, tubes })) {
      return { type: "move", from: plan[0].from, to: plan[0].to };
    }
  }

  const result = yield* searchSolution(state.tubes, target, lockTubes, 150_000);
  if (result.type === "solved") {
    const [next] = result.moves;
    return next ? { type: "move", from: next[0], to: next[1] } : null;
  }
  if (result.type === "deadlock" && state.history.length > 0) return { type: "undo" };
  return { type: "unavailable" };
}

export function getHint(state: GameState, rules?: PlayRules): Hint | null {
  const search = searchHint(state, rules);
  let result = search.next();
  while (!result.done) result = search.next();
  return result.value;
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
  if (stake !== "dollar") {
    return generateAdvancedLevel(normalized, stake);
  }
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
      GROUP_TEMPLATES,
      TARGET_CENTS,
    );
    if (level) return level;
  }
  throw new Error(`Unable to generate a level for seed ${normalized}`);
}

function generateAdvancedLevel(seed: number, stake: Exclude<Stake, "dollar">): { tubes: Coin[][]; solution: Move[] } {
  const layouts = stake === "ten" ? TEN_LEVELS : HUNDRED_LEVELS;
  const rng = mulberry32(seed);
  const layout = layouts[Math.floor(rng() * layouts.length)];
  const positions = shuffle(layout.tubes.map((_, index) => index), rng);
  const scale = stakeTarget(stake) / TARGET_CENTS;
  const tubes: Coin[][] = layout.tubes.map(() => []);
  let serial = 0;
  layout.tubes.forEach((tube, index) => {
    tubes[positions[index]] = tube.map((value) => ({
      id: `${seed.toString(16)}-${stake}-${serial++}`,
      value: (value * scale) as Denomination,
    }));
  });

  const working = tubes.map((tube) => tube.slice());
  const solution = layout.solution.map(([source, destination]) => {
    const from = positions[source];
    const to = positions[destination];
    const coin = working[from].pop()!;
    working[to].push(coin);
    return { from, to, coinId: coin.id, value: coin.value };
  });
  return { tubes, solution };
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
    target: stakeTarget(options.stake),
  };
}
