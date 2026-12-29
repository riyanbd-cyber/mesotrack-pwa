"use client";

import { useState } from "react";

/** Pick a known exercise or type a new one. Saves on Enter or when leaving the box. */
export default function ExerciseNameInput({
  name,
  listId,
  onSubmit,
  onCancel,
  autoFocus,
  className,
}: {
  name: string;
  listId: string;
  onSubmit: (name: string) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  className?: string;
}) {
  const [text, setText] = useState(name);

  return (
    <input
      type="text"
      list={listId}
      autoFocus={autoFocus}
      aria-label="Exercise name"
      placeholder="Exercise name"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={() => {
        const next = text.trim();
        if (next && next !== name) onSubmit(next);
        else {
          setText(name);
          onCancel?.();
        }
      }}
      className={className}
    />
  );
}
