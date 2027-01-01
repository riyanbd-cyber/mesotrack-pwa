/** "auto" follows the phone or computer. */
export type ThemeChoice = "auto" | "light" | "dark";

const KEY = "mesotrack_theme";
const PAGE = { light: "#f5f7f4", dark: "#0b0f0d" };
const CHANGED = "mesotrack-theme";

/** Runs before the first paint, so the wrong colours never show. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.setAttribute("data-theme",t)})()`;

export function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : "auto";
  } catch {
    return "auto";
  }
}

export function applyTheme() {
  const choice = readChoice();
  const theme = choice !== "auto" ? choice : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", theme);
  // The colour of the browser's own bar.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", PAGE[theme]));
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

/** Calls back when the choice changes, here or in another tab, or when the phone switches. */
export function onThemeChange(callback: () => void) {
  const device = matchMedia("(prefers-color-scheme: light)");
  window.addEventListener(CHANGED, callback);
  window.addEventListener("storage", callback);
  device.addEventListener("change", callback);
  return () => {
    window.removeEventListener(CHANGED, callback);
    window.removeEventListener("storage", callback);
    device.removeEventListener("change", callback);
  };
}
