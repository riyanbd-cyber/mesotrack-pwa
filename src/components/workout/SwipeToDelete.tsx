"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { swipeLearned } from "@/lib/swipeHint";

const BUTTON = 88;
const SLIDE = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * A list row that slides left to delete. A short swipe leaves a red Delete button to tap, a long one deletes.
 * Touch only: with a mouse or keyboard, delete from the row's Edit menu.
 */
export default function SwipeToDelete({ nudge, onDelete, children }: { nudge: boolean; onDelete: () => void; children: ReactNode }) {
  const row = useRef<HTMLLIElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const drag = useRef({ id: -1, x: 0, y: 0, from: 0, at: 0, moving: false, moved: false, busy: false });

  function slide(x: number, animate: boolean) {
    if (!row.current || !front.current) return;
    drag.current.at = x;
    front.current.style.transition = animate ? SLIDE : "none";
    front.current.style.transform = x ? `translateX(${x}px)` : "";
    const far = -x > row.current.offsetWidth / 2;
    if (far && row.current.dataset.far !== "true") navigator.vibrate?.(10);
    row.current.dataset.far = String(far);
  }

  async function remove() {
    const li = row.current;
    if (!li || drag.current.busy) return;
    drag.current.busy = true;
    swipeLearned();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      slide(-li.offsetWidth, true);
      li.animate([{ height: `${li.offsetHeight}px` }, { height: "0px" }], { duration: 200, delay: 140, easing: "ease-in-out", fill: "forwards" });
      // A timer, not the animation's own end, so a busy phone can't hold up the delete.
      await new Promise((resolve) => setTimeout(resolve, 340));
    }
    onDelete();
  }

  function onPointerDown(e: PointerEvent) {
    const d = drag.current;
    d.moved = false;
    if (e.pointerType === "mouse" || !e.isPrimary || d.busy) return;
    Object.assign(d, { id: e.pointerId, x: e.clientX, y: e.clientY, from: d.at, moving: false });
  }

  function onPointerMove(e: PointerEvent) {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moving) {
      const dy = Math.abs(e.clientY - d.y);
      if (Math.max(Math.abs(dx), dy) < 8) return;
      // Up or down is scrolling. Right only matters when the row is already open.
      if (dy > Math.abs(dx) || (dx > 0 && !d.from)) {
        d.id = -1;
        return;
      }
      d.moving = d.moved = true;
      front.current?.setPointerCapture(e.pointerId);
    }
    slide(Math.min(0, d.from + dx), false);
  }

  function onPointerEnd(e: PointerEvent) {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    d.id = -1;
    if (!d.moving) return;
    d.moving = false;
    if (e.type === "pointerup" && row.current?.dataset.far === "true") return void remove();
    slide(d.at < -BUTTON / 2 && e.type === "pointerup" ? -BUTTON : 0, true);
  }

  return (
    <li ref={row} className="group relative overflow-hidden">
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => void remove()}
        className="absolute inset-y-1 left-0 right-0 flex cursor-pointer justify-end rounded-xl bg-rose-600 text-white"
      >
        <span
          style={{ width: BUTTON }}
          className="flex h-full flex-col items-center justify-center gap-1 text-xs font-semibold transition-transform duration-150 group-data-[far=true]:scale-125"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
          </svg>
          Delete
        </span>
      </button>
      <div
        ref={front}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(e) => {
          const d = drag.current;
          // A swipe isn't a tap, and tapping an open row only closes it.
          if (!d.moved && !d.at) return;
          e.preventDefault();
          e.stopPropagation();
          if (!d.moved) slide(0, true);
          d.moved = false;
        }}
        className={`relative touch-pan-y bg-panel py-3 ${nudge ? "swipe-nudge" : ""}`}
      >
        {children}
      </div>
    </li>
  );
}
