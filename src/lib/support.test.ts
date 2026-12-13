import { describe, expect, it } from "vitest";
import { initializeGame } from "@/engine/engine";
import { formatCents, formatDateKey, formatDuration, shareMessage } from "./format";
import { claimCoin } from "./stats";
import { readRun } from "./storage";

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
      shareMessage({ mode: "daily", dateKey: "2026-11-23", moves: 1, elapsedMs: 61_000 }),
    ).toBe("Make a Dollar · Nov 23\nSolved in 1 move · 1:01");
  });
});

describe("coins won", () => {
  it("awards one coin per completed game and ignores a repeat of that attempt", () => {
    const empty = { coins: 0, tens: 0, hundreds: 0, claimed: [] };
    const first = claimCoin(empty, "attempt-a");
    expect(first).toEqual({ coins: 1, tens: 0, hundreds: 0, claimed: ["attempt-a"] });
    expect(claimCoin(first, "attempt-a")).toBe(first);
    expect(claimCoin(first, "attempt-b").coins).toBe(2);
    const ten = claimCoin(first, "attempt-c", "ten");
    expect(ten.coins).toBe(1);
    expect(ten.tens).toBe(1);
    const hundred = claimCoin(ten, "attempt-d", "hundred");
    expect(hundred.hundreds).toBe(1);
    expect(hundred.coins).toBe(1);
    expect(hundred.tens).toBe(1);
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
});
