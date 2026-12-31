"use client";

import { useState } from "react";
import BodyOutline from "@/components/checkin/BodyOutline";
import PoseCamera from "@/components/checkin/PoseCamera";
import { CARD, Field, INPUT, PRIMARY, SECONDARY } from "@/components/ui";
import { removePictures, uploadPictures, type Pictures } from "@/lib/checkinPictures";
import { SCALES, sendCheckIn } from "@/lib/checkins";
import { SIDE_NAME, SIDES, type Side } from "@/lib/silhouette";

type Scores = Record<(typeof SCALES)[number]["key"], number>;
type Taken = Partial<Record<Side, { picture: Blob; url: string }>>;

const AGREED_KEY = "mesotrack_pictures_agreed_v1";

export default function CheckInForm({ linkId, uid, coach, lastWeight, onSent }: { linkId: string; uid: string; coach: string; lastWeight: string; onSent: () => Promise<void> }) {
  const [kg, setKg] = useState("");
  const [taken, setTaken] = useState<Taken>({});
  const [camera, setCamera] = useState<Side[] | null>(null);
  const [agreed, setAgreed] = useState(() => localStorage.getItem(AGREED_KEY) === uid);
  const [asking, setAsking] = useState<Side[] | null>(null);
  const [skip, setSkip] = useState(false);
  const [scores, setScores] = useState<Partial<Scores>>({});
  const [pain, setPain] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const missing = SIDES.filter((s) => !taken[s]);

  function openCamera(sides: Side[]) {
    setStatus("");
    if (agreed) setCamera(sides);
    else setAsking(sides);
  }
  function agree() {
    try {
      localStorage.setItem(AGREED_KEY, uid);
    } catch {}
    setAgreed(true);
    setCamera(asking);
    setAsking(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!skip && missing.length) return setStatus(missing.length === 4 ? "Please take your four pictures." : `Still missing: ${missing.map((s) => SIDE_NAME[s].toLowerCase()).join(", ")}.`);
    if (SCALES.some((s) => !scores[s.key])) return setStatus("Please pick a number for each question.");
    setStatus("saving");
    let folder: string | null = null;
    try {
      if (!skip) folder = await uploadPictures(uid, linkId, Object.fromEntries(SIDES.map((s) => [s, taken[s]!.picture])) as Pictures);
      await sendCheckIn(linkId, { ...(scores as Scores), weight_kg: Number(kg), pain: pain.trim(), note: note.trim() }, folder);
    } catch (err) {
      if (folder) await removePictures(folder);
      return setStatus(err instanceof Error ? err.message : "Couldn't send your check-in.");
    }
    await onSent();
  }

  return (
    <form onSubmit={submit} className={`${CARD} flex flex-col gap-6`}>
      <p className="text-sm text-muted">Do this in the morning, before you eat or drink.</p>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Fasted weight
        <span className="flex items-baseline gap-2 rounded-xl border border-line bg-field px-4 py-3 focus-within:border-accent">
          <input
            type="number" inputMode="decimal" required min={20} max={400} step="0.1" placeholder={lastWeight || "0.0"} value={kg} onChange={(e) => setKg(e.target.value)}
            className="w-full min-w-0 bg-transparent text-3xl font-bold tracking-tight text-fg outline-none tabular-nums-ui placeholder:text-muted/40"
          />
          <span className="text-base font-normal text-muted">kg</span>
        </span>
      </label>

      <fieldset>
        <legend className="text-sm font-medium">Fasted pictures</legend>
        {skip ? (
          <p className="mt-2 text-sm text-muted">
            No pictures this week.{" "}
            <button type="button" onClick={() => setSkip(false)} className="cursor-pointer font-medium text-accent">Add them</button>
          </p>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {SIDES.map((side) => (
                <button key={side} type="button" onClick={() => openCamera([side])} aria-label={`${SIDE_NAME[side]}: ${taken[side] ? "take again" : "take picture"}`} className="cursor-pointer text-center text-xs text-muted">
                  <span className="block aspect-[3/4] overflow-hidden rounded-xl bg-field">
                    {taken[side] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a picture that is only on this phone so far
                      <img src={taken[side].url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <BodyOutline side={side} className="h-full w-full text-muted/60" />
                    )}
                  </span>
                  <span className="mt-1.5 block">{SIDE_NAME[side].replace(" side", "")}</span>
                </button>
              ))}
            </div>
            {asking ? (
              <div className="mt-4 rounded-xl bg-field p-4 text-sm leading-relaxed">
                <p>Only you and {coach} can see these pictures, and {coach} only while coaching you. You can delete them any time. Wear fitted gym clothes. Pictures are for people aged 18 or over.</p>
                <button type="button" onClick={agree} className={`${PRIMARY} mt-4 w-full`}>I&apos;m 18 or over and I agree</button>
              </div>
            ) : missing.length > 0 ? (
              <button type="button" onClick={() => openCamera(missing)} className={`${SECONDARY} mt-4 w-full`}>{missing.length === 4 ? "Open camera" : "Take the rest"}</button>
            ) : (
              <p className="mt-3 text-center text-sm text-muted">Tap a picture to take it again.</p>
            )}
            {missing.length === 4 && (
              <button type="button" onClick={() => { setSkip(true); setAsking(null); setStatus(""); }} className="mt-1 w-full cursor-pointer py-2 text-sm text-muted hover:text-fg">I can&apos;t take pictures this week</button>
            )}
          </>
        )}
      </fieldset>

      {SCALES.map(({ key, label, low, high }) => (
        <fieldset key={key}>
          <legend className="text-sm font-medium">{label}</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={scores[key] === n}
                aria-label={`${n}${n === 1 ? `, ${low}` : n === 5 ? `, ${high}` : ""}`}
                onClick={() => {
                  setScores((s) => ({ ...s, [key]: n }));
                  setStatus("");
                }}
                className={`h-11 cursor-pointer rounded-xl text-sm font-semibold ${scores[key] === n ? "bg-accent text-ink" : "bg-field text-muted hover:text-fg"}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-muted">
            <span>{low}</span>
            <span>{high}</span>
          </div>
        </fieldset>
      ))}
      <Field label="Any pain or injury? (optional)">
        <input maxLength={500} value={pain} onChange={(e) => setPain(e.target.value)} className={INPUT} />
      </Field>
      <Field label="What went well, and what was hard? (optional)">
        <textarea rows={3} maxLength={1500} value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
      </Field>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Sending..." : "Send check-in"}</button>
      {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}

      {camera && (
        <PoseCamera
          sides={camera}
          onPicture={(side, picture) => setTaken((t) => ({ ...t, [side]: { picture, url: URL.createObjectURL(picture) } }))}
          onClose={() => setCamera(null)}
        />
      )}
    </form>
  );
}
