"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { LayoutGroup } from "framer-motion";
import {
  canMove,
  checkWin,
  getHint,
  getTubeValue,
  initializeGame,
  isTubeComplete,
  moveCoin,
  rejectionFor,
  restartGame,
  undoMove,
} from "@/engine/engine";
import type { GameMode, GameState, Hint, MoveRejection } from "@/engine/types";
import { dateKeyFromDate } from "@/engine/rng";
import { formatCents, formatCoin, formatDateKey, formatDuration, formatTubeMark } from "@/lib/format";
import { loadRun, saveRun } from "@/lib/storage";
import { awardCoin, createAttemptId, useCoinStats, type CoinReward } from "@/lib/stats";
import { GAME_TIERS, tierById, type GameTier } from "@/lib/tiers";
import { useSettings } from "@/lib/settings";
import { playCoinSound } from "@/lib/sound";
import { DollarCoin } from "./DollarCoin";
import { Tube } from "./Tube";
import { SettingsButton } from "./SettingsButton";
import { VictoryOverlay } from "./VictoryOverlay";

const MOVE_LOCK_MS = 360;

function rejectionText(reason: MoveRejection, tubeNumber: number, goal: string): string {
  switch (reason) {
    case "capacity":
      return `Tube ${tubeNumber} is full.`;
    case "amount":
      return `That would go over ${goal}.`;
    case "complete":
      return `Tube ${tubeNumber} is already ${goal}.`;
    case "empty":
      return "That tube is empty.";
    default:
      return "Can't move there.";
  }
}

function canPick(state: GameState, index: number, lockTubes: boolean): boolean {
  const tube = state.tubes[index];
  if (!tube || tube.length === 0) return false;
  return lockTubes ? !isTubeComplete(tube, state.target ?? 100) : true;
}

