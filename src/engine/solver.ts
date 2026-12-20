import { DENOMS, TARGET_TUBE_COUNT, type Coin } from "./types";

export type TubeMove = readonly [from: number, to: number];

// A full tube holds 20 units. One unit is the smallest coin in the tier.
const TARGET_UNITS = 20;
const COIN_UNITS = [0, ...DENOMS.map((value) => value / 5)];
const STACK_BASE = COIN_UNITS.length;
const MINIMUM_FILL = [0];
for (let gap = 1; gap <= TARGET_UNITS; gap += 1) {
  MINIMUM_FILL[gap] = Math.min(
    ...COIN_UNITS.slice(1).filter((coin) => coin <= gap).map((coin) => MINIMUM_FILL[gap - coin] + 1),
  );
}

interface SearchNode {
  stacks: number[];
  totals: number[];
  depth: number;
  key: string;
  previous: SearchNode | null;
  move: TubeMove | null;
}

interface StackCosts {
  emptying: number;
  filling: number;
  extraChanges: number;
}

function stackCosts(stack: number, total: number): StackCosts {
  let removed = 0;
  let filling = MINIMUM_FILL[TARGET_UNITS - total];
  let requiredChanges = filling;
  // A final stack keeps some bottom prefix. Ignore coin availability to get lower bounds.
  while (stack > 0) {
    total -= COIN_UNITS[stack % STACK_BASE];
    stack = Math.floor(stack / STACK_BASE);
    removed += 1;
    const inserted = MINIMUM_FILL[TARGET_UNITS - total];
    filling = Math.min(filling, inserted);
    requiredChanges = Math.min(requiredChanges, removed + inserted);
  }
  return { emptying: removed, filling, extraChanges: requiredChanges - removed };
}

function estimate(node: SearchNode, cache: Map<number, StackCosts>, lockTubes: boolean): number {
  const sealed = node.totals.filter((total) => total === TARGET_UNITS).length;
  const needed = TARGET_TUBE_COUNT - sealed;
  if (needed === 0) return 0;

  let changes = 0;
  const toFill: number[] = [];
  const fillInsteadOfEmpty: number[] = [];
  for (const [index, stack] of node.stacks.entries()) {
    if (lockTubes && node.totals[index] === TARGET_UNITS) continue;
    let costs = cache.get(stack);
    if (!costs) {
      costs = stackCosts(stack, node.totals[index]);
      cache.set(stack, costs);
    }
    changes += costs.emptying;
    toFill.push(costs.filling);
    fillInsteadOfEmpty.push(costs.extraChanges);
  }
  toFill.sort((a, b) => a - b);
  fillInsteadOfEmpty.sort((a, b) => a - b);
  let insertions = 0;
  const toComplete = lockTubes ? needed : TARGET_TUBE_COUNT;
  for (let index = 0; index < toComplete; index += 1) {
    insertions += toFill[index];
    changes += fillInsteadOfEmpty[index];
  }
  // One move can supply one removal and one insertion, and can seal at most one tube.
  return Math.max(needed, insertions, Math.ceil(changes / 2));
}

function layoutKey(stacks: number[], totals: number[], lockTubes: boolean): string {
  // Coins of equal value and permutations of whole tubes have the same legal continuations.
  return stacks
    .map((stack, i) => lockTubes && totals[i] === TARGET_UNITS ? -1 : stack)
    .sort((a, b) => a - b)
    .join(".");
}

type SearchResult =
  | { type: "solved"; moves: TubeMove[] }
  | { type: "deadlock" }
  | { type: "unavailable" };

// Even with stacks ignored, the unlocked coins must split into exact target sums.
// Cache the result by coin counts, since regular moves don't change availability.
function canPartition(stacks: number[], totals: number[], cache: Map<string, boolean>): boolean {
  const counts = COIN_UNITS.map(() => 0);
  let remaining = 0;
  for (let index = 0; index < stacks.length; index += 1) {
    if (totals[index] === TARGET_UNITS) continue;
    remaining += totals[index];
    for (let stack = stacks[index]; stack > 0; stack = Math.floor(stack / STACK_BASE)) {
      counts[stack % STACK_BASE] += 1;
    }
  }
  if (remaining <= TARGET_UNITS) return true;

  function fill(gap: number, total: number, maxDigit: number): boolean {
    if (total <= gap) return total === gap;
    if (gap === 0) return fill(TARGET_UNITS, total, COIN_UNITS.length - 1);
    const key = [gap, maxDigit, ...counts].join(".");
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let fits = false;
    for (let digit = maxDigit; digit > 0 && !fits; digit -= 1) {
      const value = COIN_UNITS[digit];
      if (counts[digit] === 0 || value > gap) continue;
      counts[digit] -= 1;
      fits = fill(gap - value, total - value, digit);
      counts[digit] += 1;
    }
    cache.set(key, fits);
    return fits;
  }

  return fill(TARGET_UNITS, remaining, COIN_UNITS.length - 1);
}

