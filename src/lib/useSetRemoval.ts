import { useCallback, useEffect, useRef, useState } from "react";
import type { PlanActions } from "@/lib/useWorkoutPlan";
import type { RoutineSlot } from "@/lib/workoutLog";

const UNDO_MS = 5000;

/** Hides a deleted set straight away, but only deletes it for good once the time to undo is over. */
export function useSetRemoval() {
  const [removed, setRemoved] = useState<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const pending = useRef<{ id: string; send: () => Promise<boolean>; timer: number } | null>(null);

  const putBack = useCallback((id: string) => setRemoved((ids) => ids.filter((x) => x !== id)), []);

  const commit = useCallback(() => {
    const item = pending.current;
    if (!item) return;
    window.clearTimeout(item.timer);
    pending.current = null;
    setCanUndo(false);
    void item.send().then((ok) => {
      if (!ok) putBack(item.id);
    });
  }, [putBack]);

  function remove(slot: RoutineSlot, id: string, deleteSet: PlanActions["deleteSet"]) {
    commit();
    setRemoved((ids) => [...ids, id]);
    setCanUndo(true);
    pending.current = { id, send: () => deleteSet(slot, id), timer: window.setTimeout(commit, UNDO_MS) };
  }

  function undo() {
    if (!pending.current) return;
    window.clearTimeout(pending.current.timer);
    putBack(pending.current.id);
    pending.current = null;
    setCanUndo(false);
  }

  useEffect(() => {
    // Leaving the page or the app ends the time to undo.
    const onHidden = () => document.visibilityState === "hidden" && commit();
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      commit();
    };
  }, [commit]);

  return { removed, canUndo, remove, undo };
}
