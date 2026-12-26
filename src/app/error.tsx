"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Hook Sentry.captureException(error) here once @sentry/nextjs is installed
    console.error("Meso & Diet boundary error:", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Something went off-script</h1>
      <p className="text-sm text-[#34d399]">
        Your saved data is safe. Retry the view or head back to your dashboard.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-[#050706] px-4 py-2 text-sm font-medium text-[#050706]"
        >
          Try again
        </button>
        <a
          href="/app/diet"
          className="rounded-lg border border-emerald-500/35 px-4 py-2 text-sm font-medium"
        >
          Dashboard
        </a>
      </div>
    </main>
  );
}
