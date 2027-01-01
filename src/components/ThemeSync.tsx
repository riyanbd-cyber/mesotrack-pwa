"use client";

import { useEffect } from "react";
import { applyTheme, onThemeChange } from "@/lib/theme";

/** Keeps the colours right while the site is open. */
export default function ThemeSync() {
  useEffect(() => {
    applyTheme();
    return onThemeChange(applyTheme);
  }, []);
  return null;
}