function useClientReady(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function GameScreen({ mode }: { mode: GameMode }) {
  const ready = useClientReady();
  const [state, setState] = useState<GameState | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [clockSeed, setClockSeed] = useState(0);
  const [tier, setTier] = useState<GameTier>("dollar");
  const [bootedKey, setBootedKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [shakes, setShakes] = useState<number[]>(() => Array.from({ length: 6 }, () => 0));
  const [armRestart, setArmRestart] = useState(false);
  const [failed, setFailed] = useState(false);
  const [runId, setRunId] = useState(0);
  const [started, setStarted] = useState(false);
  const [attempt, setAttempt] = useState<{ id: string; claimed: boolean } | null>(null);
  const [justEarned, setJustEarned] = useState(false);
  const settings = useSettings();
  const stats = useCoinStats();
  const coins = stats.coins;
  const rules = { lockTubes: settings.lockTubes };
  const banked = useRef(0);
  const seededKey = useRef<string | null>(null);
  const clockEpoch = useRef(0);
  const resetTimer = useRef(false);
  const lock = useRef(false);
  const lockTimer = useRef<number | null>(null);

  const bootKey = `${mode}:${tier}`;
  if (ready && bootedKey !== bootKey) {
    const spec = tierById(tier);
    try {
      const today = dateKeyFromDate(new Date());
      const saved = loadRun(mode, today, tier);
      const start = saved?.elapsedMs ?? 0;
      const next =
        saved?.state ??
        initializeGame({ mode, date: new Date(), salt: spec.salt, stake: spec.stake });
      setClockSeed(start);
      setElapsed(start);
      setAttempt({ id: createAttemptId(), claimed: Boolean(saved && checkWin(next)) });
      setState(next);
      setFailed(false);
      setStarted(false);
      setSelected(null);
      setHint(null);
      setBanner(null);
      setArmRestart(false);
      setJustEarned(false);
    } catch {
      setState(null);
      setFailed(true);
    }
    setBootedKey(bootKey);
  }

  const booted = ready && bootedKey === bootKey;
  const spec = tierById(tier);
  const locked = coins < spec.unlock;
  const won = state ? checkWin(state) : false;
  if (won && !locked && attempt && !attempt.claimed) {
    const id = attempt.id;
    setAttempt({ id, claimed: true });
    if (mode === "daily") {
      setJustEarned(true);
      const reward: CoinReward = tier === "ten" ? "ten" : tier === "hundred" ? "hundred" : "dollar";
      queueMicrotask(() => awardCoin(id, reward));
    }
  }

  const playing = Boolean(booted && state && !won && !failed && !locked);
  const timing = playing && started;

  useEffect(() => {
    if (!booted) return;
    const epoch = clockEpoch.current;
    const key = `${mode}:${tier}`;
    if (resetTimer.current) {
      resetTimer.current = false;
      banked.current = 0;
      seededKey.current = key;
    } else if (seededKey.current !== key) {
      banked.current = clockSeed;
      seededKey.current = key;
    }
    if (!timing) return;
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setElapsed(banked.current + Date.now() - startedAt);
    }, 250);
    return () => {
      window.clearInterval(id);
      if (clockEpoch.current !== epoch) return;
      if (resetTimer.current) {
        banked.current = 0;
        return;
      }
      const next = banked.current + Date.now() - startedAt;
      banked.current = next;
      setElapsed(next);
    };
  }, [booted, timing, runId, clockSeed, mode, tier]);

  useEffect(() => {
    if (!booted || !state) return;
    saveRun(mode, { state, elapsedMs: elapsed }, tier);
  }, [booted, state, elapsed, mode, tier]);

  useEffect(() => {
    if (!hint) return;
    const id = window.setTimeout(() => setHint(null), 3600);
    return () => window.clearTimeout(id);
  }, [hint]);

  useEffect(() => {
    if (!armRestart) return;
    const id = window.setTimeout(() => setArmRestart(false), 4000);
    return () => window.clearTimeout(id);
  }, [armRestart]);

  useEffect(() => {
    return () => {
      if (lockTimer.current !== null) window.clearTimeout(lockTimer.current);
    };
  }, []);

  function holdMoves() {
    lock.current = true;
    if (lockTimer.current !== null) window.clearTimeout(lockTimer.current);
    lockTimer.current = window.setTimeout(() => {
      lock.current = false;
      lockTimer.current = null;
    }, MOVE_LOCK_MS);
  }

  function shake(index: number) {
    setShakes((current) => current.map((value, tube) => (tube === index ? value + 1 : value)));
  }

  function clearGuides() {
    setHint(null);
    setBanner(null);
    setArmRestart(false);
  }

  function selectTier(next: GameTier) {
    if (next === tier) return;
    clockEpoch.current += 1;
    seededKey.current = null;
    if (lockTimer.current !== null) window.clearTimeout(lockTimer.current);
    lock.current = false;
    setStarted(false);
    setSelected(null);
    setHint(null);
    setBanner(null);
    setArmRestart(false);
    setJustEarned(false);
    setTier(next);
  }

  function beginRun(next: GameState) {
    if (lockTimer.current !== null) window.clearTimeout(lockTimer.current);
    lock.current = false;
    resetTimer.current = true;
    banked.current = 0;
    setClockSeed(0);
    setElapsed(0);
    setRunId((value) => value + 1);
    setSelected(null);
    clearGuides();
    setAttempt({ id: createAttemptId(), claimed: false });
    setJustEarned(false);
    setStarted(true);
    setState(next);
  }

  function onStart() {
    if (!state || won || started || locked) return;
    setStarted(true);
    setBanner(null);
    setArmRestart(false);
  }

  function onTube(index: number) {
    if (!state || lock.current || won || locked) return;
    if (!started) {
      setBanner("Tap Start to begin.");
      return;
    }
    setHint(null);
    setArmRestart(false);

    if (selected === null) {
      setBanner(null);
      if (!canPick(state, index, settings.lockTubes)) {
        shake(index);
        const tube = state.tubes[index];
        setBanner(
          tube && tube.length > 0
            ? `Tube ${index + 1} is already ${formatCents(state.target ?? 100)}.`
            : "That tube is empty.",
        );
        return;
      }
      setSelected(index);
      return;
    }

    if (selected === index) {
      setSelected(null);
      setBanner(null);
      return;
    }

    if (!canMove(state, selected, index, rules)) {
      shake(index);
      const reason = rejectionFor(state, selected, index, rules);
      setBanner(reason ? rejectionText(reason, index + 1, formatCents(state.target ?? 100)) : "Can't move there.");
      return;
    }
    setBanner(null);

    const result = moveCoin(state, selected, index, rules);
    if (!result.ok) {
      shake(index);
      return;
    }
    if (settings.sound) {
      const finished = isTubeComplete(result.state.tubes[index] ?? [], state.target ?? 100);
      playCoinSound(finished ? "complete" : "move");
    }
    holdMoves();
    setSelected(null);
    setState(result.state);
  }

  function onUndo() {
    if (!state || locked || !started || lock.current || won || state.history.length === 0) return;
    clearGuides();
    holdMoves();
    setSelected(null);
    if (settings.sound) playCoinSound("move");
    setState(undoMove(state));
  }

  function onRestart() {
    if (!state || won || locked) return;
    if (!armRestart) {
      setArmRestart(true);
      setBanner(null);
      return;
    }
    beginRun(restartGame(state));
  }

  function onHint() {
    if (!state || locked || !started || lock.current || won) return;
    const next = getHint(state, rules);
    setHint(next);
    setBanner(next ? null : "No hint from here. Restart to get back on a known path.");
    setArmRestart(false);
  }

  if (!booted || !state) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-sm text-[#7d6b58]">
        <p>{failed ? "This puzzle couldn't be built." : "Shuffling coins…"}</p>
        {failed ? (
          <Link href="/" className="text-[#8c6424]">
            Home
          </Link>
        ) : null}
      </main>
    );
  }

  const goalCents = state.target ?? spec.target;
  const goalLabel = formatCents(goalCents);
  const done = state.tubes.filter((tube) => isTubeComplete(tube, goalCents)).length;
  const dateLabel = state.dateKey ? formatDateKey(state.dateKey) : null;
  const picked = selected !== null ? state.tubes[selected]?.at(-1) : undefined;
  const hintText =
    hint?.type === "undo"
      ? "Hint: undo the last move."
      : hint?.type === "move"
        ? `Hint: move tube ${hint.from + 1} to tube ${hint.to + 1}.`
        : banner;
  const waiting = !started && !won && !locked;
  const unlockText = locked ? `${spec.unlock} coins to unlock.` : null;
  const status =
    unlockText ??
    banner ??
    (waiting ? "Tap Start to begin." : picked ? `Holding ${formatCoin(picked.value)}` : hintText);

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-3 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-serif text-xl leading-none text-[#2c241c]">{spec.label}</p>
          <p className="mt-1 text-sm text-[#7d6b58]">
            {mode === "daily" ? `Daily${dateLabel ? ` · ${dateLabel}` : ""}` : "Practice"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#8c6424]">
            <span className="flex items-center gap-1.5">
              <span className="h-5 w-5" aria-hidden="true">
                <DollarCoin />
              </span>
              <span className="tabular-nums">{coins}</span>
              <span className="text-[#7d6b58]">won</span>
            </span>
            {tier !== "dollar" ? (
              <span className="flex items-center gap-1.5">
                <span className={tier === "ten" ? "h-6 w-6" : "h-7 w-7"} aria-hidden="true">
                  <DollarCoin label={tier === "ten" ? "$10" : "$100"} />
                </span>
                <span className="tabular-nums">{tier === "ten" ? stats.tens : stats.hundreds}</span>
                <span className="text-[#7d6b58]">won</span>
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center">
          <SettingsButton />
          <Link
            href="/"
            className="rounded-full px-3 py-2 text-sm text-[#7d6b58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b8893d]"
          >
            Home
          </Link>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-3 gap-1.5" role="tablist" aria-label="Game">
        {GAME_TIERS.map((item) => {
          const selectedTier = tier === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selectedTier}
              onClick={() => selectTier(item.id)}
              className={`min-h-12 rounded-2xl border px-1.5 py-2 text-center text-[11px] font-medium leading-tight ${
                selectedTier
                  ? "border-[#8c6424] bg-[#f8efd8] text-[#2c241c]"
                  : "border-[#e4d8c6] bg-white/80 text-[#7d6b58]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <section className="mt-4 grid grid-cols-4 gap-2 text-center" aria-label="Game status">
        <Stat label="Moves" value={String(state.moves)} />
        <Stat label="Time" value={formatDuration(elapsed)} />
        <Stat label="Done" value={`${done}/4`} />
        <Stat label="Goal" value={goalLabel} />
      </section>

      <p
        className={`mt-3 min-h-6 text-center text-sm ${locked ? "font-medium text-[#8c6424]" : "text-[#7d6b58]"}`}
        aria-live="polite"
      >
        {status ?? "Tap a tube to lift its top coin."}
      </p>

      <section className="mt-2 rounded-[1.8rem] bg-[#efe4d2] px-2 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
        <div className="mb-1 grid h-4 grid-cols-6 gap-1.5">
          {state.tubes.map((tube, index) => (
            <p
              key={`mark-${index}`}
              className="text-center text-[10px] font-semibold tracking-wide text-[#8c6424]"
            >
              {tube.length === 0 ? "" : formatTubeMark(getTubeValue(tube), goalCents)}
            </p>
          ))}
        </div>
        <LayoutGroup>
          <div className="grid h-[min(40dvh,320px)] grid-cols-6 items-stretch gap-1.5">
            {state.tubes.map((tube, index) => (
              <Tube
                key={index}
                index={index}
                coins={tube}
                selected={selected === index}
                hintFrom={hint?.type === "move" && hint.from === index}
                hintTo={hint?.type === "move" && hint.to === index}
                shakeSignal={shakes[index] ?? 0}
                onPress={() => onTube(index)}
                target={goalCents}
              />
            ))}
          </div>
        </LayoutGroup>
      </section>

      {waiting ? (
        <button
          type="button"
          onClick={onStart}
          className="mt-4 h-12 rounded-full bg-[#8c6424] text-sm font-medium text-[#fffaf2]"
        >
          Start
        </button>
      ) : null}

      <div className={`${waiting ? "mt-2" : "mt-4"} grid grid-cols-3 gap-2`}>
        <button
          type="button"
          onClick={onUndo}
          disabled={locked || !started || state.history.length === 0}
          className={`h-12 rounded-full border text-sm font-medium ${
            hint?.type === "undo"
              ? "border-[#b8893d] bg-[#f8efd8]"
              : "border-[#e4d8c6] bg-white/80"
          } disabled:opacity-40`}
        >
          Undo
        </button>
        <button
          type="button"
          onClick={onHint}
          disabled={locked || !started}
          className="h-12 rounded-full border border-[#e4d8c6] bg-white/80 text-sm font-medium disabled:opacity-40"
        >
          Hint
        </button>
        <button
          type="button"
          onClick={onRestart}
          disabled={locked}
          className={`h-12 rounded-full border text-sm font-medium disabled:opacity-40 ${
            armRestart ? "border-[#8c6424] bg-[#f8efd8]" : "border-[#e4d8c6] bg-white/80"
          }`}
        >
          {armRestart ? "Confirm" : "Restart"}
        </button>
      </div>

      {won ? (
        <VictoryOverlay
          mode={mode}
          moves={state.moves}
          elapsedMs={elapsed}
          dateKey={state.dateKey}
          justEarned={justEarned}
          title={spec.label}
          goalLabel={goalLabel}
          reward={tier === "ten" ? "ten" : tier === "hundred" ? "hundred" : "dollar"}
          onReplay={() => beginRun(restartGame(state))}
          onNextPractice={() =>
            beginRun(
              initializeGame({
                mode: "practice",
                seed: crypto.getRandomValues(new Uint32Array(1))[0],
                stake: spec.stake,
              }),
            )
          }
        />
      ) : null}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/55 px-2 py-2">
      <p className="text-[10px] tracking-wide text-[#7d6b58] uppercase">{label}</p>
      <p className="mt-0.5 text-base font-medium tabular-nums">{value}</p>
    </div>
  );
}
