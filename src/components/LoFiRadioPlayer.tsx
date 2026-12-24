import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RadioSettingsData, RadioTrackRecord } from '../types/bosluk';

/** Delicate gold-amber waveform bars shown while audio is actively playing */
const WaveformIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <span
    className="inline-flex items-end gap-[2.5px] h-4 w-4 shrink-0 justify-center"
    aria-hidden="true"
  >
    {[
      { h: 'h-3.5', delay: '0ms' },
      { h: 'h-4', delay: '180ms' },
      { h: 'h-2.5', delay: '340ms' },
      { h: 'h-3.5', delay: '120ms' },
    ].map((bar, idx) => (
      <span
        key={idx}
        className={`w-[2.5px] rounded-full ${active ? `radio-wave-bar ${bar.h}` : 'h-1.5 opacity-55'}`}
        style={{
          backgroundColor: 'var(--accent)',
          animationDelay: active ? bar.delay : undefined,
        }}
      />
    ))}
  </span>
);

export interface LoFiRadioController {
  isReady: boolean;
  currentTrack: RadioTrackRecord | null;
  trackCount: number;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  error: string | null;
  allFailed: boolean;
  togglePlay: () => void;
  prevTrack: () => void;
  nextTrack: () => void;
  setVolume: (next: number) => void;
  toggleMute: () => void;
  audioElement: React.ReactNode;
}

/**
 * Root-level HTML5 <audio> engine shared across all responsive slots so playback
 * never stops when switching tabs or resizing between desktop and mobile layouts.
 */
