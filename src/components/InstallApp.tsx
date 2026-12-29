"use client";

import { useState } from "react";
import { install, useInstallWay } from "@/lib/install";

const HIDE_KEY = "mesotrack_install_hidden";

/** Offers to put the app on the home screen. Shows nothing when it's already there or the browser can't. */
export default function InstallApp({ className = "", canHide = false }: { className?: string; canHide?: boolean }) {
  const way = useInstallWay();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (!way || hidden || (canHide && localStorage.getItem(HIDE_KEY))) return null;

  function hide() {
    setHidden(true);
    try {
      localStorage.setItem(HIDE_KEY, "1");
    } catch {}
  }

  return (
    <section aria-label="Install the app" className={`rounded-2xl bg-panel px-5 py-4 ${className}`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Install the app</p>
          <p className="mt-0.5 text-xs text-muted">Open it from your home screen, full screen.</p>
        </div>
        <button
          type="button"
          aria-expanded={way === "ios" ? open : undefined}
          onClick={() => (way === "ios" ? setOpen(!open) : void install())}
          className="shrink-0 cursor-pointer rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-ink"
        >
          {way === "ios" ? "Show me" : "Install"}
        </button>
      </div>
      {open && way === "ios" && (
        <ol className="mt-4 list-decimal space-y-1.5 border-t border-line pl-5 pt-4 text-sm text-muted">
          <li>Tap the Share button, the square with an arrow pointing up.</li>
          <li>Scroll down and tap <span className="text-fg">Add to Home Screen</span>.</li>
          <li>Tap <span className="text-fg">Add</span>.</li>
        </ol>
      )}
      {canHide && (
        <button type="button" onClick={hide} className="mt-2 cursor-pointer py-1 text-xs text-muted hover:text-fg">Not now</button>
      )}
    </section>
  );
}
