import { useCallback, useEffect, useState } from "react";
import { searchHint } from "@/engine/engine";
import type { GameState, Hint } from "@/engine/types";

type HintRequest = {
  board: GameState;
  lockTubes: boolean;
  result?: Hint | null;
};

export function useBoardHint(board: GameState | null, lockTubes: boolean) {
  const [request, setRequest] = useState<HintRequest | null>(null);
  const current = request?.board === board && request.lockTubes === lockTubes ? request : null;
  const pending = current !== null && current.result === undefined;
  const hint = current?.result ?? null;
  const clearHint = useCallback(() => setRequest(null), []);

  function requestHint() {
    if (board && !current) setRequest({ board, lockTubes });
  }

  useEffect(() => {
    if (!current || current.result !== undefined) return;
    const activeRequest = current;
    const search = searchHint(activeRequest.board, { lockTubes: activeRequest.lockTubes });
    let timer = setTimeout(runSlice, 0);

    function runSlice() {
      const cutoff = performance.now() + 8;
      do {
        const next = search.next();
        if (next.done) {
          setRequest((active) => active === activeRequest ? { ...activeRequest, result: next.value } : active);
          return;
        }
      } while (performance.now() < cutoff);
      timer = setTimeout(runSlice, 0);
    }

    return () => clearTimeout(timer);
  }, [current]);

  let hintText: string | null = null;
  if (pending) hintText = "Looking for a route…";
  if (hint?.type === "move") hintText = `Move the top coin from tube ${hint.from + 1} to tube ${hint.to + 1}.`;
  if (hint?.type === "undo") hintText = "This board has no solution. Undo the last move.";
  if (hint?.type === "unavailable") hintText = "Couldn't find a route from this board.";

  return { clearHint, hint, hintText, pending, requestHint };
}
