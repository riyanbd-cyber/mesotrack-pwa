"use client";

import { useState } from "react";
import { SECONDARY } from "@/components/ui";

export default function InviteLink({ coachId }: { coachId: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/coaching?c=${coachId}`;

  return (
    <div>
      <div className="flex gap-2">
        <input
          readOnly
          aria-label="Invite link"
          value={link}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded-xl bg-field px-3 text-sm text-muted outline-none"
        />
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {}
          }}
          className={SECONDARY}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
