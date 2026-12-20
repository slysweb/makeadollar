import { describe, expect, it } from "vitest";
import {
  canMove,
  checkWin,
  generateLevel,
  getHint,
  getTubeValue,
  initializeGame,
  isTubeComplete,
  minimumMoveCount,
  moveCoin,
  restartGame,
  undoMove,
} from "./engine";
import { HUNDRED_LEVELS, TEN_LEVELS } from "./advanced-levels";
import { dateKeyFromDate, seedFromDate } from "./rng";
import { searchSolution, shortestSolution } from "./solver";
import { TUTORIAL_STEPS, tutorialAfterTap } from "./tutorial";
import {
  DENOMS,
  HUNDRED_DENOMS,
  TARGET_CENTS,
  TEN_DENOMS,
  TUBE_CAPACITY,
  TUBE_COUNT,
  type Coin,
  type Denomination,
  type GameState,
} from "./types";

const TEMPLATES = new Set(["5,20,25,50", "10,20,20,50", "25,25,25,25"]);

describe("two-step tutorial", () => {
  it("requires lifting the quarter before placing it in the 75¢ tube", () => {
    expect(TUTORIAL_STEPS.lift.tubes.map(getTubeValue)).toEqual([25, 75]);
    expect(tutorialAfterTap("lift", 1)).toBe("lift");
    const lifted = tutorialAfterTap("lift", 0);
    expect(lifted).toBe("place");
    expect(TUTORIAL_STEPS[lifted].selected).toBe(0);
    expect(tutorialAfterTap(lifted, 0)).toBe("place");

    const completed = tutorialAfterTap(lifted, 1);
    expect(completed).toBe("complete");
    expect(TUTORIAL_STEPS[completed].tubes.map(getTubeValue)).toEqual([0, 100]);
    expect(isTubeComplete(TUTORIAL_STEPS[completed].tubes[1])).toBe(true);
    expect(tutorialAfterTap(completed, 1)).toBe("complete");
  });
});

function coin(id: string, value: Denomination): Coin {
  return { id, value };
}

function stateFrom(rows: Denomination[][]): GameState {
  let serial = 0;
  const tubes = rows.map((row) => row.map((value) => coin(`c${serial++}`, value)));
  return {
    tubes,
    initialTubes: tubes.map((tube) => tube.map((entry) => ({ ...entry }))),
    history: [],
    solution: [],
    moves: 0,
    seed: 1,
    mode: "practice",
    dateKey: null,
  };
}

describe("hints from the current board", () => {
  function followHints(state: GameState, lockTubes: boolean) {
    const rules = { lockTubes };
    for (let step = 0; step < 40 && !checkWin(state); step += 1) {
      const hint = getHint(state, rules);
      if (hint?.type !== "move") throw new Error(`Expected a move, got ${hint?.type}`);
      const move = moveCoin(state, hint.from, hint.to, rules);
      if (!move.ok) throw new Error(`Illegal hint: ${move.reason}`);
      state = move.state;
    }
    expect(checkWin(state)).toBe(true);
  }

  it.each([
    { stake: "ten", salt: 10, detours: [[0, 5], [4, 1]], next: { from: 5, to: 3 } },
    { stake: "hundred", salt: 100, detours: [[1, 0]], next: { from: 4, to: 3 } },
  ] as const)("replans after a legal detour in the $stake daily", ({ stake, salt, detours, next }) => {
    const start = initializeGame({ mode: "daily", stake, salt, date: new Date(2026, 11, 20) });
    let position = start;
    for (const [from, to] of detours) {
      const detour = moveCoin(position, from, to);
      if (!detour.ok) throw new Error(`Illegal detour: ${detour.reason}`);
      position = detour.state;
    }
    expect(start.solution[detours.length]).not.toMatchObject(next);
    expect(getHint(position)).toEqual({ type: "move", ...next });
    followHints(position, true);
    followHints(position, false);
  });

  it.each([
    {
      target: 1000, from: 4, to: 5,
      rows: [[5,50,5], [10,50], [10,50], [10,50], [10,50,5], [10,10,10,10,10,20,20,5]],
    },
    {
      target: 10_000, from: 4, to: 1,
      rows: [[10,10,10,10,10,25,25], [10,10,10,20,20,25], [10,50,5], [5,10,50], [5,5,10,50,5]],
    },
  ])("recognizes a locked $target-cent deadlock even when moves remain", ({ target, from, to, rows }) => {
    const start = { ...stateFrom(rows.map((row) => row.map((value) => value * target / 100 as Denomination))), target };
    const trap = moveCoin(start, from, to);
    if (!trap.ok) throw new Error(`Illegal move into fixture: ${trap.reason}`);
    expect(trap.state.tubes.some((_, a) => trap.state.tubes.some((_, b) => canMove(trap.state, a, b)))).toBe(true);
    expect(getHint(trap.state)).toEqual({ type: "undo" });
    followHints(undoMove(trap.state), true);
    followHints(trap.state, false);
  });

  it("keeps search budget exhaustion separate from a deadlock", () => {
    const state = initializeGame({ mode: "practice", stake: "hundred", seed: 1 });
    expect(searchSolution(state.tubes, state.target!, true, 0).next()).toEqual({
      done: true,
      value: { type: "unavailable" },
    });
  });
});

