"use client";

import { useSyncExternalStore } from "react";

export type Settings = {
  lockTubes: boolean;
  sound: boolean;
};

const STORAGE_KEY = "make-a-dollar:settings";

export const DEFAULT_SETTINGS: Settings = {
  lockTubes: true,
  sound: true,
};

const listeners = new Set<() => void>();
let snapshot: Settings = DEFAULT_SETTINGS;
let loaded = false;

function readStored(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      lockTubes: parsed.lockTubes !== false,
      sound: parsed.sound !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function ensureLoaded(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  snapshot = readStored();
}

function subscribe(listener: () => void): () => void {
  ensureLoaded();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Settings {
  ensureLoaded();
  return snapshot;
}

export function updateSettings(patch: Partial<Settings>): void {
  ensureLoaded();
  snapshot = { ...snapshot, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // The toggle still applies for this visit when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_SETTINGS);
}