export function* searchSolution(
  tubes: readonly (readonly Coin[])[],
  target: number,
  lockTubes = true,
  maxStates = 25_000,
): Generator<void, SearchResult> {
  const stacks: number[] = [];
  const totals: number[] = [];
  for (const tube of tubes) {
    let stack = 0;
    let total = 0;
    for (const coin of tube) {
      const units = (coin.value * TARGET_UNITS) / target;
      const digit = COIN_UNITS.indexOf(units);
      if (digit <= 0) return { type: "unavailable" };
      // With at most 20 coins in a tube, the base-six encoding fits in a safe integer.
      stack = stack * STACK_BASE + digit;
      total += units;
    }
    if (total > TARGET_UNITS) return { type: "unavailable" };
    stacks.push(stack);
    totals.push(total);
  }
  if (totals.reduce((sum, total) => sum + total, 0) !== TARGET_TUBE_COUNT * TARGET_UNITS) {
    return { type: "unavailable" };
  }

  const initial: SearchNode = { stacks, totals, depth: 0, key: layoutKey(stacks, totals, lockTubes), previous: null, move: null };
  const cache = new Map<number, StackCosts>();
  const partitions = new Map<string, boolean>();
  if (lockTubes && !canPartition(stacks, totals, partitions)) return { type: "deadlock" };
  const frontier: SearchNode[][] = [];
  let priority = estimate(initial, cache, lockTubes);
  frontier[priority] = [initial];
  const seen = new Map([[initial.key, 0]]);
  let expanded = 0;

  let visited = 0;
  while (priority < frontier.length) {
    const node = frontier[priority]?.pop();
    if (!node) {
      priority += 1;
      continue;
    }
    if (++visited % 64 === 0) yield;
    if (node.depth !== seen.get(node.key)) continue;
    if (node.totals.filter((total) => total === TARGET_UNITS).length === TARGET_TUBE_COUNT) {
      const moves: TubeMove[] = [];
      for (let step: SearchNode | null = node; step?.move; step = step.previous) moves.push(step.move);
      return { type: "solved", moves: moves.reverse() };
    }
    if (expanded++ >= maxStates) return { type: "unavailable" };

    const sources = new Set<number>();
    for (const [from, source] of node.stacks.entries()) {
      if (source === 0 || (lockTubes && node.totals[from] === TARGET_UNITS) || sources.has(source)) continue;
      sources.add(source);
      const top = source % STACK_BASE;
      const value = COIN_UNITS[top];
      const destinations = new Set<number>();
      for (const [to, destination] of node.stacks.entries()) {
        if (from === to || node.totals[to] + value > TARGET_UNITS || destinations.has(destination)) continue;
        destinations.add(destination);
        const nextStacks = node.stacks.slice();
        const nextTotals = node.totals.slice();
        nextStacks[from] = (source - top) / STACK_BASE;
        nextStacks[to] = destination * STACK_BASE + top;
        nextTotals[from] -= value;
        nextTotals[to] += value;
        const key = layoutKey(nextStacks, nextTotals, lockTubes);
        const depth = node.depth + 1;
        if (depth >= (seen.get(key) ?? Infinity)) continue;
        seen.set(key, depth);
        if (lockTubes && nextTotals[to] === TARGET_UNITS && !canPartition(nextStacks, nextTotals, partitions)) continue;
        const next: SearchNode = { stacks: nextStacks, totals: nextTotals, depth, key, previous: node, move: [from, to] };
        const score = depth + estimate(next, cache, lockTubes);
        (frontier[score] ??= []).push(next);
        priority = Math.min(priority, score);
      }
    }
  }
  return { type: "deadlock" };
}

export function shortestSolution(
  tubes: readonly (readonly Coin[])[],
  target: number,
  lockTubes = true,
  maxStates = 25_000,
): TubeMove[] | null {
  const search = searchSolution(tubes, target, lockTubes, maxStates);
  let result = search.next();
  while (!result.done) result = search.next();
  return result.value.type === "solved" ? result.value.moves : null;
}
