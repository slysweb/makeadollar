"use client";

import { useSyncExternalStore } from "react";

export type CoinReward = "dollar" | "ten" | "hundred";

export type CoinStats = {
  coins: number;
  tens: number;
  hundreds: number;
  claimed: string[];
};

const STORAGE_KEY = "make-a-dollar:stats";
const EMPTY: CoinStats = { coins: 0, tens: 0, hundreds: 0, claimed: [] };

function countOf(value: unknown): number {
  return typeof value === "number" && value >= 0 ? Math.floor(value) : 0;
}

const listeners = new Set<() => void>();
let snapshot: CoinStats = EMPTY;
let loaded = false;

export function claimCoin(stats: CoinStats, attemptId: string, reward: CoinReward = "dollar"): CoinStats {
  if (!attemptId || stats.claimed.includes(attemptId)) return stats;
  return {
    coins: (stats.coins ?? 0) + (reward === "dollar" ? 1 : 0),
    tens: (stats.tens ?? 0) + (reward === "ten" ? 1 : 0),
    hundreds: (stats.hundreds ?? 0) + (reward === "hundred" ? 1 : 0),
    claimed: [...stats.claimed, attemptId].slice(-200),
  };
}

function readStored(): CoinStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<CoinStats>;
    const claimed = Array.isArray(parsed.claimed)
      ? parsed.claimed.filter((id): id is string => typeof id === "string" && id.length > 0).slice(-200)
      : [];
    return {
      coins: countOf(parsed.coins),
      tens: countOf(parsed.tens),
      hundreds: countOf(parsed.hundreds),
      claimed,
    };
  } catch {
    return EMPTY;
  }
}

function ensureLoaded(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  snapshot = readStored();
}

function publish(next: CoinStats): void {
  snapshot = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // The count still updates for this visit when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  ensureLoaded();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): CoinStats {
  ensureLoaded();
  return snapshot;
}

export function awardCoin(attemptId: string, reward: CoinReward = "dollar"): void {
  ensureLoaded();
  const next = claimCoin(snapshot, attemptId, reward);
  if (next === snapshot) return;
  publish(next);
}

export function useCoins(): number {
  return useSyncExternalStore(subscribe, () => getSnapshot().coins, () => 0);
}

export function useCoinStats(): CoinStats {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

export function createAttemptId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
