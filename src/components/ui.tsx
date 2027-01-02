import type { ReactNode } from "react";

export const INPUT =
  "w-full min-w-0 rounded-xl border border-line bg-field px-3 py-2.5 text-base text-fg outline-none placeholder:text-muted/60 focus:border-accent sm:text-sm";
export const PRIMARY =
  "cursor-pointer rounded-xl bg-accent px-5 py-3 text-center text-sm font-semibold text-ink transition hover:brightness-110 disabled:cursor-default disabled:opacity-40";
export const SECONDARY =
  "cursor-pointer rounded-xl bg-field px-5 py-3 text-center text-sm font-semibold text-fg transition hover:bg-fg/10 disabled:opacity-40";
/** A button that adds a whole meal in one tap. */
export const QUICK =
  "min-h-11 max-w-full cursor-pointer rounded-full border border-line px-4 py-2 text-left text-sm font-medium text-fg transition hover:bg-panel";
export const CARD = "rounded-2xl bg-panel p-5";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs text-muted">
      {label}
      {children}
    </label>
  );
}

export function Pills<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex overflow-x-auto sm:gap-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`shrink-0 cursor-pointer rounded-full px-2.5 py-2 text-[13px] font-medium sm:px-3.5 sm:text-sm ${
            o.id === value ? "bg-field text-fg" : "text-muted hover:text-fg"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-panel p-5 text-sm">
      <p>{message}</p>
      <button type="button" onClick={onRetry} className="mt-3 cursor-pointer font-semibold text-accent">
        Try again
      </button>
    </div>
  );
}
