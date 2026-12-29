import { useCallback, useEffect, useState } from "react";

/** Loads something when the page opens. `load` must keep the same identity (useCallback or module level). */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});

  const reload = useCallback(async () => {
    try {
      const data = await load();
      setState({ data });
    } catch (e) {
      const error = e instanceof Error ? e.message : "Something went wrong.";
      setState((s) => ({ ...s, error }));
    }
  }, [load]);

  useEffect(() => {
    // Only touches state after a network response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  return { ...state, reload };
}
