import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Coffee,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { FocusModeType, FocusSessionRecord } from '../types/bosluk';

const TIMER_STORAGE_KEY = 'bosluk_focus_brew_timer_v2';
const TICK_SOUND_STORAGE_KEY = 'bosluk_focus_tick_sound_v1';

interface PersistedTimerState {
  mode: FocusModeType;
  durationMinutes: number;
  endTimestamp: number | null;
  pausedRemainingSec: number | null;
  startedAt: number;
  isPaused: boolean;
}

export interface FocusBrewController {
  selectedMode: FocusModeType;
  durationMinutes: number;
  activeTimer: PersistedTimerState | null;
  remainingSec: number;
  isRunning: boolean;
  isPaused: boolean;
  hasActive: boolean;
  progress: number;
  finishedBanner: string | null;
  tickSoundEnabled: boolean;
  setTickSoundEnabled: (enabled: boolean) => void;
  toggleTickSound: () => void;
  setMinutes: (minutes: number, playTick?: boolean) => void;
  selectPreset: (mode: FocusModeType) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  dismissBanner: () => void;
}

function clampMinutes(val: number): number {
  if (!Number.isFinite(val)) return 15;
  return Math.max(1, Math.min(60, Math.round(val)));
}

function readTimerState(): PersistedTimerState | null {
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    if (!parsed || typeof parsed.durationMinutes !== 'number') return null;
    if (parsed.isPaused && typeof parsed.pausedRemainingSec === 'number') {
      return {
        mode: parsed.mode === 'tea' || parsed.mode === 'coffee' ? parsed.mode : 'custom',
        durationMinutes: clampMinutes(parsed.durationMinutes),
        endTimestamp: null,
        pausedRemainingSec: Math.max(0, Math.round(parsed.pausedRemainingSec)),
        startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
        isPaused: true,
      };
    }
    if (typeof parsed.endTimestamp === 'number') {
      return {
        mode: parsed.mode === 'tea' || parsed.mode === 'coffee' ? parsed.mode : 'custom',
        durationMinutes: clampMinutes(parsed.durationMinutes),
        endTimestamp: parsed.endTimestamp,
        pausedRemainingSec: null,
        startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
        isPaused: false,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeTimerState(state: PersistedTimerState | null): void {
  try {
    if (!state) {
      window.localStorage.removeItem(TIMER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

function readTickSoundPref(): boolean {
  try {
    const raw = window.localStorage.getItem(TICK_SOUND_STORAGE_KEY);
    if (raw === null) return true; // default ON
    return raw === '1';
  } catch {
    return true;
  }
}

function writeTickSoundPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(TICK_SOUND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

// Shared AudioContext singleton to avoid browser context limit
let sharedAudioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Very soft mechanical click emitted when crossing a minute notch on the dial */
function playDialClick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.018);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1050, now);
    filter.Q.setValueAtTime(2.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
  } catch {
    // ignore audio restrictions
  }
}

/** Soft, warm nostalgic oven/clock escapement "tık-tık" while timer runs */
function playClockTick(isSecondBeat: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const baseFreq = isSecondBeat ? 620 : 790;
    const bufferSize = Math.floor(ctx.sampleRate * 0.018);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      const env = Math.exp(-i / (bufferSize * 0.22));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.Q.setValueAtTime(3.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isSecondBeat ? 0.028 : 0.036, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Subtle warm woody body tone
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isSecondBeat ? 260 : 310, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.018);
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.exponentialRampToValueAtTime(0.016, now + 0.002);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.024);
  } catch {
    // ignore audio restrictions
  }
}

function playGentleChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.24);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + idx * 0.24);
      gain.gain.exponentialRampToValueAtTime(0.085, ctx.currentTime + idx * 0.24 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.24 + 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.24);
      osc.stop(ctx.currentTime + idx * 0.24 + 1.2);
    });
  } catch {
    // ignore audio restrictions
  }
}

