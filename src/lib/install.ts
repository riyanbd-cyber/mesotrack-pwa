import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };
/** button: the browser can install it now. ios: only by hand, from the Share menu. */
export type InstallWay = "button" | "ios" | null;

let waiting: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((fn) => fn());

// The browser offers this once, soon after the page opens, so listen from the start.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    waiting = e as InstallEvent;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    waiting = null;
    changed();
  });
}

function way(): InstallWay {
  if (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return null;
  if (waiting) return "button";
  // iPads say they are Macs, but Macs have no touch screen.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return ios ? "ios" : null;
}

export const useInstallWay = () =>
  useSyncExternalStore((fn) => (listeners.add(fn), () => void listeners.delete(fn)), way, () => null);

export async function install() {
  const event = waiting;
  // Each offer works only once.
  waiting = null;
  await event?.prompt();
  changed();
}
