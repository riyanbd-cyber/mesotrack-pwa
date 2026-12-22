"use client";

import { useEffect, useRef, useState } from "react";

const PRESETS = [45, 60, 90, 120, 150, 180, 240, 300];
const STORAGE_KEY = "mesotrack_rest_prefs_v1";

type AlarmStyle = "rack_call" | "iron_bell" | "war_horn";

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
}

function playAlarm(style: AlarmStyle) {
  try {
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = w.AudioContext || w.webkitAudioContext;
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
      tone(0.0, 110, 146.83, 0.55, "sawtooth", 0.25);
      tone(0.45, 146.83, 220, 0.65, "sawtooth", 0.28);
      tone(0.95, 220, 329.63, 0.75, "triangle", 0.32);
    } else if (style === "iron_bell") {
      [0, 0.26, 0.52, 0.78].forEach((t, i) => {
        const f = [880, 1046.5, 1174.66, 1318.5][i];
        tone(t, f, f * 0.98, 0.5, "triangle", 0.28);
        tone(t, f * 2, f * 1.97, 0.3, "sine", 0.16);
      });
    } else {
      // High-energy 3-stage climb + rack strike to snap back into the next set
      [0, 0.42, 0.84].forEach((t) => {
        tone(t, 130.81, 65.41, 0.18, "sine", 0.36);
        tone(t + 0.03, 523.25, 783.99, 0.2, "sawtooth", 0.22);
        tone(t + 0.18, 1046.5, 1567.98, 0.26, "triangle", 0.3);
      });
      tone(1.32, 1567.98, 2093.0, 0.45, "triangle", 0.34);
    }

    setTimeout(() => {
      void ctx.close();
    }, 2600);
  } catch {}
}

