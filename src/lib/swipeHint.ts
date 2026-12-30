import { useState } from "react";

const KEY = "mesotrack_swipe_hint";
const SHOWS = 5;

/** They know how to swipe now, so stop showing them. */
export function swipeLearned() {
  try {
    localStorage.setItem(KEY, String(SHOWS));
  } catch {}
}

/** True on touch screens for the first few visits, or until the first swipe. Browser only. */
export function useSwipeHint(): boolean {
  const [show] = useState(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return false;
    const seen = Number(localStorage.getItem(KEY)) || 0;
    if (seen >= SHOWS) return false;
    try {
      localStorage.setItem(KEY, String(seen + 1));
    } catch {}
    return true;
  });
  return show;
}
