"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import BodyOutline from "@/components/checkin/BodyOutline";
import { fileToPicture, toPicture } from "@/lib/checkinPictures";
import { SIDE_NAME, type Side } from "@/lib/silhouette";

const HOW: Record<Side, string> = {
  front: "Face the phone, arms a little away from your body",
  right: "Turn so your right side faces the phone",
  back: "Turn so your back faces the phone",
  left: "Turn so your left side faces the phone",
};
/** Time to walk back for the first one, then time to turn. */
const FIRST_SECONDS = 10;
const TURN_SECONDS = 7;

/** With their side or back to the phone, people can't read the screen. */
function say(text: string) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const words = new SpeechSynthesisUtterance(text);
  words.lang = "en-US";
  speechSynthesis.speak(words);
}

/** One tap takes every picture in turn, so nobody has to walk back to the phone. */
export default function PoseCamera({ sides, onPicture, onClose }: { sides: Side[]; onPicture: (side: Side, picture: Blob) => void; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const [front, setFront] = useState(true);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState("");
  const [flash, setFlash] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const sound = useRef<AudioContext | null>(null);
  const side = sides[at];

  useEffect(() => {
    let stream: MediaStream | null = null;
    let gone = false;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: front ? "user" : "environment", width: { ideal: 1920 }, height: { ideal: 1440 } },
        });
        if (gone || !video.current) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        if (!gone) setReady(true);
      } catch (err) {
        if (gone) return;
        const blocked = err instanceof DOMException && err.name === "NotAllowedError";
        setProblem(blocked ? "The camera is blocked. Allow it for this site in your browser's settings, or choose photos you've already taken." : "The camera didn't open. You can choose photos you've already taken.");
      }
    }
    void open();
    return () => {
      gone = true;
      stop();
    };
  }, [front]);

  // Keeps the screen on while they stand back from it, and stops the page behind from scrolling.
  useEffect(() => {
    const lock = navigator.wakeLock?.request("screen").catch(() => null);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      void lock?.then((l) => l?.release());
      void sound.current?.close().catch(() => {});
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    };
  }, []);

  function beep(pitch: number, seconds: number) {
    const audio = sound.current;
    if (!audio) return;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = pitch;
    volume.gain.value = 0.15;
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + seconds);
  }

  function accept(picture: Blob, goOn: boolean) {
    onPicture(side, picture);
    if (at + 1 === sides.length) return onClose();
    if (goOn) say(HOW[sides[at + 1]]);
    setAt(at + 1);
    setLeft(goOn ? TURN_SECONDS : null);
  }

  async function take() {
    const el = video.current;
    try {
      if (!el?.videoWidth) throw new Error();
      const picture = await toPicture(el, el.videoWidth, el.videoHeight);
      beep(1320, 0.35);
      setFlash((n) => n + 1);
      accept(picture, true);
    } catch {
      setLeft(null);
      setProblem("That picture didn't work. Please try again.");
    }
  }

  useEffect(() => {
    if (left === null) return;
    const timer = setTimeout(() => {
      if (left <= 1) return void take();
      if (left <= 4) beep(880, 0.12);
      setLeft(left - 1);
    }, 1000);
    return () => clearTimeout(timer);
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function start() {
    // Sound is only allowed after a tap.
    try {
      sound.current ??= new AudioContext();
      void sound.current.resume();
    } catch {}
    setProblem("");
    say(HOW[side]);
    setLeft(FIRST_SECONDS);
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      accept(await fileToPicture(file), false);
      setProblem("");
    } catch {
      setProblem("That photo couldn't be opened. Try another one.");
    }
  }

  const running = left !== null;
  return createPortal(
    <div data-theme="dark" role="dialog" aria-modal="true" aria-label="Take your check-in pictures" className="fixed inset-0 z-50 flex flex-col bg-black text-fg">
      <div className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" autoFocus onClick={onClose} className="-ml-2 cursor-pointer p-2 text-sm text-muted hover:text-fg">Close</button>
        <ol aria-label={`Picture ${at + 1} of ${sides.length}`} className="flex gap-1.5">
          {sides.map((s, i) => <li key={s} className={`h-1.5 rounded-full transition-all ${i === at ? "w-6 bg-accent" : i < at ? "w-1.5 bg-accent" : "w-1.5 bg-white/25"}`} />)}
        </ol>
        <button type="button" disabled={running} onClick={() => { setReady(false); setProblem(""); setFront(!front); }} className="-mr-2 cursor-pointer p-2 text-sm text-muted hover:text-fg disabled:opacity-0">Flip</button>
      </div>

      <div aria-live="polite" className="px-6 py-3 text-center">
        <p className="text-3xl font-bold tracking-tight">{SIDE_NAME[side]}</p>
        <p className="mt-0.5 text-sm text-muted">{HOW[side]}</p>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
        {/* Exactly the part that is saved. The front camera shows a mirror image, so the outline is mirrored with it. */}
        <div className="relative aspect-[3/4] w-[min(100cqw,75cqh)] overflow-hidden rounded-3xl bg-panel">
          <div className={`absolute inset-0 ${front ? "-scale-x-100" : ""}`}>
            <video ref={video} playsInline muted className={`h-full w-full object-cover transition-opacity duration-500 ${ready ? "" : "opacity-0"}`} />
            <BodyOutline side={side} dim className="absolute inset-0 h-full w-full text-accent" />
          </div>
          {running && (
            <p key={left} role="timer" className="pop absolute inset-x-0 bottom-4 text-center text-8xl font-bold tabular-nums-ui [text-shadow:0_2px_16px_rgb(0_0_0/0.7)]">{left}</p>
          )}
          {flash > 0 && <span key={`flash${flash}`} aria-hidden="true" className="camera-flash absolute inset-0 bg-white" />}
          {problem && <p role="alert" className="absolute inset-x-4 top-4 rounded-xl bg-black/80 p-4 text-center text-sm">{problem}</p>}
        </div>
      </div>

      <div className="flex flex-col items-center gap-1 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        {running ? (
          <button type="button" onClick={() => setLeft(null)} className="h-14 w-full max-w-xs cursor-pointer rounded-full bg-field text-sm font-semibold">Stop</button>
        ) : (
          <button type="button" disabled={!ready} onClick={start} className="h-14 w-full max-w-xs cursor-pointer rounded-full bg-accent text-sm font-semibold text-ink disabled:opacity-40">
            {sides.length - at > 1 ? `Start, takes all ${sides.length - at}` : "Start"}
          </button>
        )}
        <div className="flex h-10 items-center text-center text-sm text-muted">
          {running ? (
            "Step back and fill the outline"
          ) : (
            <label className="cursor-pointer py-2 font-medium hover:text-fg focus-within:text-fg">
              Choose a photo instead
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