function loadPrefs(): { duration?: number; alarmStyle?: AlarmStyle; repeatRing?: boolean } {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function RestTimerControl({
  defaultSeconds = 150,
  slotLabel = "Exercise",
}: {
  defaultSeconds?: number;
  slotLabel?: string;
}) {
  const [duration, setDuration] = useState<number>(() => {
    const p = loadPrefs();
    return typeof p.duration === "number" && p.duration >= 5 ? p.duration : defaultSeconds;
  });
  const [alarmStyle, setAlarmStyle] = useState<AlarmStyle>(() => {
    const p = loadPrefs();
    return p.alarmStyle === "iron_bell" || p.alarmStyle === "war_horn" ? p.alarmStyle : "rack_call";
  });
  const [repeatRing, setRepeatRing] = useState<boolean>(() => Boolean(loadPrefs().repeatRing));
  const [customSec, setCustomSec] = useState<string>(() => String(duration));
  const [customMinInput, setCustomMinInput] = useState<string>(() => String(Math.floor(duration / 60)));
  const [customSecPart, setCustomSecPart] = useState<string>(() => String(duration % 60));
  const [remaining, setRemaining] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [finishedAlert, setFinishedAlert] = useState(false);
  const endTimeRef = useRef<number | null>(null);
  const repeatRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ duration, alarmStyle, repeatRing }));
    } catch {}
  }, [duration, alarmStyle, repeatRing]);

  useEffect(() => {
    return () => {
      if (repeatRef.current !== null) window.clearInterval(repeatRef.current);
    };
  }, []);

  useEffect(() => {
    if (remaining === null || endTimeRef.current === null) return;

    const id = window.setInterval(() => {
      const target = endTimeRef.current;
      if (target === null) return;
      const left = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setRemaining(left);

      if (left <= 0) {
        window.clearInterval(id);
        endTimeRef.current = null;
        setRemaining(null);
        setFinishedAlert(true);
        playAlarm(alarmStyle);
        navigator.vibrate?.([300, 90, 300, 90, 550]);

        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("NEXT SET - GIVE EVERYTHING", {
            body: slotLabel + ": rest is over. Attack the next set.",
          });
        }

        if (repeatRing) {
          if (repeatRef.current !== null) window.clearInterval(repeatRef.current);
          repeatRef.current = window.setInterval(() => {
            playAlarm(alarmStyle);
            navigator.vibrate?.([250, 120, 250]);
          }, 3200);
        }
      }
    }, 200);

    return () => window.clearInterval(id);
  }, [remaining, alarmStyle, repeatRing, slotLabel]);

  function silenceAlert() {
    setFinishedAlert(false);
    if (repeatRef.current !== null) {
      window.clearInterval(repeatRef.current);
      repeatRef.current = null;
    }
  }

  function syncInputs(sec: number) {
    setDuration(sec);
    setCustomSec(String(sec));
    setCustomMinInput(String(Math.floor(sec / 60)));
    setCustomSecPart(String(sec % 60));
  }

  async function startTimer(seconds: number) {
    silenceAlert();
    const safe = Math.max(5, Math.min(900, Math.round(seconds)));
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    syncInputs(safe);
    endTimeRef.current = Date.now() + safe * 1000;
    setRemaining(safe);
    setOpen(false);
  }

  function stopTimer() {
    silenceAlert();
    endTimeRef.current = null;
    setRemaining(null);
  }

  const mmss = formatMmSs(remaining !== null ? remaining : duration);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => {
          if (finishedAlert) {
            silenceAlert();
            return;
          }
          setOpen((v) => !v);
        }}
        className={
          "flex min-w-[108px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition cursor-pointer tabular-nums-ui " +
          (finishedAlert
            ? "animate-bounce border-emerald-300 bg-emerald-500/35 text-emerald-100 shadow-[0_0_32px_rgba(16,185,129,0.75)]"
            : remaining !== null
            ? "border-emerald-400/80 bg-emerald-500/20 text-emerald-100"
            : "border-emerald-400/35 bg-[#11171f] text-white hover:border-emerald-300")
        }
      >
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
          {finishedAlert ? "CRUSH NEXT SET!" : remaining !== null ? "RESTING" : "EDIT TIMER"}
        </span>
        <span className="text-sm font-extrabold">{mmss}</span>
      </button>

      {open && (
        <div className="fixed left-1/2 top-1/2 z-50 w-80 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-emerald-400/45 bg-[#0c1116] p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                Rest Timer &amp; Call
              </div>
              <div className="text-[11px] text-[#9AA4B2]">{slotLabel}</div>
            </div>
            <button
              type="button"
              onClick={() => playAlarm(alarmStyle)}
              className="rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-100 cursor-pointer"
            >
              Test Ring
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px]">
            {(
              [
                ["rack_call", "Rack Call"],
                ["iron_bell", "Iron Bell"],
                ["war_horn", "War Horn"],
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAlarmStyle(id);
                  playAlarm(id);
                }}
                className={
                  "rounded-lg border py-1.5 font-bold cursor-pointer " +
                  (alarmStyle === id
                    ? "border-emerald-300 bg-emerald-500/25 text-white"
                    : "border-white/10 bg-[#141b22] text-[#9AA4B2]")
                }
              >
                {text}
              </button>
            ))}
          </div>

          <label className="mt-2.5 flex items-center justify-between rounded-lg border border-white/10 bg-[#121820] px-3 py-2 text-xs text-white cursor-pointer">
            <span>Repeat ring until I tap</span>
            <input
              type="checkbox"
              checked={repeatRing}
              onChange={(e) => setRepeatRing(e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>

          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => void startTimer(sec)}
                className={
                  "rounded-lg border py-1.5 text-xs font-bold cursor-pointer tabular-nums-ui " +
                  (duration === sec
                    ? "border-emerald-300 bg-emerald-500/20 text-emerald-100"
                    : "border-white/10 bg-[#141b22] text-white")
                }
              >
                {sec}s
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const mins = Math.max(0, Number(customMinInput) || 0);
              const secs = Math.max(0, Number(customSecPart) || 0);
              const total = mins * 60 + secs;
              void startTimer(total > 0 ? total : duration);
            }}
            className="mt-3 grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1.5"
          >
            <input
              type="number"
              min={0}
              max={15}
              value={customMinInput}
              onChange={(e) => setCustomMinInput(e.target.value)}
              aria-label="Minutes"
              placeholder="Min"
              className="w-full rounded-lg border border-white/15 bg-[#080a0d] px-2 py-2 text-center text-xs font-bold text-white tabular-nums-ui"
            />
            <span className="text-xs font-bold text-[#9AA4B2]">:</span>
            <input
              type="number"
              min={0}
              max={59}
              value={customSecPart}
              onChange={(e) => setCustomSecPart(e.target.value)}
              aria-label="Seconds"
              placeholder="Sec"
              className="w-full rounded-lg border border-white/15 bg-[#080a0d] px-2 py-2 text-center text-xs font-bold text-white tabular-nums-ui"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-extrabold text-[#05110B] cursor-pointer"
            >
              Start
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void startTimer(Number(customSec) || duration);
            }}
            className="mt-2 flex gap-2"
          >
            <input
              type="number"
              min={5}
              max={900}
              value={customSec}
              onChange={(e) => setCustomSec(e.target.value)}
              placeholder="Total seconds"
              className="w-full rounded-lg border border-white/15 bg-[#080a0d] px-3 py-1.5 text-xs font-bold text-white tabular-nums-ui"
            />
            <button
              type="submit"
              className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              Set Sec
            </button>
          </form>

          <div className="mt-2.5 flex gap-2">
            {remaining !== null && (
              <button
                type="button"
                onClick={stopTimer}
                className="flex-1 rounded-lg border border-rose-400/35 bg-rose-500/15 py-1.5 text-xs font-bold text-rose-200 cursor-pointer"
              >
                Stop
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-lg border border-white/15 bg-white/5 py-1.5 text-xs font-semibold text-[#C6CED8] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
