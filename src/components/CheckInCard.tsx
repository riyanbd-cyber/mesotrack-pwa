import type { ReactNode } from "react";
import { CARD } from "@/components/ui";
import { SCALES, type CheckIn } from "@/lib/checkins";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

function weightChange(now: number | null, before: number | null | undefined) {
  if (now === null || before == null) return "";
  const change = Math.round((Number(now) - Number(before)) * 10) / 10;
  return change === 0 ? " (no change)" : ` (${change > 0 ? "+" : "−"}${Math.abs(change)})`;
}

/** One check-in with the coach's reply. `children` replaces the reply while there isn't one. */
export default function CheckInCard({ checkIn, before, replyFrom, children }: { checkIn: CheckIn; before?: CheckIn; replyFrom: string; children?: ReactNode }) {
  return (
    <article className={CARD}>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-sm font-semibold">{date(checkIn.created_at)}</h3>
        {checkIn.weight_kg !== null && (
          <p className="text-sm font-semibold tabular-nums-ui">
            {Number(checkIn.weight_kg)} kg
            <span className="font-normal text-muted">{weightChange(checkIn.weight_kg, before?.weight_kg)}</span>
          </p>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {SCALES.map(({ key, short }) => (
          <div key={key} className="flex justify-between gap-2">
            <dt className="text-muted">{short}</dt>
            <dd className="shrink-0 tabular-nums-ui">{checkIn[key]} / 5</dd>
          </div>
        ))}
      </dl>
      {checkIn.pain && <p className="mt-3 whitespace-pre-line break-words text-sm text-amber-300">Pain: {checkIn.pain}</p>}
      {checkIn.note && <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed">{checkIn.note}</p>}
      {checkIn.reply ? (
        <div className="mt-4 rounded-xl bg-field p-4">
          <p className="text-xs text-muted">{replyFrom}</p>
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed">{checkIn.reply}</p>
        </div>
      ) : (
        children
      )}
    </article>
  );
}
