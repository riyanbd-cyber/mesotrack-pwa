"use client";

import { useState } from "react";
import { INPUT } from "@/components/ui";
import type { PlanActions } from "@/lib/useWorkoutPlan";
import type { RoutineSlot } from "@/lib/workoutLog";

/** The coach's tip while training, and the client's own note back to them. */
export default function CoachNote({ slot, name, actions, open, onClose }: {
  slot: RoutineSlot; name: string; actions: PlanActions; open: boolean; onClose: () => void;
}) {
  return (
    <>
      {(slot.cue_override || slot.video_url) && (
        <div className="mt-1 border-l-2 border-accent pl-3 text-sm">
          {slot.cue_override && <p className="whitespace-pre-line break-words"><span className="text-muted">Coach:</span> {slot.cue_override}</p>}
          {slot.video_url && (
            <a href={slot.video_url} target="_blank" rel="noopener noreferrer" className="inline-block py-1 font-medium text-accent">Watch your coach&apos;s video</a>
          )}
        </div>
      )}
      {open ? (
        <Form slot={slot} name={name} actions={actions} onClose={onClose} />
      ) : (
        slot.client_note && (
          <p className="mt-2 whitespace-pre-line break-words text-sm text-muted">
            You: {slot.client_note}{!slot.client_note_new && " · Read"}
          </p>
        )
      )}
    </>
  );
}

function Form({ slot, name, actions, onClose }: { slot: RoutineSlot; name: string; actions: PlanActions; onClose: () => void }) {
  const [note, setNote] = useState(slot.client_note ?? "");
  const [status, setStatus] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (note.trim() === (slot.client_note ?? "")) return onClose();
        setStatus("saving");
        if (await actions.saveClientNote(slot, note)) onClose();
        else setStatus("Couldn't send it. Try again.");
      }}
      className="mt-2 flex flex-col gap-2"
    >
      <textarea
        autoFocus rows={2} maxLength={500} aria-label={`Tell your coach about ${name}`} placeholder={`How does ${name} feel? Your coach sees this.`}
        value={note} onChange={(e) => setNote(e.target.value)} className={INPUT}
      />
      <div className="flex gap-5 text-sm font-medium">
        <button type="submit" disabled={status === "saving"} className="cursor-pointer py-2 text-accent">{status === "saving" ? "Sending..." : "Send to coach"}</button>
        <button type="button" onClick={onClose} className="cursor-pointer py-2 text-muted">Cancel</button>
      </div>
      {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
    </form>
  );
}