function multiset(state: GameState): string {
  return state.tubes
    .flat()
    .map((entry) => entry.value)
    .sort((a, b) => a - b)
    .join(",");
}

function templateKey(tube: Coin[]): string {
  return tube
    .map((entry) => entry.value)
    .slice()
    .sort((a, b) => a - b)
    .join(",");
}

describe("tube rules", () => {
  it("sums coins in integer cents", () => {
    expect(getTubeValue([])).toBe(0);
    expect(getTubeValue([coin("a", 25), coin("b", 50), coin("c", 20)])).toBe(95);
  });

  it("locks a tube once its coins total exactly 100 cents", () => {
    expect(isTubeComplete([coin("a", 25), coin("b", 25), coin("c", 25), coin("d", 25)])).toBe(
      true,
    );
    expect(isTubeComplete([coin("a", 50), coin("b", 25), coin("c", 25)])).toBe(true);
    expect(isTubeComplete([coin("a", 50), coin("b", 50)])).toBe(true);
    expect(isTubeComplete([coin("a", 5), coin("b", 5), coin("c", 5), coin("d", 5)])).toBe(false);
    expect(isTubeComplete([])).toBe(false);
  });

  it("knows every 4-coin combination that totals a dollar", () => {
    const found = new Set<string>();
    for (const a of DENOMS) {
      for (const b of DENOMS) {
        for (const c of DENOMS) {
          for (const d of DENOMS) {
            if (a + b + c + d === TARGET_CENTS) {
              found.add([a, b, c, d].sort((left, right) => left - right).join(","));
            }
          }
        }
      }
    }
    expect([...found].sort()).toEqual([...TEMPLATES].sort());
  });
});

