import { describe, expect, it } from "vitest";
import { initializeGame, moveCoin } from "@/engine/engine";
import type { GameMode } from "@/engine/types";
import { EMPTY_STATS, getDailyBest, parseCoinStats, recordDailyResult, recoverDailyResults } from "./daily-results";
import { formatCents, formatDateKey, formatDuration, shareMessage, shareResult } from "./format";
import { dailyChallengeAppUrl, dailyDate, readDailyChallenge } from "./daily-challenge";
import { archiveDailyRun } from "./daily-saves";
import { readRun } from "./storage";
import { tierById } from "./tiers";

describe("display formatting", () => {
  it("formats money from integer cents", () => {
    expect(formatCents(0)).toBe("$0.00");
    expect(formatCents(5)).toBe("$0.05");
    expect(formatCents(95)).toBe("$0.95");
    expect(formatCents(100)).toBe("$1.00");
  });

  it("formats elapsed time and share text", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(75_400)).toBe("1:15");
    expect(formatDateKey("2026-11-23")).toBe("Nov 23");
    expect(
      shareMessage(shareResult({ mode: "practice", dateKey: null, tier: "dollar", moves: 1, elapsedMs: 61_000 })),
    ).toBe("Make a Dollar · Practice\nSolved in 1 move · 1:01");
  });
});

describe("daily challenge links", () => {
  it.each(["dollar", "ten", "hundred"] as const)("shares and reopens the same %s challenge", (tier) => {
    const dateKey = "2026-11-23";
    const spec = tierById(tier);
    const shared = shareResult({ mode: "daily", dateKey, tier, moves: 9, elapsedMs: 61_000 });
    const url = new URL(shared.url!);
    expect(url.origin + url.pathname).toBe("https://makeadollar.app/play/daily");
    expect([...url.searchParams.entries()]).toEqual([["date", dateKey], ["tier", tier]]);
    expect(shareMessage(shared)).toBe(
      `Make a Dollar · Daily Challenge · ${dateKey} · $${spec.target / 100}\nSolved in 9 moves · 1:01\n${url.href}`,
    );
    const challenge = readDailyChallenge(url.searchParams.get("date"), url.searchParams.get("tier"))!;
    expect(dailyChallengeAppUrl(challenge)).toBe(`makeadollar:///play/daily?date=${dateKey}&tier=${tier}`);
    const recipient = initializeGame({ mode: "daily", date: dailyDate(challenge.dateKey)!, ...tierById(challenge.tier) });
    const sender = initializeGame({ mode: "daily", date: new Date(2026, 10, 23, 9), ...spec });
    expect(recipient.tubes).toEqual(sender.tubes);
  });

  it("rejects invalid calendar dates, duplicate values and unknown tiers", () => {
    expect(dailyDate("2024-02-29")).not.toBeNull();
    expect(readDailyChallenge("2026-02-29", "ten")).toBeNull();
    expect(readDailyChallenge("2026-11-23", "other")).toBeNull();
    expect(readDailyChallenge(["2026-11-23", "2026-11-24"], "ten")).toBeNull();
  });
});

describe("daily results", () => {
  function completed(mode: GameMode = "daily", day = 23) {
    const original = initializeGame({ mode, date: new Date(2026, 10, day, 9) });
    const state = original.solution.reduce((current, move) => moveCoin(current, move.from, move.to).state, original);
    return { state, elapsedMs: 32_000 };
  }

  it("awards each date and tier once, even after restoring the saved ledger", () => {
    const run = completed();
    const first = recordDailyResult(EMPTY_STATS, run, "dollar");
    expect(first.earned).toBe(true);
    const restored = parseCoinStats(JSON.stringify(first.stats));
    expect(recordDailyResult(restored, run, "dollar")).toEqual({ stats: restored, earned: false });
    const ten = recordDailyResult(restored, run, "ten");
    const hundred = recordDailyResult(ten.stats, run, "hundred");
    const tomorrow = recordDailyResult(hundred.stats, completed("daily", 24), "dollar");
    expect([ten.earned, hundred.earned, tomorrow.earned]).toEqual([true, true, true]);
    expect(tomorrow.stats).toMatchObject({ coins: 2, tens: 1, hundreds: 1 });
  });

  it("updates fewest moves and fastest time independently and keeps both when a replay is worse", () => {
    const run = completed();
    const first = recordDailyResult(EMPTY_STATS, run, "dollar").stats;
    const fewer = recordDailyResult(first, {
      state: { ...run.state, moves: run.state.moves - 1 },
      elapsedMs: run.elapsedMs + 5000,
    }, "dollar");
    expect(fewer.earned).toBe(false);
    expect(getDailyBest(fewer.stats, run.state.dateKey, "dollar")).toEqual({
      moves: run.state.moves - 1, elapsedMs: run.elapsedMs,
    });
    const faster = recordDailyResult(fewer.stats, { ...run, elapsedMs: 8000 }, "dollar");
    expect(faster.earned).toBe(false);
    expect(getDailyBest(faster.stats, run.state.dateKey, "dollar")).toEqual({
      moves: run.state.moves - 1, elapsedMs: 8000,
    });
    expect(recordDailyResult(faster.stats, run, "dollar").stats).toBe(faster.stats);
    expect(faster.stats.coins).toBe(1);
  });

  it("preserves older balances and imports a saved victory without a second reward", () => {
    const legacy = parseCoinStats(JSON.stringify({ coins: 5, tens: 2, claimed: ["old-attempt"] }));
    const run = completed();
    const recovered = recoverDailyResults(legacy, (tier) => tier === "dollar" ? run : null);
    expect(recovered).toMatchObject({ coins: 5, tens: 2 });
    expect(getDailyBest(recovered, run.state.dateKey, "dollar")).toEqual({
      moves: run.state.moves, elapsedMs: run.elapsedMs,
    });
    expect(recordDailyResult(recovered, run, "dollar").earned).toBe(false);
    expect(recordDailyResult(recovered, completed("practice"), "dollar").stats).toBe(recovered);
  });
});

