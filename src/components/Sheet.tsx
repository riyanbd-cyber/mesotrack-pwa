"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A panel over the page: full screen on phones, a box in the middle on computers. Escape closes it. */
export default function Sheet({ title, top, children, bottom, onClose }: {
  title: string;
  /** Stays in view under the title. */
  top?: ReactNode;
  children: ReactNode;
  bottom?: ReactNode;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab" || !box.current) return;
      // Keeps the keyboard inside the panel.
      const all = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input, select, textarea, a[href]")];
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === edge || document.activeElement === box.current) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      from?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/60 sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className="flex h-dvh w-full max-w-lg flex-col bg-ink pt-[env(safe-area-inset-top)] outline-none sm:h-auto sm:max-h-[85vh] sm:rounded-2xl sm:border sm:border-line"
      >
        <div className="border-b border-line px-4 pb-4 pt-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="min-w-0 truncate text-base font-semibold">{title}</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 h-11 w-11 shrink-0 cursor-pointer text-2xl text-muted hover:text-fg">×</button>
          </div>
          {top}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
        {bottom && <div className="border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">{bottom}</div>}
      </div>
    </div>
  );
}
