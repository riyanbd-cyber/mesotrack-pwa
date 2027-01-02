"use client";

import { useState } from "react";
import Link from "next/link";
import { hideNeed, openNeeds, type Need } from "@/lib/needsYou";

/** Clients who need help, and why. Not there at all when everyone is fine. */
export default function NeedsYou({ needs }: { needs: Need[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const open = openNeeds(needs).filter((n) => !hidden.includes(n.id));
  if (!open.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-base font-semibold">Needs you today</h2>
      <ul className="divide-y divide-line rounded-2xl bg-panel">
        {[...new Set(open.map((n) => n.linkId))].map((linkId) => {
          const theirs = open.filter((n) => n.linkId === linkId);
          return (
            <li key={linkId} className="py-3 pl-5">
              <p className="truncate font-medium">{theirs[0].name}</p>
              <ul>
                {theirs.map((n) => (
                  <li key={n.id} className="flex items-center text-sm">
                    <Link href={n.href} className="min-w-0 flex-1 py-2">
                      <span className={`break-words ${n.kind === "pain" || n.kind === "food" ? "text-amber-300" : "text-muted"}`}>{n.text}</span>{" "}
                      <span className="whitespace-nowrap font-medium text-accent">{n.kind === "food" ? "Answer" : n.kind === "workout" || n.kind === "protein" ? "Message" : "Look"}</span>
                    </Link>
                    {n.kind !== "food" && <button
                      type="button" aria-label={`Hide: ${n.name}, ${n.text}`}
                      onClick={() => {
                        hideNeed(n.id);
                        setHidden([...hidden, n.id]);
                      }}
                      className="h-11 w-12 shrink-0 cursor-pointer text-lg text-muted hover:text-fg"
                    >
                      ×
                    </button>}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