export function useLoFiRadioController(
  settings: RadioSettingsData,
  tracks: RadioTrackRecord[],
  onNotify?: (message: string) => void
): LoFiRadioController {
  const [overrideTrackId, setOverrideTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shouldAutoPlayNext, setShouldAutoPlayNext] = useState(false);
  const [volume, setVolumeState] = useState(55);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allFailed, setAllFailed] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const failedIdsRef = useRef<Set<string>>(new Set());
  const skipTimerRef = useRef<number | null>(null);
  const lastLoadedUrlRef = useRef<string>('');
  const tracksRef = useRef(tracks);
  const onNotifyRef = useRef(onNotify);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);

  const currentTrack = useMemo(() => {
    if (tracks.length === 0) return null;
    if (overrideTrackId) {
      const localMatch = tracks.find((t) => t.trackId === overrideTrackId);
      if (localMatch) return localMatch;
    }
    if (settings.activeTrackId) {
      const activeMatch = tracks.find((t) => t.trackId === settings.activeTrackId);
      if (activeMatch) return activeMatch;
    }
    return tracks[0];
  }, [tracks, overrideTrackId, settings.activeTrackId]);

  const isReady = Boolean(settings.enabled && tracks.length > 0 && currentTrack);

  const clearSkipTimer = useCallback(() => {
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
  }, []);

  // Reset local override whenever admin picks a new active track
  useEffect(() => {
    setOverrideTrackId(null);
    failedIdsRef.current.clear();
    setAllFailed(false);
    setError(null);
  }, [settings.activeTrackId]);

  // Stop & unload cleanly if radio is turned off or track list is emptied
  useEffect(() => {
    const audio = audioRef.current;
    if (!isReady) {
      clearSkipTimer();
      setIsPlaying(false);
      setShouldAutoPlayNext(false);
      setError(null);
      setAllFailed(false);
      failedIdsRef.current.clear();
      lastLoadedUrlRef.current = '';
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    }
  }, [isReady, clearSkipTimer]);

  // Sync volume/mute safely to the HTML5 <audio> element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : Math.max(0, Math.min(1, volume / 100));
    audio.muted = muted;
  }, [volume, muted]);

  const selectAdjacentTrack = useCallback(
    (direction: 1 | -1, skipFailed: boolean) => {
      const list = tracksRef.current;
      if (list.length <= 1 || !currentTrack) return false;
      const startIndex = list.findIndex((t) => t.trackId === currentTrack.trackId);
      for (let offset = 1; offset < list.length; offset += 1) {
        const nextIdx =
          (((startIndex >= 0 ? startIndex : 0) + direction * offset) % list.length + list.length) %
          list.length;
        const candidate = list[nextIdx];
        if (!skipFailed || !failedIdsRef.current.has(candidate.trackId)) {
          setOverrideTrackId(candidate.trackId);
          return true;
        }
      }
      return false;
    },
    [currentTrack]
  );

  // Update <audio> src when active track changes; NEVER force autoplay on initial page load
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isReady || !currentTrack) return;

    if (lastLoadedUrlRef.current === currentTrack.audioUrl) return;
    lastLoadedUrlRef.current = currentTrack.audioUrl;

    audio.src = currentTrack.audioUrl;
    audio.volume = muted ? 0 : Math.max(0, Math.min(1, volume / 100));
    audio.muted = muted;
    audio.load();

    if (shouldAutoPlayNext && !allFailed) {
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setError(null);
          failedIdsRef.current.delete(currentTrack.trackId);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    }
  }, [isReady, currentTrack, shouldAutoPlayNext, allFailed, muted, volume]);

  const handleTrackFailure = useCallback(() => {
    if (!currentTrack || !isReady) return;
    failedIdsRef.current.add(currentTrack.trackId);
    const hasAlternative = tracksRef.current.some(
      (t) => t.trackId !== currentTrack.trackId && !failedIdsRef.current.has(t.trackId)
    );

    if (hasAlternative) {
      const msg = `"${currentTrack.title}" açılamadı, sıradaki parçaya geçiliyor...`;
      setError(msg);
      onNotifyRef.current?.(msg);
      clearSkipTimer();
      skipTimerRef.current = window.setTimeout(() => {
        setShouldAutoPlayNext(true);
        selectAdjacentTrack(1, true);
      }, 850);
    } else {
      const msg =
        tracksRef.current.length > 1
          ? 'Radyo parçaları yüklenemedi. Dosya bağlantısını kontrol et.'
          : `"${currentTrack.title}" ses dosyası açılamadı.`;
      setError(msg);
      setAllFailed(true);
      setIsPlaying(false);
      setShouldAutoPlayNext(false);
      onNotifyRef.current?.(msg);
    }
  }, [currentTrack, isReady, clearSkipTimer, selectAdjacentTrack]);

  const handleEnded = useCallback(() => {
    if (!currentTrack || !audioRef.current) return;
    if (tracksRef.current.length <= 1) {
      // Single track loops seamlessly
      audioRef.current.currentTime = 0;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
      return;
    }
    setShouldAutoPlayNext(true);
    selectAdjacentTrack(1, false);
  }, [currentTrack, selectAdjacentTrack]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !isReady || !currentTrack) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      setShouldAutoPlayNext(false);
      return;
    }

    if (allFailed) {
      failedIdsRef.current.clear();
      setAllFailed(false);
      setError(null);
      audio.src = currentTrack.audioUrl;
      audio.load();
      lastLoadedUrlRef.current = currentTrack.audioUrl;
    } else if (!audio.src || lastLoadedUrlRef.current !== currentTrack.audioUrl) {
      audio.src = currentTrack.audioUrl;
      lastLoadedUrlRef.current = currentTrack.audioUrl;
    }

    setShouldAutoPlayNext(true);
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        setError(null);
        failedIdsRef.current.delete(currentTrack.trackId);
      })
      .catch(() => {
        handleTrackFailure();
      });
  }, [isReady, currentTrack, isPlaying, allFailed, handleTrackFailure]);

  const prevTrack = useCallback(() => {
    if (!currentTrack || tracks.length <= 1) return;
    clearSkipTimer();
    failedIdsRef.current.clear();
    setAllFailed(false);
    setError(null);
    if (isPlaying) setShouldAutoPlayNext(true);
    selectAdjacentTrack(-1, false);
  }, [currentTrack, tracks.length, isPlaying, clearSkipTimer, selectAdjacentTrack]);

  const nextTrack = useCallback(() => {
    if (!currentTrack || tracks.length <= 1) return;
    clearSkipTimer();
    failedIdsRef.current.clear();
    setAllFailed(false);
    setError(null);
    if (isPlaying) setShouldAutoPlayNext(true);
    selectAdjacentTrack(1, false);
  }, [currentTrack, tracks.length, isPlaying, clearSkipTimer, selectAdjacentTrack]);

  const setVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(next)));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  useEffect(() => clearSkipTimer, [clearSkipTimer]);

  const audioElement = (
    <audio
      ref={audioRef}
      preload="none"
      onPlay={() => setIsPlaying(true)}
      onPause={() => setIsPlaying(false)}
      onEnded={handleEnded}
      onError={() => {
        if (isPlaying || shouldAutoPlayNext) {
          handleTrackFailure();
        }
      }}
      className="hidden"
    />
  );

  return {
    isReady,
    currentTrack,
    trackCount: tracks.length,
    isPlaying,
    volume,
    muted,
    error,
    allFailed,
    togglePlay,
    prevTrack,
    nextTrack,
    setVolume,
    toggleMute,
    audioElement,
  };
}

