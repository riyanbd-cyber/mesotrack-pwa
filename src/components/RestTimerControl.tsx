"use client";

import { useEffect, useRef, useState } from "react";

const PRESETS = [60, 90, 120, 150, 180, 240];
type AlarmStyle = "rack_call" | "iron_bell" | "war_horn";

function playAlarm(style: AlarmStyle = "rack_call") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const tone = (
      offset: number,
      freq: number,
      endFreq: number,
      dur: number,
      type: OscillatorType,
      gainPeak: number
    ) => {
      const now = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    };

    if (style === "war_horn") {
      // Deep chest-thump horn + rising call
      tone(0.0, 110, 146.83, 0.55, "sawtooth", 0.22);
      tone(0.45, 146.83, 220, 0.65, "sawtooth", 0.24);
      tone(0.95, 220, 293.66, 0.7, "triangle", 0.26);
    } else if (style === "iron_bell") {
      [0, 0.28, 0.56].forEach((t, i) => {
        const f = [880, 1046.5, 1174.66][i];
        tone(t, f, f * 0.98, 0.5, "triangle", 0.26);
        tone(t, f * 2, f * 1.97, 0.3, "sine", 0.14);
      });
    } else {
      // rack_call: urgent double-hit gym buzzer + metallic snap to snap you out of rest
      [0, 0.48, 0.96].forEach((t) => {
        tone(t, 130, 65, 0.16, "sine", 0.32); // sub punch
        tone(t + 0.02, 587.33, 880, 0.22, "sawtooth", 0.18); // urgency edge
        tone(t + 0.18, 1174.66, 1318.5, 0.24, "triangle", 0.24); // rack bell
      });
    }

    setTimeout(() => {
      void ctx.close();
    }, 2200);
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
  const [alarmStyle, setAlarmStyle] = useState<AlarmStyle>("rack_call");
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
        playAlarm(alarmStyle);
        navigator.vibrate?.([260, 90, 260, 90, 500]);

        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("LEAVE EVERYTHING — BACK TO THE IRON", {
            body: slotLabel + ": " + duration + "s rest done. Grab the bar.",
          });
        }
      }
    }, 200);

    return () => window.clearInterval(id);
  }, [remaining, duration, alarmStyle, slotLabel]);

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
          if (finishedAlert) {
            setFinishedAlert(false);
            return;
          }
          setOpen((v) => !v);
        }}
        className={
          "flex min-w-[96px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition cursor-pointer tabular-nums-ui " +
          (finishedAlert
            ? "animate-bounce border-emerald-300 bg-emerald-500/30 text-emerald-100 shadow-[0_0_28px_rgba(16,185,129,0.65)]"
            : remaining !== null
            ? "border-emerald-400/75 bg-emerald-500/15 text-emerald-200"
            : "border-white/15 bg-[#11151B] text-white hover:border-emerald-400/50")
        }
        title="Edit rest time, pick ringtone, or start countdown"
      >
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
          {finishedAlert ? "LIFT NOW!" : remaining !== null ? "RESTING" : "Timer"}
        </span>
        <span className="text-sm font-extrabold">{displayLabel}</span>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-emerald-400/40 bg-[#0d1217] p-3.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Rest &amp; Ringtone
            </span>
            <button
              type="button"
              onClick={() => playAlarm(alarmStyle)}
              className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              Test Ring
            </button>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1 text-[10px]">
            {(
              [
                ["rack_call", "Rack Call"],
                ["iron_bell", "Iron Bell"],
                ["war_horn", "War Horn"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAlarmStyle(id);
                  playAlarm(id);
                }}
                className={
                  "rounded-lg border py-1 font-semibold cursor-pointer " +
                  (alarmStyle === id
                    ? "border-emerald-300 bg-emerald-500/20 text-emerald-100"
                    : "border-white/10 bg-[#141b22] text-[#9AA4B2]")
                }
              >
                {label}
              </button>
            ))}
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
              placeholder="Custom sec"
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
