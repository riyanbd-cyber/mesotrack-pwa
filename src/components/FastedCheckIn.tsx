'use client';

import { useEffect, useRef, useState } from 'react';

export type CheckInAngle = 'front' | 'right' | 'back' | 'left';
type DayNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const ANGLES: { key: CheckInAngle; label: string; tip: string }[] = [
  { key: 'front', label: 'Front', tip: 'Face the camera. Feet shoulder-width, arms slightly out.' },
  { key: 'right', label: 'Right Side', tip: 'Turn right side to camera. Keep head level, stand tall.' },
  { key: 'back', label: 'Back', tip: 'Face away from camera. Relax shoulders level.' },
  { key: 'left', label: 'Left Side', tip: 'Turn left side to camera. Match right-side distance.' },
];

export type CheckInWeek = {
  weekNumber: number;
  date: string;
  weight: string;
  photos: Partial<Record<CheckInAngle, string>>;
};

type Props = {
  compactButton?: boolean;
  buttonLabel?: string;
  clientId: string;
  clientName: string;
  isCoach: boolean;
  activeDay: DayNumber;
  checkInDay: DayNumber;
  onCheckInDayChange: (day: DayNumber) => void;
};

const storageKey = (clientId: string) => `mesotrack_fasted_checkins_${clientId}`;

const makeDefaultWeeks = (): CheckInWeek[] => [
  { weekNumber: 1, date: '2026-12-05', weight: '86.2', photos: {} },
  { weekNumber: 2, date: '2026-12-12', weight: '85.4', photos: {} },
  { weekNumber: 3, date: '2026-12-19', weight: '84.6', photos: {} },
];

function PoseSilhouette({ angle }: {
  compactButton?: boolean;
  buttonLabel?: string; angle: CheckInAngle }) {
  const isSide = angle === 'left' || angle === 'right';
  const flip = angle === 'left' ? 'translate(200,0) scale(-1, 1)' : undefined;

  return (
    <svg
      viewBox="0 0 200 420"
      className="h-[86%] w-auto max-w-[78%] pointer-events-none select-none opacity-85"
      fill="none"
    >
      <line x1="12" y1="30" x2="188" y2="30" stroke="#34d399" strokeWidth="1.4" strokeDasharray="5 5" />
      <text x="16" y="24" fill="#34d399" fontSize="9" fontWeight="700" letterSpacing="0.08em">HEAD</text>

      <line x1="12" y1="394" x2="188" y2="394" stroke="#34d399" strokeWidth="1.4" strokeDasharray="5 5" />
      <text x="16" y="408" fill="#34d399" fontSize="9" fontWeight="700" letterSpacing="0.08em">FEET</text>

      <line x1="100" y1="14" x2="100" y2="408" stroke="#38bdf8" strokeWidth="1.1" strokeDasharray="4 6" />
      <text x="104" y="24" fill="#38bdf8" fontSize="8" fontWeight="700" letterSpacing="0.08em">CENTER</text>

      <g transform={flip} fill="rgba(255,255,255,0.06)" stroke="#e4e4e7" strokeWidth="1.8" strokeLinejoin="round">
        {isSide ? (
          <>
            <ellipse cx="102" cy="56" rx="16" ry="22" />
            <path d="M94 78 L108 78 C116 90 120 112 118 138 C116 156 122 176 118 196 C115 210 120 226 117 244 L112 316 C114 342 110 368 112 384 L122 390 L122 394 L90 394 L90 384 C94 366 90 338 92 312 L86 244 C82 222 86 202 84 184 C80 162 82 136 86 112 C88 98 90 88 94 78 Z" />
          </>
        ) : (
          <>
            <ellipse cx="100" cy="56" rx="17" ry="22" />
            <path d="M91 77 L109 77 C113 88 128 96 144 106 C152 112 156 124 156 144 L158 188 C158 198 156 212 152 222 L144 220 C145 206 144 190 142 176 L138 140 C136 130 132 128 130 142 C128 164 124 182 122 198 C126 216 132 238 130 264 L124 320 C126 346 124 368 122 384 L134 390 L134 394 L106 394 L106 382 L104 320 L102 260 L100 242 L98 260 L96 320 L94 382 L94 394 L66 394 L66 390 L78 384 C76 368 74 346 76 320 L70 264 C68 238 74 216 78 198 C76 182 72 164 70 142 C68 128 64 130 62 140 L58 176 C56 190 55 206 56 220 L48 222 C44 212 42 198 42 188 L44 144 C44 124 48 112 56 106 C72 96 87 88 91 77 Z" />
          </>
        )}
      </g>
    </svg>
  );
}