export function formatFocusClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useFocusBrewController(
  onCompleteSession: (params: {
    mode: FocusModeType;
    durationMinutes: number;
    xpEarned: number;
  }) => Promise<void> | void
): FocusBrewController {
  const initialSaved = useMemo(() => readTimerState(), []);
  const [selectedMode, setSelectedMode] = useState<FocusModeType>(initialSaved?.mode ?? 'tea');
  const [durationMinutes, setDurationMinutes] = useState<number>(initialSaved?.durationMinutes ?? 15);
  const [activeTimer, setActiveTimer] = useState<PersistedTimerState | null>(initialSaved);
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    if (!initialSaved) return 15 * 60;
    if (initialSaved.isPaused && typeof initialSaved.pausedRemainingSec === 'number') {
      return initialSaved.pausedRemainingSec;
    }
    if (initialSaved.endTimestamp) {
      return Math.max(0, Math.ceil((initialSaved.endTimestamp - Date.now()) / 1000));
    }
    return initialSaved.durationMinutes * 60;
  });
  const [finishedBanner, setFinishedBanner] = useState<string | null>(null);
  const [tickSoundEnabled, setTickSoundState] = useState<boolean>(() => readTickSoundPref());

  const completedRef = useRef<number | null>(null);
  const lastTickSecondRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onCompleteSession);
  const tickSoundRef = useRef(tickSoundEnabled);

  useEffect(() => {
    onCompleteRef.current = onCompleteSession;
  }, [onCompleteSession]);

  useEffect(() => {
    tickSoundRef.current = tickSoundEnabled;
  }, [tickSoundEnabled]);

  const setTickSoundEnabled = useCallback((enabled: boolean) => {
    setTickSoundState(enabled);
    writeTickSoundPref(enabled);
  }, []);

  const toggleTickSound = useCallback(() => {
    setTickSoundState((prev) => {
      const next = !prev;
      writeTickSoundPref(next);
      return next;
    });
  }, []);

  const finalizeSession = useCallback((timer: PersistedTimerState) => {
    if (completedRef.current === timer.startedAt) return;
    completedRef.current = timer.startedAt;
    lastTickSecondRef.current = null;
    writeTimerState(null);
    setActiveTimer(null);
    setRemainingSec(timer.durationMinutes * 60);
    setSelectedMode(timer.mode);
    setDurationMinutes(timer.durationMinutes);
    const label =
      timer.mode === 'tea'
        ? 'Çay'
        : timer.mode === 'coffee'
        ? 'Kahve'
        : `${timer.durationMinutes} dk odak`;
    setFinishedBanner(`${label} molası tamamlandı. Zihnine sağlık — +25 XP eklendi.`);
    playGentleChime();
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('BOŞLUK · Odak Modu', {
          body: `${label} zamanlayıcısı tamamlandı (+25 XP).`,
        });
      } catch {
        // ignore notification restrictions inside iframes
      }
    }
    void onCompleteRef.current({
      mode: timer.mode,
      durationMinutes: timer.durationMinutes,
      xpEarned: 25,
    });
  }, []);

  // Live countdown interval + soft escapement tick-tock across all tabs
  useEffect(() => {
    if (!activeTimer || activeTimer.isPaused || !activeTimer.endTimestamp) {
      lastTickSecondRef.current = null;
      return;
    }

    const tick = () => {
      if (!activeTimer.endTimestamp) return;
      const left = Math.ceil((activeTimer.endTimestamp - Date.now()) / 1000);
      if (left <= 0) {
        setRemainingSec(0);
        finalizeSession(activeTimer);
        return;
      }
      setRemainingSec(left);
      if (lastTickSecondRef.current !== null && lastTickSecondRef.current !== left) {
        if (tickSoundRef.current) {
          playClockTick(left % 2 === 0);
        }
      }
      lastTickSecondRef.current = left;
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [activeTimer, finalizeSession]);

  const setMinutes = useCallback(
    (minutes: number, playTick = false) => {
      if (activeTimer) return;
      const safe = clampMinutes(minutes);
      setDurationMinutes((prev) => {
        if (playTick && prev !== safe && tickSoundRef.current) {
          playDialClick();
        }
        return safe;
      });
      setSelectedMode(safe === 15 ? 'tea' : safe === 25 ? 'coffee' : 'custom');
      setRemainingSec(safe * 60);
      setFinishedBanner(null);
    },
    [activeTimer]
  );

  const selectPreset = useCallback(
    (mode: FocusModeType) => {
      if (activeTimer) return;
      const mins = mode === 'tea' ? 15 : mode === 'coffee' ? 25 : durationMinutes;
      setSelectedMode(mode);
      setDurationMinutes(mins);
      setRemainingSec(mins * 60);
      setFinishedBanner(null);
      if (tickSoundRef.current) playDialClick();
    },
    [activeTimer, durationMinutes]
  );

  const start = useCallback(() => {
    // Prime audio context on user gesture so countdown ticks work cleanly
    getAudioContext();
    const mins = clampMinutes(durationMinutes);
    const now = Date.now();
    const next: PersistedTimerState = {
      mode: selectedMode,
      durationMinutes: mins,
      startedAt: now,
      endTimestamp: now + mins * 60 * 1000,
      pausedRemainingSec: null,
      isPaused: false,
    };
    completedRef.current = null;
    lastTickSecondRef.current = mins * 60;
    setFinishedBanner(null);
    writeTimerState(next);
    setActiveTimer(next);
    setRemainingSec(mins * 60);
  }, [durationMinutes, selectedMode]);

  const pause = useCallback(() => {
    if (!activeTimer || activeTimer.isPaused) return;
    const left = activeTimer.endTimestamp
      ? Math.max(1, Math.ceil((activeTimer.endTimestamp - Date.now()) / 1000))
      : remainingSec;
    const next: PersistedTimerState = {
      ...activeTimer,
      endTimestamp: null,
      pausedRemainingSec: left,
      isPaused: true,
    };
    writeTimerState(next);
    setActiveTimer(next);
    setRemainingSec(left);
  }, [activeTimer, remainingSec]);

  const resume = useCallback(() => {
    if (!activeTimer || !activeTimer.isPaused) return;
    getAudioContext();
    const left = Math.max(1, activeTimer.pausedRemainingSec ?? remainingSec);
    const next: PersistedTimerState = {
      ...activeTimer,
      endTimestamp: Date.now() + left * 1000,
      pausedRemainingSec: null,
      isPaused: false,
    };
    lastTickSecondRef.current = left;
    writeTimerState(next);
    setActiveTimer(next);
    setRemainingSec(left);
  }, [activeTimer, remainingSec]);

  const cancel = useCallback(() => {
    lastTickSecondRef.current = null;
    writeTimerState(null);
    setActiveTimer(null);
    setRemainingSec(clampMinutes(durationMinutes) * 60);
  }, [durationMinutes]);

  const dismissBanner = useCallback(() => setFinishedBanner(null), []);

  const totalSec = (activeTimer?.durationMinutes ?? durationMinutes) * 60;
  const progress = activeTimer
    ? Math.max(0, Math.min(1, 1 - remainingSec / Math.max(1, totalSec)))
    : Math.max(0, Math.min(1, durationMinutes / 60));

  return {
    selectedMode,
    durationMinutes,
    activeTimer,
    remainingSec,
    isRunning: Boolean(activeTimer && !activeTimer.isPaused),
    isPaused: Boolean(activeTimer && activeTimer.isPaused),
    hasActive: Boolean(activeTimer),
    progress,
    finishedBanner,
    tickSoundEnabled,
    setTickSoundEnabled,
    toggleTickSound,
    setMinutes,
    selectPreset,
    start,
    pause,
    resume,
    cancel,
    dismissBanner,
  };
}

interface FocusBrewViewProps {
  controller: FocusBrewController;
  recentSessions: FocusSessionRecord[];
}

export const FocusBrewView: React.FC<FocusBrewViewProps> = ({
  controller,
  recentSessions,
}) => {
  const {
    selectedMode,
    durationMinutes,
    activeTimer,
    remainingSec,
    isRunning,
    isPaused,
    hasActive,
    progress,
    finishedBanner,
    tickSoundEnabled,
    toggleTickSound,
    setMinutes,
    selectPreset,
    start,
    pause,
    resume,
    cancel,
  } = controller;

  const dialRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  const updateMinutesFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!dialRef.current || hasActive) return;
      const rect = dialRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      // 0 deg at 12 o'clock, clockwise 0..360
      let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
      if (angle < 0) angle += 360;
      const rawMins = Math.round((angle / 360) * 60);
      const mins = rawMins === 0 ? 60 : Math.max(1, Math.min(60, rawMins));
      setMinutes(mins, true);
    },
    [hasActive, setMinutes]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (hasActive) return;
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateMinutesFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || hasActive) return;
    updateMinutesFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already released
    }
  };

  const handleRequestNotify = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const perm = await Notification.requestPermission();
      setNotifyEnabled(perm === 'granted');
    } catch {
      setNotifyEnabled(false);
    }
  };

  const brewMode = activeTimer?.mode ?? selectedMode;
  const displayMinutes = activeTimer ? Math.max(0, remainingSec / 60) : durationMinutes;
  const dialFraction = hasActive ? displayMinutes / 60 : durationMinutes / 60;
  const dialAngleDeg = dialFraction * 360;
  const dialAngleRad = ((dialAngleDeg - 90) * Math.PI) / 180;

  const dialRadius = 86;
  const knobX = 100 + dialRadius * Math.cos(dialAngleRad);
  const knobY = 100 + dialRadius * Math.sin(dialAngleRad);
  const ringCircumference = 2 * Math.PI * dialRadius;
  const arcDashOffset = ringCircumference * (1 - Math.max(0, Math.min(1, dialFraction)));

  const liquidHeight = hasActive
    ? brewMode === 'coffee'
      ? 42 + progress * 24
      : 38 + progress * 28
    : 34 + (durationMinutes / 60) * 18;

  const tickMarks = useMemo(() => {
    return Array.from({ length: 60 }, (_, idx) => {
      const minute = idx + 1;
      const isMajor = minute % 5 === 0;
      const isQuarter = minute % 15 === 0;
      const rad = (((minute / 60) * 360 - 90) * Math.PI) / 180;
      const outerR = 96;
      const innerR = isQuarter ? 85 : isMajor ? 88 : 92;
      return {
        minute,
        isMajor,
        isQuarter,
        x1: 100 + innerR * Math.cos(rad),
        y1: 100 + innerR * Math.sin(rad),
        x2: 100 + outerR * Math.cos(rad),
        y2: 100 + outerR * Math.sin(rad),
        labelX: 100 + 109 * Math.cos(rad),
        labelY: 100 + 109 * Math.sin(rad),
      };
    });
  }, []);

  return (
    <div className="space-y-6">
      <div
        className="rounded-3xl border p-6 sm:p-8"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              Çay &amp; Kahve Odak Modu
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Orta kadranı çevirerek 1–60 dk arası ayarla. Ekran değiştirsen de zamanlayıcı arka planda sürer.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start shrink-0">
            <button
              type="button"
              onClick={toggleTickSound}
              title={tickSoundEnabled ? 'Tık sesini kapat' : 'Tık sesini aç'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors"
              style={{
                borderColor: tickSoundEnabled ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: 'var(--bg-subtle)',
                color: tickSoundEnabled ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {tickSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {tickSoundEnabled ? 'Tık Sesi Açık' : 'Tık Sesi Kapalı'}
            </button>
            {typeof Notification !== 'undefined' && (
              <button
                type="button"
                onClick={handleRequestNotify}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: notifyEnabled ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {notifyEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{notifyEnabled ? 'Bildirim Açık' : 'Bitince Bildir'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Preset Chips + 1-min Steppers */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-lg mx-auto mb-5">
          <button
            type="button"
            disabled={hasActive}
            onClick={() => selectPreset('tea')}
            className={`px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
              hasActive ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer hover:opacity-95'
            }`}
            style={{
              borderColor: selectedMode === 'tea' && durationMinutes === 15 ? 'var(--accent)' : 'var(--border-hairline)',
              backgroundColor: selectedMode === 'tea' && durationMinutes === 15 ? 'var(--bg-subtle)' : 'transparent',
              color: selectedMode === 'tea' && durationMinutes === 15 ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            Çay Demle (15 dk)
          </button>

          <button
            type="button"
            disabled={hasActive}
            onClick={() => selectPreset('coffee')}
            className={`px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
              hasActive ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer hover:opacity-95'
            }`}
            style={{
              borderColor: selectedMode === 'coffee' && durationMinutes === 25 ? 'var(--accent)' : 'var(--border-hairline)',
              backgroundColor: selectedMode === 'coffee' && durationMinutes === 25 ? 'var(--bg-subtle)' : 'transparent',
              color: selectedMode === 'coffee' && durationMinutes === 25 ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            Kahve Demle (25 dk)
          </button>
        </div>

        {/* Nostalgic Rotary Oven-Timer Dial */}
        <div className="relative w-72 h-72 sm:w-80 sm:h-80 mx-auto flex items-center justify-center my-2 select-none">
          <svg
            ref={dialRef}
            viewBox="-16 -16 232 232"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`w-full h-full touch-none ${
              hasActive ? 'cursor-default' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            role="slider"
            aria-label="Dakika çevirmeli zamanlayıcı"
            aria-valuemin={1}
            aria-valuemax={60}
            aria-valuenow={Math.round(displayMinutes)}
            tabIndex={hasActive ? -1 : 0}
            onKeyDown={(e) => {
              if (hasActive) return;
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                setMinutes(durationMinutes + 1, true);
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                setMinutes(durationMinutes - 1, true);
              }
            }}
          >
            <defs>
              <clipPath id="boslukCupClipDial">
                <path d="M72 86 L128 86 L123 130 C122 138 114 143 100 143 C86 143 78 138 77 130 Z" />
              </clipPath>
              <filter id="knobGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodOpacity="0.45" />
              </filter>
            </defs>

            {/* Subtle dial face ring */}
            <circle
              cx="100"
              cy="100"
              r="98"
              fill="var(--bg-subtle)"
              stroke="var(--border-hairline)"
              strokeWidth="1.2"
              opacity="0.45"
            />

            {/* 60 radial minute tick notches */}
            {tickMarks.map((t) => {
              const lit = hasActive
                ? t.minute <= Math.ceil(displayMinutes)
                : t.minute <= durationMinutes;
              return (
                <g key={t.minute}>
                  <line
                    x1={t.x1}
                    y1={t.y1}
                    x2={t.x2}
                    y2={t.y2}
                    stroke={lit ? 'var(--accent)' : 'var(--text-muted)'}
                    strokeWidth={t.isQuarter ? 2.4 : t.isMajor ? 1.8 : 1.05}
                    strokeLinecap="round"
                    opacity={lit ? (t.isMajor ? 0.95 : 0.7) : t.isMajor ? 0.45 : 0.25}
                  />
                  {t.isQuarter && (
                    <text
                      x={t.labelX}
                      y={t.labelY + 3.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="var(--text-muted)"
                      className="font-mono"
                    >
                      {t.minute}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Base ring track */}
            <circle
              cx="100"
              cy="100"
              r={dialRadius}
              fill="none"
              stroke="var(--border-hairline)"
              strokeWidth="6"
              opacity="0.45"
            />

            {/* Active gold-amber arc */}
            <circle
              cx="100"
              cy="100"
              r={dialRadius}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={arcDashOffset}
              transform="rotate(-90 100 100)"
              style={{ transition: isDragging ? 'none' : 'stroke-dashoffset 0.22s ease' }}
            />

            {/* Center steaming cup */}
            <g opacity={isRunning ? '0.95' : isPaused ? '0.55' : '0.4'} stroke="var(--accent)" strokeWidth="2.1" fill="none" strokeLinecap="round">
              <path d="M85 74 C82 64, 89 58, 85 48">
                {isRunning && (
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 2; 0 -6; 0 2"
                    dur="3.1s"
                    repeatCount="indefinite"
                  />
                )}
              </path>
              <path d="M100 71 C104 60, 96 53, 100 41">
                {isRunning && (
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 3; 0 -7; 0 3"
                    dur="2.7s"
                    repeatCount="indefinite"
                  />
                )}
              </path>
              <path d="M115 74 C112 65, 119 57, 115 48">
                {isRunning && (
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 2; 0 -5; 0 2"
                    dur="3.4s"
                    repeatCount="indefinite"
                  />
                )}
              </path>
            </g>

            {/* Saucer */}
            <ellipse cx="100" cy="146" rx="38" ry="6" fill="var(--bg-canvas)" stroke="var(--border-hairline)" strokeWidth="1.5" />

            {/* Cup handle */}
            <path
              d="M126 95 C142 95, 142 122, 124 123"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="4.4"
              strokeLinecap="round"
              opacity="0.88"
            />

            {/* Cup exterior */}
            <path
              d="M72 86 L128 86 L123 130 C122 138 114 143 100 143 C86 143 78 138 77 130 Z"
              fill="var(--bg-canvas)"
              stroke="var(--border-hairline)"
              strokeWidth="2.2"
            />

            {/* Steeping liquid */}
            <g clipPath="url(#boslukCupClipDial)">
              <rect
                x="68"
                y={143 - liquidHeight}
                width="64"
                height={liquidHeight + 6}
                fill={brewMode === 'coffee' ? '#5A3B28' : '#A96B2C'}
                opacity="0.92"
                style={{ transition: 'y 0.45s ease, height 0.45s ease' }}
              />
              <ellipse
                cx="100"
                cy={143 - liquidHeight}
                rx="28"
                ry="3.6"
                fill={brewMode === 'coffee' ? '#7B5439' : '#D49A4C'}
                opacity="0.86"
              />
            </g>

            {/* Cup rim */}
            <ellipse cx="100" cy="86" rx="28" ry="4.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" opacity="0.72" />

            {/* Draggable Rotary Knob Handle */}
            {!hasActive && (
              <g filter="url(#knobGlow)">
                <circle
                  cx={knobX}
                  cy={knobY}
                  r={isDragging ? 11 : 9.5}
                  fill="var(--accent)"
                  stroke="var(--bg-canvas)"
                  strokeWidth="2.8"
                  style={{ transition: isDragging ? 'none' : 'r 0.15s ease' }}
                />
                <circle cx={knobX} cy={knobY} r="3" fill="var(--accent-contrast)" opacity="0.9" />
              </g>
            )}
          </svg>
        </div>

        {/* Digital clock + 1-min precision +/- steppers */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-3">
            {!hasActive && (
              <button
                type="button"
                onClick={() => setMinutes(durationMinutes - 1, true)}
                disabled={durationMinutes <= 1}
                aria-label="1 dakika azalt"
                className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors hover:opacity-90"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
              >
                <Minus className="w-4 h-4" />
              </button>
            )}
            <div className="font-mono text-4xl sm:text-5xl font-bold tracking-wider min-w-[148px]" style={{ color: 'var(--text-primary)' }}>
              {formatFocusClock(remainingSec)}
            </div>
            {!hasActive && (
              <button
                type="button"
                onClick={() => setMinutes(durationMinutes + 1, true)}
                disabled={durationMinutes >= 60}
                aria-label="1 dakika artır"
                className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors hover:opacity-90"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
            {isRunning
              ? 'Demleniyor... Tamamlandığında +25 XP ve ağaç büyüme puanı kazanırsın.'
              : isPaused
              ? 'Duraklatıldı. Hazır olduğunda kaldığın yerden devam edebilirsin.'
              : `${durationMinutes} dakika seçildi · Kadranı sürükleyerek 1–60 dk ayarlayabilirsin.`}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
            {!hasActive ? (
              <button
                type="button"
                onClick={start}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold cursor-pointer shadow-sm transition-transform hover:scale-[1.01]"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Coffee className="w-4 h-4" />
                Demlemeyi Başlat
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={isPaused ? resume : pause}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-semibold cursor-pointer shadow-sm"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {isPaused ? 'Devam Et' : 'Duraklat'}
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl border text-sm font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  Sıfırla
                </button>
              </>
            )}
          </div>
        </div>

        {finishedBanner && (
          <div
            className="mt-5 max-w-md mx-auto rounded-2xl border px-4 py-3 flex items-center gap-2.5 text-sm"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{finishedBanner}</span>
          </div>
        )}
      </div>

      {/* Recent sessions */}
      {recentSessions.length > 0 && (
        <div
          className="rounded-3xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Son Odak Molaların
            </h3>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {recentSessions.slice(0, 6).map((s) => (
              <div
                key={s.sessionId}
                className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
              >
                <div>
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {s.mode === 'tea' ? 'Çay' : s.mode === 'coffee' ? 'Kahve' : 'Özel'} · {s.durationMinutes} dk
                  </span>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {s.dateKey}
                  </div>
                </div>
                <span className="font-bold" style={{ color: 'var(--accent)' }}>
                  +{s.xpEarned} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface FloatingFocusBrewBadgeProps {
  controller: FocusBrewController;
  onOpenFocusTab: () => void;
  variant?: 'rail' | 'mobile';
}

/** Mini steaming cup indicator: anchored in left rail below Beni Şaşırt (desktop) or tucked cleanly under header (mobile) */
export const FloatingFocusBrewBadge: React.FC<FloatingFocusBrewBadgeProps> = ({
  controller,
  onOpenFocusTab,
  variant = 'mobile',
}) => {
  if (!controller.hasActive) return null;

  const isPaused = controller.isPaused;
  const label =
    controller.activeTimer?.mode === 'tea'
      ? 'Çay'
      : controller.activeTimer?.mode === 'coffee'
      ? 'Kahve'
      : 'Odak';

  const CupIcon = (
    <svg viewBox="0 0 36 36" className="w-6 h-6 shrink-0">
      <g
        stroke="var(--accent)"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
        opacity={isPaused ? '0.4' : '0.95'}
      >
        <path d="M13 13 C11 9, 15 7, 13 4">
          {!isPaused && (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 1.5; 0 -3; 0 1.5"
              dur="2.4s"
              repeatCount="indefinite"
            />
          )}
        </path>
        <path d="M19 12 C21 8, 17 6, 19 3">
          {!isPaused && (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 2; 0 -3.5; 0 2"
              dur="2.1s"
              repeatCount="indefinite"
            />
          )}
        </path>
      </g>
      <path
        d="M8 16 H25 L23 27 C22.5 29 20 30 16.5 30 C13 30 10.5 29 10 27 Z"
        fill={controller.activeTimer?.mode === 'coffee' ? '#6F4A33' : '#B67731'}
        stroke="var(--accent)"
        strokeWidth="1.5"
      />
      <path
        d="M24.5 18.5 C29 18.5, 29 25, 23.5 25"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line x1="7" y1="31.5" x2="26" y2="31.5" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    </svg>
  );

  if (variant === 'rail') {
    return (
      <div
        className="w-full rounded-2xl border p-2 xl:p-2.5 flex flex-col gap-1.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--accent)',
        }}
      >
        <button
          type="button"
          onClick={onOpenFocusTab}
          className="w-full flex flex-col xl:flex-row items-center xl:items-center gap-1 xl:gap-2 cursor-pointer text-center xl:text-left min-w-0"
          title={`${label} · ${formatFocusClock(controller.remainingSec)} — Odak Modunu aç`}
        >
          {CupIcon}
          <div className="leading-tight min-w-0 flex-1">
            <div className="hidden xl:block text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--accent)' }}>
              {label}{isPaused ? ' · Durdu' : ''}
            </div>
            <div className="font-mono text-[10px] xl:text-sm font-bold leading-none mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {formatFocusClock(controller.remainingSec)}
            </div>
          </div>
        </button>

        <div className="flex items-center justify-center xl:justify-end gap-1 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          <button
            type="button"
            onClick={isPaused ? controller.resume : controller.pause}
            className="p-1 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text-primary)' }}
            aria-label={isPaused ? 'Devam et' : 'Duraklat'}
            title={isPaused ? 'Devam et' : 'Duraklat'}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={controller.cancel}
            className="p-1 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Zamanlayıcıyı kapat"
            title="Zamanlayıcıyı sıfırla"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="md:hidden fixed top-[3.95rem] right-3 z-30 flex items-center gap-1.5 rounded-2xl border px-2 py-1.5 shadow-lg backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 95%, transparent)',
        borderColor: 'var(--accent)',
      }}
    >
      <button
        type="button"
        onClick={onOpenFocusTab}
        className="flex items-center gap-1.5 cursor-pointer text-left pr-0.5"
        title="Odak Modunu aç"
      >
        {CupIcon}
        <div className="leading-tight">
          <div className="text-[9px] font-semibold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
            {label}{isPaused ? ' · Durdu' : ''}
          </div>
          <div className="font-mono text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {formatFocusClock(controller.remainingSec)}
          </div>
        </div>
      </button>

      <div className="flex items-center gap-0.5 border-l pl-1" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={isPaused ? controller.resume : controller.pause}
          className="p-1 rounded-lg cursor-pointer hover:opacity-80"
          style={{ color: 'var(--text-primary)' }}
          aria-label={isPaused ? 'Devam et' : 'Duraklat'}
          title={isPaused ? 'Devam et' : 'Duraklat'}
        >
          {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
        </button>
        <button
          type="button"
          onClick={controller.cancel}
          className="p-1 rounded-lg cursor-pointer hover:opacity-80"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Zamanlayıcıyı kapat"
          title="Zamanlayıcıyı sıfırla"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
