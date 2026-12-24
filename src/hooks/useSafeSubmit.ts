"use client";

import { useCallback, useRef, useState } from "react";

export function useSafeSubmit<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>
) {
  const lockRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (lockRef.current) return undefined;
      lockRef.current = true;
      setPending(true);
      setStatus("idle");
      setMessage(null);
      try {
        const res = await fn(...args);
        setStatus("saved");
        setMessage("Saved.");
        return res;
      } catch (err) {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Try again.");
        return undefined;
      } finally {
        lockRef.current = false;
        setPending(false);
      }
    },
    [fn]
  );

  return { run, pending, status, message };
}