export default function FastedCheckIn({
  compactButton = false,
  buttonLabel = 'Fasted Check-In',
  clientId,
  clientName,
  isCoach,
  activeDay,
  checkInDay,
  onCheckInDayChange,
}: Props) {
  const [weeks, setWeeks] = useState<CheckInWeek[]>(makeDefaultWeeks);
  const [cameraTarget, setCameraTarget] = useState<{ weekNumber: number; angle: CheckInAngle } | null>(null);
  const [timerSec, setTimerSec] = useState<0 | 5 | 10>(5);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [camError, setCamError] = useState('');
  const [isOpen, setIsOpen] = useState(!compactButton);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [showGhost, setShowGhost] = useState(true);
  const [previewImg, setPreviewImg] = useState<{ url: string; title: string } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadRef = useRef<{ weekNumber: number; angle: CheckInAngle } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(clientId));
      setWeeks(raw ? JSON.parse(raw) : makeDefaultWeeks());
    } catch {
      setWeeks(makeDefaultWeeks());
    }
  }, [clientId]);

  const persistWeeks = (next: CheckInWeek[]) => {
    setWeeks(next);
    try {
      localStorage.setItem(storageKey(clientId), JSON.stringify(next));
    } catch {}
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCountdown(null);
    setCamError('');
  };

  useEffect(() => {
    if (!cameraTarget) {
      stopCamera();
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch {
        setCamError('Camera permission denied or unavailable. Use "Upload from Gallery" instead.');
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraTarget, facingMode]);

  const savePhoto = (weekNumber: number, angle: CheckInAngle, dataUrl: string) => {
    persistWeeks(
      weeks.map((w) =>
        w.weekNumber === weekNumber ? { ...w, photos: { ...w.photos, [angle]: dataUrl } } : w
      )
    );
  };

  const removePhoto = (weekNumber: number, angle: CheckInAngle) => {
    persistWeeks(
      weeks.map((w) => {
        if (w.weekNumber !== weekNumber) return w;
        const nextPhotos = { ...w.photos };
        delete nextPhotos[angle];
        return { ...w, photos: nextPhotos };
      })
    );
  };

  const captureFrame = () => {
    if (!cameraTarget || !videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const maxW = 540;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    canvas.width = Math.round((video.videoWidth || 480) * scale);
    canvas.height = Math.round((video.videoHeight || 640) * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    savePhoto(cameraTarget.weekNumber, cameraTarget.angle, canvas.toDataURL('image/jpeg', 0.72));
    setCameraTarget(null);
  };

  const handleShutter = () => {
    if (timerSec === 0) return captureFrame();
    setCountdown(timerSec);
    let left = timerSec;
    const id = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(id);
        setCountdown(null);
        captureFrame();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const triggerGalleryUpload = (weekNumber: number, angle: CheckInAngle) => {
    pendingUploadRef.current = { weekNumber, angle };
    fileInputRef.current?.click();
  };

  const onFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = pendingUploadRef.current;
    e.target.value = '';
    if (!file || !target) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 540;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        savePhoto(target.weekNumber, target.angle, canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addWeek = () => {
    const nextNum = (weeks[weeks.length - 1]?.weekNumber ?? 0) + 1;
    const today = new Date().toISOString().slice(0, 10);
    persistWeeks([...weeks, { weekNumber: nextNum, date: today, weight: '', photos: {} }]);
  };

  const currentWeek = weeks[weeks.length - 1];
  const isCheckInDay = activeDay === checkInDay;
  const activeAngleMeta = ANGLES.find((a) => a.key === cameraTarget?.angle);
  const prevWeekPhoto = cameraTarget
    ? [...weeks]
        .filter((w) => w.weekNumber < cameraTarget.weekNumber && w.photos[cameraTarget.angle])
        .sort((a, b) => b.weekNumber - a.weekNumber)[0]?.photos[cameraTarget.angle]
    : undefined;

  if (compactButton && !isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
      >
        <span>{buttonLabel}</span>
      </button>
    );
  }

  return (
    <div className={compactButton ? 'fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm' : ''}>
      <div className={compactButton ? 'relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-emerald-500/30 bg-emerald-500/15 p-4 shadow-2xl' : ''}>
        {compactButton && (
          <div className="mb-3 flex items-center justify-between border-b border-emerald-500/30 pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              {buttonLabel}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/15"
            >
              Close
            </button>
          </div>
        )}
    <div className="rounded-2xl border border-emerald-500/30 bg-[#111618] p-5 space-y-4">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onFileSelected} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/30 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-white">Fasted Physique Check-Ins · {clientName}</h2>
            {isCheckInDay && (
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Today is Check-In Day
              </span>
            )}
          </div>
          <p className="text-xs text-emerald-200 mt-0.5">
            {isCoach
              ? 'Scroll sideways to compare Front, Right, Back & Left from Week 1 to Week 20+.'
              : 'Upload your 4 fasted morning photos using the camera framing guide.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCoach && (
            <label className="flex items-center gap-2 text-xs text-emerald-200">
              <span>Check-In Day:</span>
              <select
                value={checkInDay}
                onChange={(e) => onCheckInDayChange(Number(e.target.value) as DayNumber)}
                className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1.5 text-xs font-semibold text-white"
              >
                {([1, 2, 3, 4, 5, 6, 7] as DayNumber[]).map((d) => (
                  <option key={d} value={d}>Day {d}</option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={addWeek}
            className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-black hover:bg-emerald-500/15"
          >
            + Add Week
          </button>
        </div>
      </div>

      {!isCoach && currentWeek && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Week {currentWeek.weekNumber} Fasted Upload · Day {checkInDay}
              </p>
              <p className="text-[11px] text-emerald-200">
                Take photos fasted in consistent lighting with the framing silhouette.
              </p>
            </div>
            <input
              value={currentWeek.weight}
              onChange={(e) =>
                persistWeeks(
                  weeks.map((w) =>
                    w.weekNumber === currentWeek.weekNumber ? { ...w, weight: e.target.value } : w
                  )
                )
              }
              placeholder="Fasted kg"
              className="w-28 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1.5 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ANGLES.map((angle) => {
              const photo = currentWeek.photos[angle.key];
              return (
                <div key={angle.key} className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-2 flex flex-col gap-2">
                  <p className="text-[11px] font-semibold text-emerald-200 text-center">{angle.label}</p>
                  <div className="aspect-[3/4] w-full rounded-lg bg-emerald-500/15 overflow-hidden flex items-center justify-center">
                    {photo ? (
                      <img
                        src={photo}
                        alt={angle.label}
                        onClick={() => setPreviewImg({ url: photo, title: `Week ${currentWeek.weekNumber} · ${angle.label}` })}
                        className="h-full w-full object-cover cursor-pointer"
                      />
                    ) : (
                      <span className="text-[10px] text-emerald-200">No photo</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCameraTarget({ weekNumber: currentWeek.weekNumber, angle: angle.key })}
                    className="rounded-lg bg-emerald-500 py-1.5 text-[11px] font-semibold text-black hover:bg-emerald-400"
                  >
                    {photo ? 'Retake w/ Guide' : 'Camera w/ Guide'}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerGalleryUpload(currentWeek.weekNumber, angle.key)}
                    className="rounded-lg border border-emerald-500/30 py-1 text-[10px] text-emerald-200 hover:border-emerald-500/30"
                  >
                    Upload Gallery
                  </button>
                  {photo && (
                    <button
                      type="button"
                      onClick={() => removePhoto(currentWeek.weekNumber, angle.key)}
                      className="rounded-lg border border-emerald-500/30 py-1 text-[10px] text-emerald-200 hover:bg-emerald-500/15"
                    >
                      Remove Photo
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="overflow-x-auto pb-2">
        <div className="min-w-max border border-emerald-500/30 rounded-xl overflow-hidden">
          <div className="flex border-b border-emerald-500/30 bg-emerald-500/15">
            <div className="sticky left-0 z-10 w-24 shrink-0 border-r border-emerald-500/30 bg-emerald-500/15 p-3 flex items-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">Angle</span>
            </div>
            {weeks.map((week) => (
              <div key={week.weekNumber} className="w-36 shrink-0 border-r border-emerald-500/30 p-2.5 space-y-1 last:border-r-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Week {week.weekNumber}</span>
                  <span className="text-[10px] text-emerald-400 font-semibold">{week.weight ? `${week.weight} kg` : '—'}</span>
                </div>
                <p className="text-[10px] text-emerald-200">{week.date}</p>
              </div>
            ))}
          </div>

          {ANGLES.map((angle) => (
            <div key={angle.key} className="flex border-b border-emerald-500/30 last:border-b-0 bg-[#0d1113]">
              <div className="sticky left-0 z-10 w-24 shrink-0 border-r border-emerald-500/30 bg-[#111618] p-3 flex items-center">
                <span className="text-xs font-semibold text-emerald-200">{angle.label}</span>
              </div>
              {weeks.map((week) => {
                const photo = week.photos[angle.key];
                return (
                  <div key={`${week.weekNumber}-${angle.key}`} className="w-36 shrink-0 border-r border-emerald-500/30 p-2 last:border-r-0 flex flex-col gap-1.5">
                    <div className="aspect-[3/4] w-full rounded-lg bg-emerald-500/15 border border-emerald-500/30 overflow-hidden flex items-center justify-center">
                      {photo ? (
                        <img
                          src={photo}
                          alt={`Week ${week.weekNumber} ${angle.label}`}
                          onClick={() => setPreviewImg({ url: photo, title: `Week ${week.weekNumber} · ${angle.label} (${week.weight || '—'} kg)` })}
                          className="h-full w-full object-cover cursor-pointer"
                        />
                      ) : (
                        <span className="text-[10px] text-emerald-200">Empty</span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setCameraTarget({ weekNumber: week.weekNumber, angle: angle.key })}
                        className="flex-1 rounded bg-emerald-500/15 border border-emerald-500/30 py-1 text-[10px] text-emerald-200 hover:border-emerald-500/50 hover:text-emerald-300"
                      >
                        Cam
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerGalleryUpload(week.weekNumber, angle.key)}
                        className="flex-1 rounded bg-emerald-500/15 border border-emerald-500/30 py-1 text-[10px] text-emerald-200 hover:border-emerald-500/30 hover:text-emerald-200"
                      >
                        Upload
                      </button>
                    </div>
                    {photo && (
                      <button
                        type="button"
                        onClick={() => removePhoto(week.weekNumber, angle.key)}
                        className="w-full rounded bg-emerald-500/15 border border-emerald-500/30 py-1 text-[10px] text-emerald-200 hover:bg-emerald-500/15"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {cameraTarget && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-between p-4">
          <div className="w-full max-w-md flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-white">Week {cameraTarget.weekNumber} · {activeAngleMeta?.label} Shot</p>
              <p className="text-[11px] text-emerald-200">{activeAngleMeta?.tip}</p>
            </div>
            <div className="flex items-center gap-2">
              {prevWeekPhoto && (
                <button
                  type="button"
                  onClick={() => setShowGhost((g) => !g)}
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    showGhost
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                      : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  Ghost: {showGhost ? 'ON' : 'OFF'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-emerald-200 font-semibold"
              >
                {facingMode === 'user' ? 'Back Cam' : 'Front Cam'}
              </button>
              <button
                type="button"
                onClick={() => setCameraTarget(null)}
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-emerald-200"
              >
                Close
              </button>
            </div>
          </div>

          <div className="relative flex-1 w-full max-w-md my-3 rounded-2xl overflow-hidden bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            {camError ? (
              <p className="text-xs text-emerald-200 text-center px-6">{camError}</p>
            ) : (
              <>
                <video ref={videoRef} autoPlay playsInline muted className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`} />
                {showGhost && prevWeekPhoto && (
                  <img
                    src={prevWeekPhoto}
                    alt="Previous week ghost"
                    className={`absolute inset-0 h-full w-full object-cover opacity-25 pointer-events-none ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                  />
                )}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <PoseSilhouette angle={cameraTarget.angle} />
                </div>
                {countdown !== null && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <span className="text-7xl font-bold text-emerald-400">{countdown}</span>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="w-full max-w-md flex items-center justify-between gap-3">
            <div className="flex gap-1 bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-1 text-xs">
              {([0, 5, 10] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTimerSec(s)}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${timerSec === s ? 'bg-emerald-500/15 text-black' : 'text-emerald-200'}`}
                >
                  {s === 0 ? 'Now' : `${s}s`}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleShutter}
              disabled={Boolean(camError) || countdown !== null}
              className="flex-1 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-40"
            >
              {countdown !== null ? `Capturing in ${countdown}...` : 'Capture Photo'}
            </button>
          </div>
        </div>
      )}

      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
        >
          <p className="text-xs font-semibold text-emerald-200 mb-3">{previewImg.title}</p>
          <img
            src={previewImg.url}
            alt={previewImg.title}
            className="max-h-[80vh] max-w-full rounded-xl border border-emerald-500/30 object-contain"
          />
        </div>
      )}
    </div>
      </div>
    </div>
  );
}
