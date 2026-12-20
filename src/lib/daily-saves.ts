import type { GameState } from "@/engine/types";
import type { GameTier } from "./tiers";

type DailyRun = { state: GameState };
export type DailyArchive<Run> = Partial<Record<string, Run>>;

function archiveKey(dateKey: string, tier: GameTier): string {
  return `${dateKey}:${tier}`;
}

export function findDailyRun<Run extends DailyRun>(
  current: Run | null | undefined,
  archive: DailyArchive<Run> | undefined,
  dateKey: string,
  tier: GameTier,
): Run | null {
  return current?.state?.dateKey === dateKey ? current : archive?.[archiveKey(dateKey, tier)] ?? null;
}

export function archiveDailyRun<Run extends DailyRun>(
  archive: DailyArchive<Run> | undefined,
  run: Run | null | undefined,
  tier: GameTier,
): DailyArchive<Run> | undefined {
  if (!run?.state?.dateKey) return archive;
  const key = archiveKey(run.state.dateKey, tier);
  const next = { ...archive };
  delete next[key];
  next[key] = run;
  // Keep recent replays without growing the save file written by the game clock.
  return Object.fromEntries(Object.entries(next).slice(-12));
}