describe("movement", () => {
  const board = stateFrom([
    [25, 25, 25],
    [25],
    [50, 25, 20],
    [5],
    [10, 20, 20, 50],
    [],
  ]);

  it("allows a move that lands exactly on 100 cents and then locks the tube", () => {
    expect(canMove(board, 1, 0)).toBe(true);
    const moved = moveCoin(board, 1, 0);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(isTubeComplete(moved.state.tubes[0]!)).toBe(true);
    expect(getTubeValue(moved.state.tubes[0]!)).toBe(100);
    expect(moved.state.moves).toBe(1);
    expect(canMove(moved.state, 0, 5)).toBe(false);
    expect(moveCoin(moved.state, 5, 0).ok).toBe(false);

    const undone = undoMove(moved.state);
    expect(undone.tubes).toEqual(board.tubes);
    expect(undone.moves).toBe(0);
    expect(undone.history).toEqual([]);
    expect(isTubeComplete(undone.tubes[0]!)).toBe(false);
  });

  it("rejects moves that exceed 100 cents or touch a locked tube", () => {
    expect(moveCoin(board, 1, 2)).toMatchObject({ ok: false, reason: "amount" });
    expect(canMove(board, 3, 2)).toBe(true);
    expect(moveCoin(board, 1, 4)).toMatchObject({ ok: false, reason: "complete" });
    expect(moveCoin(board, 4, 5)).toMatchObject({ ok: false, reason: "complete" });
    expect(moveCoin(board, 5, 1)).toMatchObject({ ok: false, reason: "empty" });
    expect(moveCoin(board, 1, 1)).toMatchObject({ ok: false, reason: "same-tube" });

    const stack = stateFrom([[5, 5, 5, 10], [25], [], [], [], []]);
    expect(isTubeComplete(stack.tubes[0]!)).toBe(false);
    const added = moveCoin(stack, 1, 0);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.state.tubes[0]).toHaveLength(5);
    expect(getTubeValue(added.state.tubes[0]!)).toBe(50);
  });

  it("seals a dollar of any length, including a fifth coin on a 95-cent tube", () => {
    const pictured = stateFrom([
      [20, 20, 50, 10],
      [50, 5, 25, 20],
      [25, 25, 50],
      [50, 20, 20, 5],
      [],
      [5],
    ]);

    expect(isTubeComplete(pictured.tubes[2]!)).toBe(true);
    expect(getTubeValue(pictured.tubes[3]!)).toBe(95);
    const placed = moveCoin(pictured, 5, 3);
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    expect(placed.state.tubes[3]).toHaveLength(5);
    expect(isTubeComplete(placed.state.tubes[3]!)).toBe(true);
    expect(canMove(placed.state, 3, 4)).toBe(false);
    expect(moveCoin(pictured, 5, 2)).toMatchObject({ ok: false, reason: "complete" });
  });

  it("does not mutate the previous state", () => {
    const before = JSON.stringify(board.tubes);
    const result = moveCoin(board, 1, 5);
    expect(result.ok).toBe(true);
    expect(JSON.stringify(board.tubes)).toBe(before);
    expect(moveCoin(board, 1, 1).state).toBe(board);
  });

  it("restores the full board on undo and restart", () => {
    const first = moveCoin(board, 1, 5);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = moveCoin(first.state, 3, 5);
    expect(second.ok).toBe(true);
    if (!second.ok) return;

    const once = undoMove(second.state);
    expect(once.moves).toBe(1);
    expect(once.tubes).toEqual(first.state.tubes);
    const twice = undoMove(once);
    expect(twice.tubes).toEqual(board.tubes);
    expect(undoMove(twice)).toBe(twice);

    const restarted = restartGame(second.state);
    expect(restarted.tubes).toEqual(board.initialTubes);
    expect(restarted.moves).toBe(0);
    expect(restarted.history).toEqual([]);
    expect(restarted.solution).toBe(second.state.solution);
  });
});

