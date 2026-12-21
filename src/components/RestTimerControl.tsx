"use client";

import { useEffect, useRef, useState } from "react";

const PRESETS = [60, 90, 120, 150, 180, 240];

function playIronBellAlarm() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const strike = (startOffset: number, baseFreq: number, peakGain: number) => {
      const now = ctx.currentTime + startOffset;
      const partials = [
        { ratio: 1, amp: 1, decay: 0.55 },
        { ratio: 2.0, amp: 0.45, decay: 0.35 },
        { ratio: 2.76, amp: 0.3, decay: 0.22 },
      ];

      partials.forEach(({ ratio, amp, decay }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(baseFreq * ratio, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * ratio * 0.985, now + decay);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peakGain * amp, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + decay + 0.03);
      });
    };

    strike(0.0, 880, 0.28);
    strike(0.28, 1046.5, 0.3);
    strike(0.58, 1174.66, 0.34);

    setTimeout(() => {
      void ctx.close();
    }, 1800);
  } catch {}
}

export function RestTimerControl({
  defaultSeconds = 150,
  slotLabel = "Exercise",
}: {
  defaultSeconds?: number;
  slotLabel?: string;
}) {
  const [duration, setDuration] = useState<number>(defaultSeconds);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [customSec, setCustomSec] = useState<string>(String(defaultSeconds));
  const [open, setOpen] = useState(false);
  const [finishedAlert, setFinishedAlert] = useState(false);
  const endTimeRef = useRef<number | null>(null);

  useEffect(() => {
    setDuration(defaultSeconds);
    setCustomSec(String(defaultSeconds));
  }, [defaultSeconds]);

  useEffect(() => {
    if (remaining === null || endTimeRef.current === null) return;

    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endTimeRef.current! - Date.now()) / 1000));
      setRemaining(left);

      if (left <= 0) {
        window.clearInterval(id);
        endTimeRef.current = null;
        setRemaining(null);
        setFinishedAlert(true);
        playIronBellAlarm();
        navigator.vibrate?.([220, 100, 220, 100, 400]);

        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("Rest Complete — Back to the Iron", {
            body: slotLabel + ": your " + duration + "s rest is up. Lock in.",
          });
        }
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [remaining, duration, slotLabel]);

  async function startTimer(seconds: number) {
    const safe = Math.max(5, Math.min(900, Math.round(seconds)));
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    setDuration(safe);
    setCustomSec(String(safe));
    setFinishedAlert(false);
    endTimeRef.current = Date.now() + safe * 1000;
    setRemaining(safe);
    setOpen(false);
  }

  function stopTimer() {
    endTimeRef.current = null;
    setRemaining(null);
  }

  const displayLabel =
    remaining !== null
      ? Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0")
      : duration + "s";

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => {
          setFinishedAlert(false);
          setOpen((v) => !v);
        }}
        className={
          "flex min-w-[84px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition cursor-pointer tabular-nums-ui " +
          (finishedAlert
            ? "animate-pulse border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_24px_rgba(16,185,129,0.45)]"
            : remaining !== null
            ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
            : "border-white/15 bg-[#11151B] text-white hover:border-emerald-400/50")
        }
        title="Configure or start rest timer"
      >
        <span className="text-[11px] font-semibold tracking-wide text-[#C6CED8]">
          {finishedAlert ? "LIFT NOW" : remaining !== null ? "RESTING" : "Timer"}
        </span>
        <span className="text-sm font-extrabold">{displayLabel}</span>
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-emerald-400/35 bg-[#0d1217] p-3.5 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Rest Timer
            </span>
            <button
              type="button"
              onClick={() => playIronBellAlarm()}
              className="rounded-md border border-white/15 px-2 py-0.5 text-[10px] text-[#C6CED8] hover:text-white cursor-pointer"
            >
              Test Ring
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => void startTimer(sec)}
                className="rounded-lg border border-white/10 bg-[#141b22] py-1.5 text-xs font-bold text-white hover:border-emerald-400/60 cursor-pointer tabular-nums-ui"
              >
                {sec}s
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void startTimer(Number(customSec) || duration);
            }}
            className="mt-2.5 flex gap-1.5"
          >
            <input
              type="number"
              min={5}
              max={900}
              value={customSec}
              onChange={(e) => setCustomSec(e.target.value)}
              placeholder="Sec"
              className="w-full rounded-lg border border-white/15 bg-[#090b0e] px-2.5 py-1.5 text-xs font-semibold text-white tabular-nums-ui"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-[#05110B] hover:bg-emerald-300 cursor-pointer"
            >
              Start
            </button>
          </form>

          {remaining !== null && (
            <button
              type="button"
              onClick={stopTimer}
              className="mt-2 w-full rounded-lg border border-rose-400/30 bg-rose-500/10 py-1 text-[11px] font-semibold text-rose-200 cursor-pointer"
            >
              Cancel Timer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
