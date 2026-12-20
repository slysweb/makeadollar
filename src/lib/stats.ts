"use client";

import { useSyncExternalStore } from "react";
import { EMPTY_STATS, parseCoinStats, recordDailyResult, recoverDailyResults, type CoinStats } from "./daily-results";
import { loadDailyRunForRecovery, type SavedRun } from "./storage";
import type { GameTier } from "./tiers";

const STORAGE_KEY = "make-a-dollar:stats";
const listeners = new Set<() => void>();
let snapshot = EMPTY_STATS;
let storedRaw: string | null | undefined;
let initialization: Promise<void> | undefined;

function refreshFromStorage(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== storedRaw) {
      storedRaw = raw;
      snapshot = parseCoinStats(raw);
    }
  } catch {
    // Keep the in-memory balance if browser storage is unavailable.
  }
}

function publish(next: CoinStats): void {
  snapshot = next;
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(STORAGE_KEY, raw);
    storedRaw = raw;
  } catch {
    // The current session can still track rewards and best results.
  }
  listeners.forEach((listener) => listener());
}

async function withStatsLock<T>(operation: () => T): Promise<T> {
  if (navigator.locks) return navigator.locks.request(STORAGE_KEY, operation);
  return operation();
}

export function initializeDailyStats(): Promise<void> {
  initialization ??= withStatsLock(() => {
    refreshFromStorage();
    const recovered = recoverDailyResults(snapshot, loadDailyRunForRecovery);
    if (recovered !== snapshot) publish(recovered);
  });
  return initialization;
}

export async function recordDailyVictory(run: SavedRun, tier: GameTier): Promise<boolean> {
  await initializeDailyStats();
  return withStatsLock(() => {
    refreshFromStorage();
    const result = recordDailyResult(snapshot, run, tier);
    if (result.stats !== snapshot) publish(result.stats);
    return result.earned;
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY || event.key === null) {
      refreshFromStorage();
      listener();
    }
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): CoinStats {
  if (storedRaw === undefined) refreshFromStorage();
  return snapshot;
}

export function useCoinStats(): CoinStats {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_STATS);
}