describe("level generation", () => {
  const fixedDate = new Date(2026, 10, 23, 21, 5);

  it("verifies every advanced layout and its shortest solution", () => {
    for (const spec of [
      { layouts: TEN_LEVELS, tubes: 6, coins: 20, minHeight: 6, minMoves: 8, maxMoves: 9 },
      { layouts: HUNDRED_LEVELS, tubes: 5, coins: 24, minHeight: 7, minMoves: 10, maxMoves: 11 },
    ]) {
      for (const layout of spec.layouts) {
        const state = stateFrom(layout.tubes.map((tube) => [...tube]));
        expect(state.tubes).toHaveLength(spec.tubes);
        expect(state.tubes.flat()).toHaveLength(spec.coins);
        expect(state.tubes.every((tube) => getTubeValue(tube) < TARGET_CENTS)).toBe(true);
        expect(Math.max(...state.tubes.map((tube) => tube.length))).toBeGreaterThanOrEqual(spec.minHeight);
        if (spec.tubes === 5) expect(state.tubes.every((tube) => tube.length > 0)).toBe(true);
        expect(layout.solution.length).toBeGreaterThanOrEqual(spec.minMoves);
        expect(layout.solution.length).toBeLessThanOrEqual(spec.maxMoves);
        expect(shortestSolution(state.tubes, TARGET_CENTS)?.length).toBe(layout.solution.length);
        let cursor = state;
        for (const [from, to] of layout.solution) {
          const moved = moveCoin(cursor, from, to);
          expect(moved.ok).toBe(true);
          cursor = moved.state;
        }
        expect(checkWin(cursor)).toBe(true);
      }
    }
  });

  it("keeps daily and practice permutations solvable in both advanced tiers", () => {
    for (const stake of ["ten", "hundred"] as const) {
      for (let seed = 0; seed < 128; seed += 1) {
        for (const mode of ["daily", "practice"] as const) {
          const state = initializeGame({ stake, mode, seed, date: new Date(2026, 0, seed + 1) });
          expect(minimumMoveCount(state)).toBe(state.solution.length);
          let cursor = state;
          for (const move of state.solution) {
            expect(getHint(cursor)).toEqual({ type: "move", from: move.from, to: move.to });
            expect(cursor.tubes[move.from].at(-1)?.id).toBe(move.coinId);
            const moved = moveCoin(cursor, move.from, move.to);
            expect(moved.ok).toBe(true);
            cursor = moved.state;
          }
          expect(checkWin(cursor)).toBe(true);
        }
      }
    }
  });

  it("builds a deterministic daily puzzle from the local calendar date", () => {
    expect(dateKeyFromDate(fixedDate)).toBe("2026-11-23");
    expect(seedFromDate(fixedDate)).toBe(seedFromDate(new Date(2026, 10, 23, 8)));
    expect(seedFromDate(new Date(2026, 10, 24))).not.toBe(seedFromDate(fixedDate));

    const morning = initializeGame({ mode: "daily", date: new Date(2026, 10, 23, 1) });
    const evening = initializeGame({ mode: "daily", date: new Date(2026, 10, 23, 22) });
    expect(morning.seed).toBe(evening.seed);
    expect(morning.dateKey).toBe("2026-11-23");
    expect(morning.tubes).toEqual(evening.tubes);
    expect(morning.solution).toEqual(evening.solution);

    const ten = initializeGame({ mode: "daily", date: fixedDate, salt: 10 });
    const hundred = initializeGame({ mode: "daily", date: fixedDate, salt: 100 });
    expect(ten.dateKey).toBe(morning.dateKey);
    expect(ten.tubes).not.toEqual(morning.tubes);
    expect(hundred.tubes).not.toEqual(morning.tubes);
    expect(hundred.tubes).not.toEqual(ten.tubes);

    const tenDollar = initializeGame({ mode: "practice", seed: 4, stake: "ten" });
    expect(tenDollar.target).toBe(1000);
    expect(tenDollar.tubes.flat().reduce((sum, entry) => sum + entry.value, 0)).toBe(4000);
    for (const entry of tenDollar.tubes.flat()) expect(TEN_DENOMS).toContain(entry.value);
    let tenCursor = tenDollar;
    for (const move of tenDollar.solution) {
      const result = moveCoin(tenCursor, move.from, move.to);
      expect(result.ok).toBe(true);
      if (result.ok) tenCursor = result.state;
    }
    expect(checkWin(tenCursor)).toBe(true);
    expect(isTubeComplete([coin("a", 250), coin("b", 250), coin("c", 250), coin("d", 250)], 1000)).toBe(
      true,
    );

    const hundredDollar = initializeGame({ mode: "practice", seed: 4, stake: "hundred" });
    expect(hundredDollar.target).toBe(10_000);
    expect(hundredDollar.tubes.flat().reduce((sum, entry) => sum + entry.value, 0)).toBe(40_000);
    for (const entry of hundredDollar.tubes.flat()) expect(HUNDRED_DENOMS).toContain(entry.value);
    let hundredCursor = hundredDollar;
    for (const move of hundredDollar.solution) {
      const result = moveCoin(hundredCursor, move.from, move.to);
      expect(result.ok).toBe(true);
      if (result.ok) hundredCursor = result.state;
    }
    expect(checkWin(hundredCursor)).toBe(true);
    expect(
      isTubeComplete([coin("a", 2500), coin("b", 2500), coin("c", 2500), coin("d", 2500)], 10_000),
    ).toBe(true);

    const practice = initializeGame({ mode: "practice", seed: morning.seed, date: fixedDate });
    expect(practice.dateKey).toBeNull();
    expect(practice.mode).toBe("practice");
  });

  it("deals 16 coins across 6 tubes and keeps a guaranteed solution", () => {
    const layouts = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const level = generateLevel(seed);
      const state = initializeGame({ mode: "practice", seed });
      layouts.add(state.tubes.map((tube) => tube.map((entry) => entry.value).join(".")).join("|"));

      expect(level.tubes).toHaveLength(TUBE_COUNT);
      expect(level.tubes.flat()).toHaveLength(16);
      expect(level.solution.length).toBeGreaterThanOrEqual(8);
      expect(checkWin(state)).toBe(false);
      expect(state.tubes.some((tube) => isTubeComplete(tube))).toBe(false);
      for (const entry of state.tubes.flat()) {
        expect(DENOMS).toContain(entry.value);
      }

      let cursor = state;
      for (const move of state.solution) {
        expect(canMove(cursor, move.from, move.to)).toBe(true);
        const top = cursor.tubes[move.from]?.at(-1);
        expect(top?.id).toBe(move.coinId);
        const result = moveCoin(cursor, move.from, move.to);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        cursor = result.state;
      }

      expect(checkWin(cursor)).toBe(true);
      expect(cursor.tubes.filter((tube) => isTubeComplete(tube))).toHaveLength(4);
      expect(cursor.moves).toBe(state.solution.length);
      expect(multiset(cursor)).toBe(multiset(state));
      for (const tube of cursor.tubes) {
        if (tube.length === 0) continue;
        expect(tube).toHaveLength(TUBE_CAPACITY);
        expect(templateKey(tube)).toMatch(/^(5,20,25,50|10,20,20,50|25,25,25,25)$/);
      }

      const hint = getHint(state);
      expect(hint?.type).toBe("move");
      if (hint?.type === "move") expect(canMove(state, hint.from, hint.to)).toBe(true);
    }
    expect(layouts.size).toBeGreaterThan(8);
  });

  it("lets a coin leave a dollar tube when locking is off", () => {
    const board = stateFrom([[25, 25, 25, 25], [5], [], [], [], []]);
    expect(isTubeComplete(board.tubes[0]!)).toBe(true);
    expect(moveCoin(board, 0, 2)).toMatchObject({ ok: false, reason: "complete" });
    expect(moveCoin(board, 1, 0, { lockTubes: false })).toMatchObject({
      ok: false,
      reason: "complete",
    });

    const opened = moveCoin(board, 0, 2, { lockTubes: false });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.state.tubes[0]).toHaveLength(3);
    expect(isTubeComplete(opened.state.tubes[0]!)).toBe(false);
    expect(getTubeValue(opened.state.tubes[2]!)).toBe(25);
  });

  it("hints a one-move dollar instead of an undo", () => {
    const pictured = stateFrom([
      [],
      [5, 25, 50],
      [25, 25, 25],
      [20, 25, 25],
      [25, 50],
      [20, 20, 50, 5, 5],
    ]);
    pictured.history.push({ from: 0, to: 1, coinId: "past", value: 5 });

    const hint = getHint(pictured);
    expect(hint?.type).toBe("move");
    if (!hint || hint.type !== "move") return;
    const result = moveCoin(pictured, hint.from, hint.to);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.tubes.filter((tube) => isTubeComplete(tube))).toHaveLength(2);
  });

  it("finishes generated dollar boards by following hints", () => {
    for (const seed of [1, 2, 3, 7, 11, 19]) {
      let state = initializeGame({ mode: "practice", seed });
      let guard = 0;
      let sealed = 0;
      while (!checkWin(state) && guard < 80) {
        const hint = getHint(state);
        expect(hint?.type).toBe("move");
        if (!hint || hint.type !== "move") return;
        const result = moveCoin(state, hint.from, hint.to);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        state = result.state;
        const now = state.tubes.filter((tube) => isTubeComplete(tube)).length;
        if (now > sealed) sealed = now;
        guard += 1;
      }
      expect(checkWin(state)).toBe(true);
      expect(getHint(state)).toBeNull();
    }
  });
});
