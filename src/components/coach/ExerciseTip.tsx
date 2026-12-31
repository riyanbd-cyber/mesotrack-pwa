"use client";

import { useState } from "react";
import { useCoach } from "@/components/coach/CoachArea";
import { Field, INPUT } from "@/components/ui";
import type { PlanActions } from "@/lib/useWorkoutPlan";
import type { RoutineSlot } from "@/lib/workoutLog";

/** Adds "https://" when it was left out. Null when it isn't a link. */
export function videoLink(text: string): string | null {
  const link = /^https?:\/\//i.test(text.trim()) ? text.trim().replace(/^http:/i, "https:") : `https://${text.trim()}`;
  try {
    const url = new URL(link);
    return url.hostname.includes(".") && link.length <= 300 ? link.replace(/^https:/i, "https:") : null;
  } catch {
    return null;
  }
}

/** The coach's tip for one exercise, and what the client wrote back. */
export default function ExerciseTip({ slot, name, client, actions, open, onClose }: {
  slot: RoutineSlot; name: string; client: string; actions: PlanActions; open: boolean; onClose: () => void;
}) {
  const { reload } = useCoach();
  return (
    <>
      {slot.client_note && (
        <div className="mt-2 rounded-xl bg-field px-4 py-3 text-sm">
          <p className="whitespace-pre-line break-words"><span className="font-semibold">{client}:</span> {slot.client_note}</p>
          {slot.client_note_new && (
            <button type="button" onClick={() => void actions.readClientNote(slot).then(reload)} className="mt-1 cursor-pointer py-1 font-semibold text-accent">Got it</button>
          )}
        </div>
      )}
      {open ? (
        <Form slot={slot} name={name} actions={actions} onClose={onClose} />
      ) : (
        (slot.cue_override || slot.video_url) && (
          <p className="mt-1 whitespace-pre-line break-words text-sm text-muted">
            {slot.cue_override}
            {slot.video_url && <a href={slot.video_url} target="_blank" rel="noopener noreferrer" className={`font-medium text-accent ${slot.cue_override ? "ml-2" : ""}`}>Video</a>}
          </p>
        )
      )}
    </>
  );
}

function Form({ slot, name, actions, onClose }: { slot: RoutineSlot; name: string; actions: PlanActions; onClose: () => void }) {
  const [tip, setTip] = useState(slot.cue_override ?? "");
  const [video, setVideo] = useState(slot.video_url ?? "");
  const [status, setStatus] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const link = video.trim() ? videoLink(video) : "";
        if (link === null) return setStatus("That doesn't look like a link.");
        setStatus("saving");
        if (await actions.saveTip(slot, tip, link)) onClose();
        else setStatus("Couldn't save it. Try again.");
      }}
      className="mt-2 flex flex-col gap-3 rounded-xl border border-line p-4"
    >
      <Field label={`Tip for ${name}`}>
        <textarea autoFocus rows={2} maxLength={500} placeholder="Keep your chest up, stop if the knee hurts" value={tip} onChange={(e) => setTip(e.target.value)} className={INPUT} />
      </Field>
      <Field label="Video link (optional)">
        <input inputMode="url" maxLength={300} placeholder="youtube.com/..." value={video} onChange={(e) => setVideo(e.target.value)} className={INPUT} />
      </Field>
      <div className="flex gap-5 text-sm font-medium">
        <button type="submit" disabled={status === "saving"} className="cursor-pointer py-2 text-accent">{status === "saving" ? "Saving..." : "Save tip"}</button>
        <button type="button" onClick={onClose} className="cursor-pointer py-2 text-muted">Cancel</button>
      </div>
      {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
    </form>
  );
}