describe("saved games", () => {
  const today = "2026-11-23";
  const daily = initializeGame({ mode: "daily", date: new Date(2026, 10, 23, 9) });
  const file = JSON.stringify({
    version: 1,
    daily: { state: daily, elapsedMs: 1500 },
    practice: null,
  });

  it("restores today's daily run and ignores a stale date", () => {
    expect(readRun(file, "daily", today)?.state.tubes).toEqual(daily.tubes);
    expect(readRun(file, "daily", today)?.elapsedMs).toBe(1500);
    expect(readRun(file, "daily", "2026-11-24")).toBeNull();
  });

  it("restores a shared date separately from the current daily and other tiers", () => {
    const archived = initializeGame({ mode: "daily", date: new Date(2026, 10, 20) });
    const archive = archiveDailyRun(undefined, { state: archived, elapsedMs: 2500 }, "dollar");
    const withArchive = JSON.stringify({ ...JSON.parse(file), archive });
    expect(readRun(withArchive, "daily", today)?.elapsedMs).toBe(1500);
    expect(readRun(withArchive, "daily", archived.dateKey!)?.elapsedMs).toBe(2500);
    expect(readRun(withArchive, "daily", archived.dateKey!, "ten")).toBeNull();
  });

  it("keeps the 10 and 100 games apart from the dollar save", () => {
    const ten = initializeGame({ mode: "daily", date: new Date(2026, 10, 23, 9), salt: 10, stake: "ten" });
    const file = JSON.stringify({
      version: 1,
      daily: { state: daily, elapsedMs: 1500 },
      practice: null,
      ten: { daily: { state: ten, elapsedMs: 40 }, practice: null },
    });
    expect(readRun(file, "daily", today)?.elapsedMs).toBe(1500);
    expect(readRun(file, "daily", today, "ten")?.elapsedMs).toBe(40);
    expect(readRun(file, "daily", today, "ten")?.state.tubes).toEqual(ten.tubes);
    expect(readRun(file, "daily", today, "hundred")).toBeNull();
  });

  it("rejects malformed saves", () => {
    expect(readRun(null, "daily", today)).toBeNull();
    expect(readRun("{", "daily", today)).toBeNull();
    expect(readRun(JSON.stringify({ version: 2, daily: null, practice: null }), "daily", today)).toBeNull();
  });

  it("restores legacy and new high-tier boards while rejecting a truncated board", () => {
    const legacy = {
      ...daily,
      target: 10_000,
      tubes: daily.tubes.map((tube) => tube.map((coin) => ({ ...coin, value: coin.value * 100 }))),
      initialTubes: daily.initialTubes.map((tube) => tube.map((coin) => ({ ...coin, value: coin.value * 100 }))),
      solution: daily.solution.map((move) => ({ ...move, value: move.value * 100 })),
    };
    const advanced = initializeGame({ mode: "daily", date: new Date(2026, 10, 23), salt: 100, stake: "hundred" });
    for (const board of [legacy, advanced, { ...advanced, tubes: advanced.tubes.slice(1) }]) {
      const raw = JSON.stringify({ version: 1, hundred: { daily: { state: board, elapsedMs: 500 } } });
      const loaded = readRun(raw, "daily", today, "hundred");
      if (board === legacy || board === advanced) expect(loaded?.state.tubes).toEqual(board.tubes);
      else expect(loaded).toBeNull();
    }
  });
});