interface LoFiRadioBarProps {
  radio: LoFiRadioController;
  variant: 'rail' | 'floating';
}

/**
 * Slim, audio-only Lo-Fi mini radio bar (zero video window, zero overlap with Sohbet).
 * - 'rail' renders cleanly in the desktop right sticky column below Büyüyen Kütüphane.
 * - 'floating' renders compactly above the bottom mobile nav (< lg only).
 */
export const LoFiRadioBar: React.FC<LoFiRadioBarProps> = ({ radio, variant }) => {
  if (!radio.isReady || !radio.currentTrack) return null;

  const isRail = variant === 'rail';

  return (
    <aside
      aria-label="Lo-Fi Radyo"
      className={
        isRail
          ? 'rounded-2xl border p-3.5 space-y-2.5'
          : 'lg:hidden fixed bottom-[4.25rem] left-3 right-3 md:bottom-5 md:left-[88px] md:right-auto md:w-[320px] z-30 rounded-2xl border px-3 py-2.5 space-y-2 shadow-lg backdrop-blur-md'
      }
      style={{
        backgroundColor: isRail
          ? 'var(--bg-surface)'
          : 'color-mix(in srgb, var(--bg-surface) 95%, transparent)',
        borderColor: radio.isPlaying ? 'var(--accent)' : 'var(--border-hairline)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Top Row: Waveform + Track Title + Playback Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {radio.isPlaying ? (
            <WaveformIcon active />
          ) : (
            <Headphones className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          )}
          <div className="min-w-0 flex-1">
            <p
              className="text-xs font-semibold truncate leading-tight"
              title={radio.currentTrack.title}
            >
              {radio.currentTrack.title}
            </p>
            <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
              {radio.isPlaying ? 'Lo-Fi Radyo · Çalıyor' : 'Lo-Fi Radyo'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {radio.trackCount > 1 && (
            <button
              type="button"
              aria-label="Önceki parça"
              onClick={radio.prevTrack}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            aria-label={radio.isPlaying ? 'Duraklat' : 'Oynat'}
            onClick={radio.togglePlay}
            className="w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            {radio.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-[1px]" />}
          </button>

          {radio.trackCount > 1 && (
            <button
              type="button"
              aria-label="Sonraki parça"
              onClick={radio.nextTrack}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Row: Compact Volume / Mute */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={radio.muted || radio.volume === 0 ? 'Sesi aç' : 'Sesi kapat'}
          onClick={radio.toggleMute}
          className="w-5 h-5 inline-flex items-center justify-center cursor-pointer shrink-0"
          style={{ color: 'var(--text-secondary)' }}
        >
          {radio.muted || radio.volume === 0 ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={radio.muted ? 0 : radio.volume}
          aria-label="Radyo ses seviyesi"
          onChange={(e) => radio.setVolume(Number(e.target.value))}
          className="flex-1 h-1 cursor-pointer"
          style={{ accentColor: 'var(--accent)' }}
        />
        <span
          className="font-mono-num text-[10px] w-7 text-right shrink-0"
          style={{ color: 'var(--text-muted)' }}
        >
          {radio.muted ? 0 : radio.volume}%
        </span>
      </div>

      {/* Gentle Inline Error Message */}
      {radio.error && (
        <div
          role="alert"
          className="rounded-lg border px-2.5 py-1.5 flex items-start gap-1.5 text-[11px] leading-snug"
          style={{
            backgroundColor: 'color-mix(in srgb, #f59e0b 12%, var(--bg-canvas))',
            borderColor: 'color-mix(in srgb, #f59e0b 45%, transparent)',
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
          <span>{radio.error}</span>
        </div>
      )}
    </aside>
  );
};
