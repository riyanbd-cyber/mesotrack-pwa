'use client';

import { useState } from 'react';
import { INPUT } from '@/components/ui';

/** Password box with a Show / Hide button. Use it wherever someone types a password. */
export default function PasswordInput({ value, onChange, isNew }: { value: string; onChange: (value: string) => void; isNew: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input
        type={show ? 'text' : 'password'}
        required
        minLength={isNew ? 8 : undefined}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} pr-16`}
      />
      <button
        type="button"
        aria-label={show ? 'Hide password' : 'Show password'}
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 cursor-pointer px-4 text-xs font-medium text-muted hover:text-fg"
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </span>
  );
}
