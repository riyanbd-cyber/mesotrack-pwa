"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import BodyOutline from "@/components/checkin/BodyOutline";
import { LoadError } from "@/components/ui";
import { deletePictures, pictureLinks } from "@/lib/checkinPictures";
import { byWeek, checkInDate, type CheckIn } from "@/lib/checkins";
import { SIDE_NAME, type Side } from "@/lib/silhouette";
import { useLoad } from "@/lib/useLoad";

const ROWS: Side[] = ["front", "right", "left", "back"];
type Week = { week: number; checkIn: CheckIn; change: number | null };
type Open = { side: Side; at: number };

const shortDate = (c: CheckIn) => checkInDate(c).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const kilos = (c: CheckIn) => (c.weight_kg === null ? "–" : `${Number(c.weight_kg)}`);
const signed = (n: number) => (n === 0 ? "Same" : `${n > 0 ? "+" : "−"}${Math.abs(n)}`);

/** Every week is a column and every pose a row, so the same pose sits side by side. */
export default function PictureWeeks({ load, empty, canDelete = false }: { load: () => Promise<CheckIn[]>; empty: string; canDelete?: boolean }) {
  const loadAll = useCallback(async () => {
    const checkIns = await load();
    const links = await pictureLinks(checkIns);
    const weeks = byWeek(checkIns).map(({ week, checkIn }, i, all): Week => {
      const before = all[i - 1]?.checkIn.weight_kg;
      const change = checkIn.weight_kg === null || before == null ? null : Math.round((Number(checkIn.weight_kg) - Number(before)) * 10) / 10;
      return { week, checkIn, change };
    });
    return { weeks, links };
  }, [load]);
  const { data, error, reload } = useLoad(loadAll);
  const [open, setOpen] = useState<Open | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const table = useRef<HTMLDivElement>(null);
  const count = data?.weeks.length ?? 0;

  // The newest weeks are on the right: start there.
  useEffect(() => {
    if (table.current) table.current.scrollLeft = table.current.scrollWidth;
  }, [count]);

  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  const { weeks, links } = data;
  if (!weeks.some((w) => w.checkIn.photos)) return <p className="text-sm text-muted">{empty}</p>;
  const link = (c: CheckIn, side: Side) => (c.photos ? links[`${c.photos}/${side}.jpg`] : undefined);

  return (
    <>
      <div ref={table} tabIndex={0} role="region" aria-label="Pictures by week" className="-mx-4 max-h-[calc(100dvh-13rem)] min-h-80 overflow-auto overscroll-x-contain">
        <table className="border-separate border-spacing-0 px-[13px] text-left">
          <thead>
            <tr>
              {weeks.map(({ week, checkIn, change }) => (
                <th key={checkIn.id} scope="col" className="sticky -top-px z-10 bg-ink px-[3px] pb-3 pt-px align-top font-normal">
                  <span className="block text-xs text-muted">Week {week} · {shortDate(checkIn)}</span>
                  <span className="mt-0.5 block text-2xl font-bold tracking-tight tabular-nums-ui">
                    {kilos(checkIn)}{checkIn.weight_kg !== null && <span className="ml-1 text-sm font-normal text-muted">kg</span>}
                  </span>
                  <span className="block min-h-4 text-xs text-muted tabular-nums-ui">{change === null ? "" : change === 0 ? "No change" : `${signed(change)} kg`}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((side) => (
              <tr key={side}>
                {weeks.map(({ week, checkIn }, at) => {
                  const src = link(checkIn, side);
                  return (
                    <td key={checkIn.id} className="px-[3px] pb-1.5">
                      <div className="relative aspect-[3/4] w-[42vw] max-w-52 overflow-hidden rounded-2xl bg-panel">
                        {src ? (
                          <button type="button" onClick={() => setOpen({ side, at })} className="block h-full w-full cursor-pointer">
                            {/* eslint-disable-next-line @next/next/no-img-element -- private links that expire can't go through the image optimiser */}
                            <img src={src} alt={`${SIDE_NAME[side]}, week ${week}`} loading="lazy" className="h-full w-full object-cover" />
                          </button>
                        ) : (
                          <BodyOutline side={side} className="h-full w-full text-fg/15" />
                        )}
                        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">{SIDE_NAME[side]}</span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <Viewer
          weeks={weeks.filter((w) => link(w.checkIn, open.side))} start={weeks[open.at].checkIn.id} side={open.side}
          link={link} onClose={close} onDelete={canDelete ? async (c) => { await deletePictures(c); close(); await reload(); } : undefined}
        />
      )}
    </>
  );
}

/** One pose, full screen. Going from week to week keeps the body in the same place, so changes stand out. */
function Viewer({ weeks, start, side, link, onClose, onDelete }: {
  weeks: Week[]; start: string; side: Side; link: (c: CheckIn, side: Side) => string | undefined; onClose: () => void; onDelete?: (c: CheckIn) => Promise<void>;
}) {
  const [at, setAt] = useState(() => Math.max(0, weeks.findIndex((w) => w.checkIn.id === start)));
  const [status, setStatus] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const { week, checkIn } = weeks[at];

  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const go = (to: number) => {
    setAt(Math.min(weeks.length - 1, Math.max(0, to)));
    setStatus("");
  };
  async function remove() {
    if (status !== "sure") return setStatus("sure");
    setStatus("deleting");
    try {
      await onDelete!(checkIn);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't delete them.");
    }
  }

  return (
    <dialog
      ref={dialog} data-theme="dark" aria-label={`${SIDE_NAME[side]}, week by week`} onClose={onClose}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") go(at - 1); if (e.key === "ArrowRight") go(at + 1); }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black text-fg"
    >
      <div className="flex h-full flex-col pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between px-4">
          <p className="text-sm"><span className="font-semibold">Week {week}</span> <span className="text-muted">· {SIDE_NAME[side]} · {shortDate(checkIn)}</span></p>
          <button type="button" onClick={onClose} className="-mr-2 cursor-pointer p-2 text-sm text-muted hover:text-fg">Close</button>
        </div>
        <div className="relative my-2 min-h-0 flex-1">
          {/* All of them stay loaded, so going back and forth is instant. */}
          {weeks.map((w, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- private links that expire can't go through the image optimiser
            <img key={w.checkIn.id} src={link(w.checkIn, side)} alt={i === at ? `${SIDE_NAME[side]}, week ${w.week}` : ""} aria-hidden={i !== at} className={`absolute inset-0 h-full w-full object-contain ${i === at ? "" : "invisible"}`} />
          ))}
        </div>
        <div className="flex items-center justify-between px-4">
          <button type="button" aria-label="Week before" disabled={at === 0} onClick={() => go(at - 1)} className="h-12 w-16 cursor-pointer rounded-full bg-field text-xl disabled:opacity-30">‹</button>
          <p aria-live="polite" className="text-2xl font-bold tracking-tight tabular-nums-ui">{kilos(checkIn)} <span className="text-sm font-normal text-muted">kg</span></p>
          <button type="button" aria-label="Week after" disabled={at === weeks.length - 1} onClick={() => go(at + 1)} className="h-12 w-16 cursor-pointer rounded-full bg-field text-xl disabled:opacity-30">›</button>
        </div>
        {onDelete && (
          <button type="button" disabled={status === "deleting"} onClick={() => void remove()} className={`mt-2 cursor-pointer py-2 text-sm ${status === "sure" ? "text-rose-300" : "text-muted hover:text-fg"}`}>
            {status === "sure" ? "Delete all four for good? Tap again" : status === "deleting" ? "Deleting..." : `Delete week ${week} pictures`}
          </button>
        )}
        {status && !["sure", "deleting"].includes(status) && <p role="alert" className="px-4 text-center text-sm text-rose-300">{status}</p>}
      </div>
    </dialog>
  );
}
