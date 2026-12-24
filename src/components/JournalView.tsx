import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Feather,
  LogIn,
  PenTool,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { buildJournalPaperPatternCss, getJournalThemeStyle } from '../data/journalThemes';
import {
  loadJournalSoundPref,
  playBookOpenSound,
  playPageFlipSound,
  saveJournalSoundPref,
} from '../services/journalAudio';
import {
  deleteFirestoreJournalEntry,
  formatDateKey,
  formatTurkishDateStamp,
  formatTurkishMonthYear,
  getTodayDateKey,
  loadFirestoreJournalEntries,
  loadGuestJournalEntries,
  loadSavedWritingMode,
  parseDateKey,
  saveFirestoreJournalEntry,
  saveGuestJournalEntries,
  saveWritingModePref,
} from '../services/journalService';
import {
  JOURNAL_LIMITS,
  JOURNAL_MOODS,
  type GratitudeJarNoteRecord,
  type JournalEntryRecord,
  type JournalMood,
  type JournalWritingMode,
  type ThemeName,
} from '../types/bosluk';
import { FountainPenSvg } from './FountainPenSvg';
import { GratitudeJarCard } from './GratitudeJarCard';
import { JournalMonogram } from './JournalMonogram';

interface JournalViewProps {
  authUser: User | null;
  activeTheme: ThemeName;
  onSignIn: () => Promise<void>;
  authBusy?: boolean;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
  onEntrySaved?: (dateKey: string, isNewEntry: boolean) => void;
  jarNotes?: GratitudeJarNoteRecord[];
  onAddJarNote?: (text: string) => Promise<void> | void;
  onDeleteJarNote?: (noteId: string) => Promise<void> | void;
}

const WEEKDAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

interface JournalAmbientConfig {
  color: string;
  secondary: string;
  fallDown: boolean;
  shape: 'dot' | 'petal';
}

function getThemeAmbientConfig(theme: ThemeName): JournalAmbientConfig {
  switch (theme) {
    case 'Anime Sakura':
      return { color: '#f9a8d4', secondary: '#fbcfe8', fallDown: true, shape: 'petal' };
    case 'Yılbaşı':
      return { color: '#fffdf4', secondary: '#f5c451', fallDown: true, shape: 'dot' };
    case 'Eski Sahaf':
      return { color: '#e5b974', secondary: '#a84754', fallDown: false, shape: 'dot' };
    case "90'lar Kaset":
      return { color: '#ec9d67', secondary: '#e8d8be', fallDown: false, shape: 'dot' };
    case 'Ege Akşamı':
      return { color: '#e2926e', secondary: '#8ea378', fallDown: false, shape: 'petal' };
    case 'Sisli Orman':
      return { color: '#e6b172', secondary: '#9bb8a7', fallDown: false, shape: 'dot' };
    case 'Cozy Lo-Fi':
      return { color: '#f4d3a1', secondary: '#d4a373', fallDown: false, shape: 'dot' };
    case 'Orijinal Krem':
    default:
      return { color: '#e6c57a', secondary: '#d8a956', fallDown: false, shape: 'dot' };
  }
}

const COVER_AMBIENT_MOTES = [
  { left: '8%', top: '26%', size: 4, dur: '5.8s', delay: '0.2s', dx: '14px' },
  { left: '16%', top: '68%', size: 3.5, dur: '6.6s', delay: '1.1s', dx: '-10px' },
  { left: '88%', top: '22%', size: 4.5, dur: '5.4s', delay: '0.7s', dx: '-14px' },
  { left: '92%', top: '60%', size: 3, dur: '7.1s', delay: '1.5s', dx: '12px' },
  { left: '24%', top: '16%', size: 3, dur: '6.2s', delay: '2.0s', dx: '16px' },
  { left: '78%', top: '76%', size: 4, dur: '6.0s', delay: '0.5s', dx: '-12px' },
  { left: '5%', top: '48%', size: 3, dur: '6.9s', delay: '1.8s', dx: '10px' },
  { left: '94%', top: '40%', size: 3.5, dur: '5.9s', delay: '2.3s', dx: '-16px' },
];

function getCalendarCells(year: number, monthIndex: number): { dateKey: string; day: number; inMonth: boolean }[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const cells: { dateKey: string; day: number; inMonth: boolean }[] = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const dt = new Date(year, monthIndex - 1, day);
    cells.push({ dateKey: formatDateKey(dt), day, inMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d);
    cells.push({ dateKey: formatDateKey(dt), day: d, inMonth: true });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const needed = 7 - remainder;
    for (let d = 1; d <= needed; d++) {
      const dt = new Date(year, monthIndex + 1, d);
      cells.push({ dateKey: formatDateKey(dt), day: d, inMonth: false });
    }
  }

  return cells;
}

export const JournalView: React.FC<JournalViewProps> = ({
  authUser,
  activeTheme,
  onSignIn,
  authBusy = false,
  onNotify,
  onEntrySaved,
  jarNotes = [],
  onAddJarNote,
  onDeleteJarNote,
}) => {
  const style = useMemo(() => getJournalThemeStyle(activeTheme), [activeTheme]);
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const [journalSection, setJournalSection] = useState<'diary' | 'jar'>('diary');

  const ambient = useMemo(() => getThemeAmbientConfig(activeTheme), [activeTheme]);

  // Book opening state: closed -> slow 3D hinged cover opening -> open 2-page writable diary
  const [bookState, setBookState] = useState<'closed' | 'opening' | 'open'>('closed');
  const openTimerRef = useRef<number | null>(null);

  // Keep notification callback in a ref so parent re-renders never re-trigger Firestore fetches
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onEntrySavedRef = useRef(onEntrySaved);
  onEntrySavedRef.current = onEntrySaved;
  const lastSyncedDateRef = useRef<string | null>(null);

  // Entries store
  const [entries, setEntries] = useState<Record<string, JournalEntryRecord>>({});
  const [loadingEntries, setLoadingEntries] = useState(false);

  // Selected date & calendar view
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const initialDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const [calYear, setCalYear] = useState(initialDate.getFullYear());
  const [calMonth, setCalMonth] = useState(initialDate.getMonth());
  const [mobileCalendarOpen, setMobileCalendarOpen] = useState(false);
  const [pageTurnKey, setPageTurnKey] = useState(0);
  const [pageTurnDir, setPageTurnDir] = useState<'forward' | 'backward'>('forward');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadJournalSoundPref());

  // Editor state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<JournalMood>('');
  const [writingMode, setWritingMode] = useState<JournalWritingMode>(() => loadSavedWritingMode());
  const [isDirty, setIsDirty] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Fountain pen live tracking & replay
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const mirrorMarkerRef = useRef<HTMLSpanElement | null>(null);
  const replayMarkerRef = useRef<HTMLSpanElement | null>(null);
  const paperBoxRef = useRef<HTMLDivElement | null>(null);
  const [caretPos, setCaretPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 42,
    y: 44,
    visible: false,
  });
  const [isTyping, setIsTyping] = useState(false);
  const [isTextareaFocused, setIsTextareaFocused] = useState(false);
  const typingTimerRef = useRef<number | null>(null);

  // Replay animation state ("Dolma Kalemle İzle")
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const replayTimerRef = useRef<number | null>(null);

  const lineHeightPx = writingMode === 'handwritten' ? 36 : 30;
  const paperPatternCss = useMemo(
    () => buildJournalPaperPatternCss(style, lineHeightPx),
    [style, lineHeightPx]
  );
  const previewPatternCss = useMemo(
    () => buildJournalPaperPatternCss(style, 32),
    [style]
  );
  const dateStamp = useMemo(() => formatTurkishDateStamp(selectedDateKey), [selectedDateKey]);
  const calendarCells = useMemo(() => getCalendarCells(calYear, calMonth), [calYear, calMonth]);

  const authUid = authUser?.uid ?? null;

  // Load entries (Firestore for authenticated user, localStorage for guests)
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!authUid) {
        const guestData = loadGuestJournalEntries();
        if (!cancelled) {
          setEntries(guestData);
          setLoadingEntries(false);
        }
        return;
      }

      setLoadingEntries(true);
      try {
        const remote = await loadFirestoreJournalEntries(authUid);
        if (!cancelled) {
          setEntries(remote);
        }
      } catch {
        if (!cancelled) {
          onNotifyRef.current?.('Günlük sayfaları yüklenirken bağlantı sorunu oluştu.', 'warning');
        }
      } finally {
        if (!cancelled) setLoadingEntries(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authUid]);

  // Sync editor fields when selected date changes (or initial entries load)
  const syncEditorFromDate = useCallback(
    (dateKey: string, map: Record<string, JournalEntryRecord>) => {
      const existing = map[dateKey];
      setTitle(existing?.title ?? '');
      setContent(existing?.content ?? '');
      setMood(existing?.mood ?? '');
      if (existing?.writingMode) {
        setWritingMode(existing.writingMode);
      }
      setIsDirty(false);
      setSaveState('idle');
      setConfirmDelete(false);
      setIsReplaying(false);
      setReplayIndex(0);
    },
    []
  );

  // Sync editor once entries finish loading for the currently selected date (if user hasn't typed)
  useEffect(() => {
    if (isDirty) return;
    const dateChanged = lastSyncedDateRef.current !== selectedDateKey;
    if (!dateChanged && saveState === 'saved') return;
    const existing = entries[selectedDateKey];
    setTitle(existing?.title ?? '');
    setContent(existing?.content ?? '');
    setMood(existing?.mood ?? '');
    if (dateChanged) {
      setSaveState('idle');
      lastSyncedDateRef.current = selectedDateKey;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, selectedDateKey]);

  // Persist helper (never called on every keystroke)
  const persistEntry = useCallback(
    async (
      targetDateKey: string,
      draftTitle: string,
      draftContent: string,
      draftMood: JournalMood,
      draftMode: JournalWritingMode,
      showFeedback = false
    ) => {
      const trimmedTitle = draftTitle.slice(0, JOURNAL_LIMITS.TITLE_MAX);
      const trimmedContent = draftContent.slice(0, JOURNAL_LIMITS.CONTENT_MAX);
      const hasExisting = Boolean(entries[targetDateKey]);

      if (!hasExisting && !trimmedTitle.trim() && !trimmedContent.trim() && !draftMood) {
        setIsDirty(false);
        setSaveState('idle');
        return;
      }

      setSaveState('saving');
      const now = Date.now();
      const nextRecord: JournalEntryRecord = {
        ownerId: authUser?.uid || 'guest_user',
        dateKey: targetDateKey,
        title: trimmedTitle,
        content: trimmedContent,
        mood: draftMood,
        writingMode: draftMode,
        createdAtMs: entries[targetDateKey]?.createdAtMs || now,
        updatedAtMs: now,
      };

      if (!authUser) {
        setEntries((prev) => {
          const updated = { ...prev, [targetDateKey]: nextRecord };
          saveGuestJournalEntries(updated);
          return updated;
        });
        setIsDirty(false);
        setSaveState('saved');
        onEntrySavedRef.current?.(targetDateKey, !hasExisting);
        if (showFeedback) {
          onNotifyRef.current?.('Günlük sayfası kaydedildi.', 'success');
        }
        return;
      }

      try {
        await saveFirestoreJournalEntry(
          authUser.uid,
          {
            dateKey: targetDateKey,
            title: trimmedTitle,
            content: trimmedContent,
            mood: draftMood,
            writingMode: draftMode,
          },
          hasExisting
        );
        setEntries((prev) => ({ ...prev, [targetDateKey]: nextRecord }));
        setIsDirty(false);
        setSaveState('saved');
        onEntrySavedRef.current?.(targetDateKey, !hasExisting);
        if (showFeedback) {
          onNotifyRef.current?.('Günlük sayfası kaydedildi.', 'success');
        }
      } catch {
        setSaveState('error');
        onNotifyRef.current?.('Günlük sayfası kaydedilemedi. Lütfen tekrar dene.', 'warning');
      }
    },
    [authUser, entries]
  );

  // Debounced auto-save (1.5s after user stops typing — quota friendly!)
  useEffect(() => {
    if (!isDirty || bookState !== 'open' || isReplaying) return;
    const t = window.setTimeout(() => {
      void persistEntry(selectedDateKey, title, content, mood, writingMode);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [isDirty, bookState, isReplaying, selectedDateKey, title, content, mood, writingMode, persistEntry]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    };
  }, []);

  // Measure live caret coordinates for the fountain pen SVG (relative to paperBoxRef)
  const measureCaretPosition = useCallback(() => {
    const ta = textareaRef.current;
    const marker = mirrorMarkerRef.current;
    const mirror = mirrorRef.current;
    if (!ta || !marker || !mirror) return;

    mirror.scrollTop = ta.scrollTop;
    const x = mirror.offsetLeft + marker.offsetLeft;
    const y = mirror.offsetTop + marker.offsetTop - ta.scrollTop + Math.round(lineHeightPx * 0.7);
    const maxX = Math.max(24, mirror.offsetLeft + ta.clientWidth - 28);
    const maxY = Math.max(24, mirror.offsetTop + ta.clientHeight - 16);

    const nextX = Math.round(Math.min(Math.max(12, x), maxX));
    const nextY = Math.round(Math.min(Math.max(20, y), maxY));
    const nextVisible = y >= -8 && y <= maxY + 12;

    setCaretPos((prev) =>
      prev.x === nextX && prev.y === nextY && prev.visible === nextVisible
        ? prev
        : { x: nextX, y: nextY, visible: nextVisible }
    );
  }, [lineHeightPx]);

  useEffect(() => {
    if (bookState === 'open' && !isReplaying) {
      const raf = window.requestAnimationFrame(() => measureCaretPosition());
      return () => window.cancelAnimationFrame(raf);
    }
  }, [content, writingMode, bookState, isReplaying, measureCaretPosition]);

  // Replay animation loop ("Dolma Kalemle İzle")
  useEffect(() => {
    if (!isReplaying) return;
    if (replayIndex >= content.length) {
      const endTimer = window.setTimeout(() => {
        setIsReplaying(false);
      }, 650);
      return () => window.clearTimeout(endTimer);
    }

    const ch = content[replayIndex];
    const delay =
      ch === '\n'
        ? 290
        : ch === '.' || ch === '!' || ch === '?'
        ? 230
        : ch === ',' || ch === ';'
        ? 135
        : ch === ' '
        ? 54
        : 44;

    replayTimerRef.current = window.setTimeout(() => {
      setReplayIndex((prev) => prev + 1);
    }, delay);

    return () => {
      if (replayTimerRef.current) window.clearTimeout(replayTimerRef.current);
    };
  }, [isReplaying, replayIndex, content]);

  // Track pen position directly during replay
  useEffect(() => {
    if (!isReplaying) return;
    const marker = replayMarkerRef.current;
    const box = paperBoxRef.current;
    if (!marker || !box) return;
    const markerRect = marker.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const nextX = Math.round(Math.max(10, Math.min(boxRect.width - 24, markerRect.left - boxRect.left)));
    const nextY = Math.round(Math.max(20, Math.min(boxRect.height - 14, markerRect.top - boxRect.top + Math.round(lineHeightPx * 0.68))));
    setCaretPos((prev) =>
      prev.x === nextX && prev.y === nextY && prev.visible
        ? prev
        : { x: nextX, y: nextY, visible: true }
    );
  }, [isReplaying, replayIndex, lineHeightPx]);

  const handleOpenBook = () => {
    if (bookState !== 'closed') return;
    playBookOpenSound(soundEnabled);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setBookState('open');
      return;
    }
    setBookState('opening');
    openTimerRef.current = window.setTimeout(() => {
      setBookState('open');
    }, 1520);
  };

  const handleCloseBook = () => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (isDirty) {
      void persistEntry(selectedDateKey, title, content, mood, writingMode);
    }
    setIsReplaying(false);
    setBookState('closed');
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveJournalSoundPref(next);
      if (next) playPageFlipSound('forward', true);
      return next;
    });
  };

  const handleSelectDate = (nextKey: string) => {
    if (nextKey === selectedDateKey) {
      setMobileCalendarOpen(false);
      return;
    }
    const direction: 'forward' | 'backward' =
      nextKey > selectedDateKey ? 'forward' : 'backward';
    if (isDirty) {
      void persistEntry(selectedDateKey, title, content, mood, writingMode);
    }
    playPageFlipSound(direction, soundEnabled);
    setPageTurnDir(direction);
    setSelectedDateKey(nextKey);
    const dt = parseDateKey(nextKey);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
    setPageTurnKey((k) => k + 1);
    setMobileCalendarOpen(false);
    syncEditorFromDate(nextKey, entries);
  };

  const handleShiftDay = (deltaDays: number) => {
    const dt = parseDateKey(selectedDateKey);
    dt.setDate(dt.getDate() + deltaDays);
    handleSelectDate(formatDateKey(dt));
  };

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleWritingModeChange = (nextMode: JournalWritingMode) => {
    setWritingMode(nextMode);
    saveWritingModePref(nextMode);
    if (entries[selectedDateKey] || title.trim() || content.trim()) {
      setIsDirty(true);
    }
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value.slice(0, JOURNAL_LIMITS.CONTENT_MAX);
    setContent(val);
    setIsDirty(true);
    setSaveState('idle');
    setIsTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setIsTyping(false), 680);
    window.requestAnimationFrame(() => measureCaretPosition());
  };

  const handleStartReplay = () => {
    if (!content.trim()) {
      onNotify?.('Kalemle izlemek için önce deftere bir şeyler yaz.', 'info');
      return;
    }
    setReplayIndex(0);
    setIsReplaying(true);
  };

  const handleDeleteEntry = async () => {
    const hasExisting = Boolean(entries[selectedDateKey]);
    setConfirmDelete(false);
    if (!hasExisting) {
      setTitle('');
      setContent('');
      setMood('');
      setIsDirty(false);
      return;
    }

    if (!authUser) {
      setEntries((prev) => {
        const next = { ...prev };
        delete next[selectedDateKey];
        saveGuestJournalEntries(next);
        return next;
      });
      setTitle('');
      setContent('');
      setMood('');
      setIsDirty(false);
      setSaveState('idle');
      onNotify?.('Günlük sayfası silindi.', 'info');
      return;
    }

    try {
      await deleteFirestoreJournalEntry(authUser.uid, selectedDateKey);
      setEntries((prev) => {
        const next = { ...prev };
        delete next[selectedDateKey];
        return next;
      });
      setTitle('');
      setContent('');
      setMood('');
      setIsDirty(false);
      setSaveState('idle');
      onNotify?.('Günlük sayfası silindi.', 'info');
    } catch {
      onNotify?.('Sayfa silinemedi.', 'warning');
    }
  };

  const recentEntries = useMemo(() => {
    return Object.values(entries)
      .filter((e) => e.content.trim().length > 0 || e.title.trim().length > 0)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, 6);
  }, [entries]);

  const textareaCursorPos = textareaRef.current?.selectionStart ?? content.length;
  const textBeforeCaret = content.slice(0, textareaCursorPos);
  const textAfterCaret = content.slice(textareaCursorPos);

  const calendarPanel = (
    <div className="flex flex-col gap-5">
      {/* Month navigation */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-journal-serif text-xl font-bold leading-tight" style={{ color: style.inkColor }}>
            {formatTurkishMonthYear(calYear, calMonth)}
          </h3>
          <p className="text-[11px]" style={{ color: style.inkMutedColor }}>
            Tarih seç, köşede görünsün
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleSelectDate(todayKey)}
            className="px-2.5 h-8 rounded-lg text-[11px] font-semibold cursor-pointer border transition-opacity hover:opacity-80"
            style={{
              borderColor: style.stampBorder,
              color: style.stampText,
              backgroundColor: style.stampBg,
            }}
          >
            Bugün
          </button>
          <button
            type="button"
            aria-label="Önceki ay"
            onClick={handlePrevMonth}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-75"
            style={{ color: style.inkColor }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Sonraki ay"
            onClick={handleNextMonth}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-75"
            style={{ color: style.inkColor }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar grid */}
      <div>
        <div className="grid grid-cols-7 mb-1.5">
          {WEEKDAY_SHORT.map((wd) => (
            <div
              key={wd}
              className="text-center text-[10px] font-semibold tracking-wide py-1"
              style={{ color: style.inkMutedColor }}
            >
              {wd}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell) => {
            const isSelected = cell.dateKey === selectedDateKey;
            const isToday = cell.dateKey === todayKey;
            const hasNote = Boolean(
              entries[cell.dateKey]?.content?.trim() || entries[cell.dateKey]?.title?.trim()
            );

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => handleSelectDate(cell.dateKey)}
                className="relative h-9 rounded-lg flex flex-col items-center justify-center font-mono-num text-xs transition-all cursor-pointer"
                style={{
                  opacity: cell.inMonth ? 1 : 0.35,
                  backgroundColor: isSelected
                    ? style.ribbonColor
                    : isToday
                    ? style.stampBg
                    : 'transparent',
                  color: isSelected ? '#ffffff' : style.inkColor,
                  border: isToday && !isSelected ? `1px solid ${style.stampBorder}` : '1px solid transparent',
                  fontWeight: isSelected || isToday || hasNote ? 700 : 500,
                }}
              >
                <span>{cell.day}</span>
                {hasNote && (
                  <span
                    className="w-1 h-1 rounded-full absolute bottom-1"
                    style={{
                      backgroundColor: isSelected ? '#ffffff' : style.ribbonColor,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mood selector */}
      <div className="pt-4 border-t" style={{ borderColor: style.ruleLineColor }}>
        <p className="text-[11px] font-semibold mb-2" style={{ color: style.inkMutedColor }}>
          Bugünün ruh hali
        </p>
        <div className="flex flex-wrap gap-1.5">
          {JOURNAL_MOODS.map((m) => {
            const active = mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMood(active ? '' : m.id);
                  setIsDirty(true);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors border"
                style={{
                  backgroundColor: active ? style.stampBg : 'transparent',
                  borderColor: active ? style.ribbonColor : style.ruleLineColor,
                  color: active ? style.stampText : style.inkMutedColor,
                  fontWeight: active ? 700 : 500,
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent entries list */}
      <div className="pt-4 border-t space-y-2" style={{ borderColor: style.ruleLineColor }}>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold" style={{ color: style.inkMutedColor }}>
            Son sayfalar
          </p>
          <span className="font-mono-num text-[11px]" style={{ color: style.inkMutedColor }}>
            {Object.values(entries).filter((e) => e.content.trim() || e.title.trim()).length} kayıt
          </span>
        </div>

        {loadingEntries ? (
          <p className="text-xs italic" style={{ color: style.inkMutedColor }}>
            Sayfalar açılıyor...
          </p>
        ) : recentEntries.length === 0 ? (
          <p className="text-xs leading-relaxed" style={{ color: style.inkMutedColor }}>
            Henüz kayıt yok. Sağ sayfaya ilk cümleni dolma kaleminle yazmaya başla.
          </p>
        ) : (
          <div className="space-y-1.5">
            {recentEntries.map((item) => {
              const ds = formatTurkishDateStamp(item.dateKey);
              const active = item.dateKey === selectedDateKey;
              return (
                <button
                  key={item.dateKey}
                  type="button"
                  onClick={() => handleSelectDate(item.dateKey)}
                  className="w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? style.stampBg : 'transparent',
                    border: active ? `1px solid ${style.stampBorder}` : '1px solid transparent',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-semibold truncate"
                      style={{ color: style.inkColor }}
                    >
                      {item.title || 'Başlıksız sayfa'}
                    </span>
                    <span
                      className="font-mono-num text-[10px] shrink-0"
                      style={{ color: style.inkMutedColor }}
                    >
                      {ds.day} {ds.monthShort}
                    </span>
                  </div>
                  {item.content && (
                    <p
                      className="text-[11px] truncate mt-0.5"
                      style={{ color: style.inkMutedColor }}
                    >
                      {item.content}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const penShouldShow = bookState === 'open' && (isReplaying || isTextareaFocused || isTyping || content.length === 0);

  return (
    <section className="space-y-6 pb-8">
      {/* Subtle Page Intro */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <JournalMonogram
            className="w-10 h-10 shrink-0"
            color="var(--accent)"
            ornate
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              Günlük & Ajanda
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              {style.coverTitle} · {dateStamp.fullLine}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onAddJarNote && (
            <div
              className="inline-flex items-center p-1 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {(
                [
                  { id: 'diary', label: 'Günlük Sayfaları' },
                  { id: 'jar', label: `Mutluluk Kavanozu (${jarNotes.length})` },
                ] as const
              ).map((tab) => {
                const active = journalSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setJournalSection(tab.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      boxShadow: active ? 'var(--card-shadow)' : 'none',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {journalSection === 'diary' && bookState === 'open' && (
            <button
              type="button"
              onClick={handleCloseBook}
              className="min-h-[38px] px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Defteri Kapat
            </button>
          )}
        </div>
      </div>

      {journalSection === 'jar' && onAddJarNote && (
        <GratitudeJarCard
          notes={jarNotes}
          todayKey={todayKey}
          onAddNote={onAddJarNote}
          onDeleteNote={onDeleteJarNote}
        />
      )}

      {journalSection === 'diary' && (
      <>

      {/* Subtle guest notice */}
      {!authUser && (
        <div
          className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            Misafir modundasın — günlük sayfaların yalnızca bu cihazda güvenle saklanır.
          </span>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void onSignIn()}
            className="inline-flex items-center gap-1.5 font-semibold cursor-pointer underline underline-offset-4"
            style={{ color: 'var(--accent)' }}
          >
            <LogIn className="w-3.5 h-3.5" />
            Google ile eşitle
          </button>
        </div>
      )}

      {/* ==========================================
          STAGE 1: Original Theme-Bound Hardcover Book with 3D Hinged Opening
          ========================================== */}
      {bookState !== 'open' && (
        <div className="flex flex-col items-center justify-center w-full py-5 sm:py-9 overflow-x-clip">
          <div className="relative w-full max-w-[360px] sm:max-w-[388px] aspect-[520/740] mx-auto">
            {/* Soft breathing aura reflecting the active theme */}
            <div
              aria-hidden="true"
              className="journal-aura-glow absolute -inset-10 rounded-full pointer-events-none blur-3xl -z-10"
              style={{
                background: `radial-gradient(circle, ${style.monogramGlow} 0%, transparent 72%)`,
              }}
            />

            {/* Subtle theme-specific floating particles around the book */}
            <div aria-hidden="true" className="pointer-events-none absolute -inset-8 overflow-visible z-0">
              {COVER_AMBIENT_MOTES.map((m, idx) => {
                const color = idx % 2 === 0 ? ambient.color : ambient.secondary;
                const dy = ambient.fallDown ? '58px' : '-56px';
                return (
                  <span
                    key={idx}
                    className={`journal-theme-mote absolute ${ambient.shape === 'petal' ? 'rounded-tl-full rounded-br-full rotate-45' : 'rounded-full'}`}
                    style={{
                      left: m.left,
                      top: m.top,
                      width: ambient.shape === 'petal' ? `${m.size + 2}px` : `${m.size}px`,
                      height: `${m.size}px`,
                      backgroundColor: color,
                      boxShadow: `0 0 ${m.size * 2.4}px ${color}`,
                      animationDuration: m.dur,
                      animationDelay: m.delay,
                      ['--jmote-dx' as string]: m.dx,
                      ['--jmote-dy' as string]: dy,
                    }}
                  />
                );
              })}
            </div>

            <div
              className={`journal-scene relative w-full h-full transition-transform duration-[1300ms] ease-[cubic-bezier(0.22,0.78,0.18,1)] ${
                bookState === 'opening' ? 'sm:translate-x-[18%]' : ''
              }`}
            >
              {/* Stacked paper thickness edge on right */}
              <div
                aria-hidden="true"
                className="absolute top-[6px] bottom-[6px] -right-[7px] w-[8px] rounded-r-sm pointer-events-none"
                style={{
                  background: `repeating-linear-gradient(to right, ${style.paperBg} 0px, ${style.paperBg} 1.5px, ${style.paperEdgeColor} 1.5px, ${style.paperEdgeColor} 3px)`,
                  boxShadow: '2px 0 8px rgba(0,0,0,0.22)',
                }}
              />

              {/* Silk ribbon bookmark peeking at bottom */}
              <div
                aria-hidden="true"
                className="absolute -bottom-5 right-12 w-5 h-10 pointer-events-none z-0"
                style={{
                  backgroundColor: style.ribbonColor,
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
                  boxShadow: '0 4px 10px rgba(0,0,0,0.28)',
                }}
              />

              {/* Right inner paper page revealed as the cover swings open */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-r-2xl rounded-l-md overflow-hidden border"
                style={{
                  backgroundColor: style.paperBg,
                  borderColor: style.paperEdgeColor,
                  backgroundImage: style.paperGrainOverlay,
                  boxShadow:
                    'inset 22px 0 36px -18px rgba(0,0,0,0.28), 0 28px 56px -18px rgba(0,0,0,0.48)',
                }}
              >
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage: previewPatternCss.backgroundImage,
                    backgroundSize: previewPatternCss.backgroundSize,
                    backgroundPosition: previewPatternCss.backgroundPosition,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 left-10 w-px"
                  style={{ backgroundColor: style.marginLineColor }}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
                  <JournalMonogram
                    className="w-24 h-24 opacity-25"
                    color={style.inkColor}
                    ornate
                  />
                  <p
                    className="font-journal-serif italic text-lg mt-3 opacity-80"
                    style={{ color: style.inkColor }}
                  >
                    {style.coverTitle}
                  </p>
                  <p
                    className="font-mono-num text-[11px] mt-1 tracking-widest opacity-65"
                    style={{ color: style.inkMutedColor }}
                  >
                    {dateStamp.day} · {dateStamp.monthShort} · {dateStamp.year}
                  </p>
                </div>
                {bookState === 'opening' && (
                  <div
                    className="journal-light-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,250,235,0.42) 50%, transparent 100%)',
                    }}
                  />
                )}
              </div>

              {/* Hinged 3D Front Hardcover */}
              <div
                className={`journal-cover-hinge absolute inset-0 z-10 ${
                  bookState === 'opening' ? 'is-open pointer-events-none' : ''
                }`}
              >
                {/* Outside Leather/Linen Front Cover */}
                <button
                  type="button"
                  onClick={handleOpenBook}
                  aria-label="Günlük defterini aç"
                  className="journal-cover-face group relative w-full h-full rounded-r-2xl rounded-l-md overflow-hidden cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 transition-transform duration-500 hover:-translate-y-1 hover:scale-[1.012]"
                  style={{
                    boxShadow:
                      '0 28px 56px -18px rgba(0,0,0,0.52), 0 8px 20px -8px rgba(0,0,0,0.34)',
                    outlineColor: 'var(--accent)',
                  }}
                >
                  <img
                    src={style.coverImage}
                    alt={style.coverTitle}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0" style={{ background: style.coverOverlay }} />

                  {/* Spine crease shadow */}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-0 w-7 pointer-events-none"
                    style={{
                      background: `linear-gradient(to right, ${style.spineColor}dd 0%, ${style.spineColor}55 45%, rgba(0,0,0,0.22) 65%, transparent 100%)`,
                    }}
                  />

                  {/* Subtle corner date */}
                  <div className="absolute top-5 right-5 text-right">
                    <p
                      className="font-mono-num text-xs font-semibold tracking-widest opacity-85"
                      style={{ color: style.monogramColor }}
                    >
                      {dateStamp.day} · {dateStamp.monthShort} · {dateStamp.year}
                    </p>
                  </div>

                  {/* Centered ornate G monogram & trigger */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
                    <JournalMonogram
                      className="w-32 h-32 sm:w-36 sm:h-36 transition-transform duration-500 group-hover:scale-105"
                      color={style.monogramColor}
                      glowColor={style.monogramGlow}
                      ornate
                    />
                    <h2
                      className="font-journal-serif text-2xl sm:text-[26px] font-bold tracking-[0.14em] uppercase mt-4"
                      style={{
                        color: style.monogramColor,
                        textShadow: `0 1px 10px ${style.monogramGlow}`,
                      }}
                    >
                      Günlük
                    </h2>
                    <p
                      className="font-journal-serif italic text-sm mt-1 opacity-85"
                      style={{ color: style.monogramColor }}
                    >
                      {style.coverTitle}
                    </p>

                    <span
                      className="mt-7 inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold tracking-wide border backdrop-blur-sm transition-transform group-hover:scale-105 whitespace-nowrap"
                      style={{
                        color: style.monogramColor,
                        borderColor: style.monogramColor,
                        backgroundColor: style.isDarkPaper
                          ? 'rgba(0,0,0,0.26)'
                          : 'rgba(255,255,255,0.26)',
                      }}
                    >
                      <Feather className="w-3.5 h-3.5" />
                      Defteri Aç
                    </span>
                  </div>
                </button>

                {/* Inside Endpaper Face of the Front Cover */}
                <div
                  aria-hidden="true"
                  className="journal-cover-face journal-cover-inside absolute inset-0 rounded-l-2xl rounded-r-md overflow-hidden border"
                  style={{
                    background: style.endpaperBg,
                    borderColor: style.paperEdgeColor,
                    boxShadow: 'inset -18px 0 34px -18px rgba(0,0,0,0.34)',
                  }}
                >
                  <div
                    className="absolute inset-5 rounded-xl border flex flex-col items-center justify-center p-6 text-center"
                    style={{ borderColor: `${style.monogramColor}44` }}
                  >
                    <JournalMonogram
                      className="w-20 h-20 opacity-50"
                      color={style.monogramColor}
                      ornate
                    />
                    <p
                      className="font-journal-serif italic text-sm mt-3 opacity-75"
                      style={{ color: style.monogramColor }}
                    >
                      {style.coverTitle}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-center max-w-sm" style={{ color: 'var(--text-muted)' }}>
            {bookState === 'opening'
              ? 'Defterin yavaşça açılıyor...'
              : 'Kapağa dokunduğunda seçtiğin temaya özel defter yumuşak bir animasyonla açılır.'}
          </p>
        </div>
      )}

      {/* ==========================================
          STAGE 2: Open 2-Page Journal Spread
          ========================================== */}
      {bookState === 'open' && (
        <div className="journal-spread-reveal space-y-4">
          {/* Mobile collapsible calendar bar */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileCalendarOpen((prev) => !prev)}
              className="w-full min-h-[46px] px-4 rounded-xl border flex items-center justify-between gap-3 cursor-pointer"
              style={{
                backgroundColor: style.paperBg,
                borderColor: style.stampBorder,
                color: style.inkColor,
              }}
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold">
                <CalendarIcon className="w-4 h-4" style={{ color: style.ribbonColor }} />
                <span>Takvim ve Günler · {dateStamp.day} {dateStamp.monthFull}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileCalendarOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {mobileCalendarOpen && (
              <div
                className="mt-2 rounded-xl border p-4 shadow-lg"
                style={{
                  backgroundColor: style.paperAltBg,
                  borderColor: style.stampBorder,
                }}
              >
                {calendarPanel}
              </div>
            )}
          </div>

          {/* Hardcover outer desk frame */}
          <div
            className="relative rounded-2xl p-2 sm:p-3 shadow-2xl border"
            style={{
              backgroundColor: style.spineColor,
              borderColor: 'rgba(255,255,255,0.12)',
              boxShadow: '0 28px 60px -24px rgba(0,0,0,0.58)',
            }}
          >
            {/* Ribbon bookmark draped over top spine */}
            <div
              className="hidden lg:block absolute -top-1 left-[36%] -translate-x-1/2 w-4 h-12 z-20 pointer-events-none"
              style={{
                backgroundColor: style.ribbonColor,
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                boxShadow: '0 4px 10px rgba(0,0,0,0.28)',
              }}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden">
              {/* LEFT PAGE: Calendar, Mood & Recent Pages (Desktop) */}
              <div
                className="hidden lg:block lg:col-span-4 p-6 border-r relative"
                style={{
                  backgroundColor: style.paperAltBg,
                  backgroundImage: style.paperGrainOverlay,
                  borderColor: style.paperEdgeColor,
                  boxShadow: 'inset -18px 0 28px -20px rgba(0,0,0,0.22)',
                }}
              >
                {calendarPanel}
              </div>

              {/* RIGHT PAGE: Theme-Tailored Paper, Corner Date Stamp & Fountain Pen */}
              <div
                key={pageTurnKey}
                className={`${
                  pageTurnKey > 0
                    ? pageTurnDir === 'forward'
                      ? 'journal-page-turn-forward'
                      : 'journal-page-turn-backward'
                    : ''
                } lg:col-span-8 relative flex flex-col min-h-[580px] sm:min-h-[640px] overflow-hidden`}
                style={{
                  backgroundColor: style.paperBg,
                  backgroundImage: style.paperGrainOverlay,
                  boxShadow: 'inset 18px 0 28px -20px rgba(0,0,0,0.2)',
                }}
              >
                {/* Delicate moving fold shadow band sweeping across on page flip */}
                {pageTurnKey > 0 && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 w-[62%] z-30 ${
                      pageTurnDir === 'forward'
                        ? 'journal-page-shadow-forward'
                        : 'journal-page-shadow-backward'
                    }`}
                  />
                )}
                {/* Vertical margin line */}
                <div
                  className="hidden sm:block absolute top-0 bottom-0 left-[52px] w-px pointer-events-none z-0"
                  style={{ backgroundColor: style.marginLineColor }}
                />

                {/* Top Header Row: Controls + Prominent Corner Date Stamp */}
                <div
                  className="relative z-10 flex flex-wrap items-start justify-between gap-3 px-5 sm:pl-16 sm:pr-6 pt-5 pb-3 border-b"
                  style={{ borderColor: style.ruleLineColor }}
                >
                  {/* Toolbar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Segmented script toggle: El Yazısı / Düz Yazı */}
                    <div
                      className="inline-flex items-center p-0.5 rounded-lg border"
                      style={{
                        borderColor: style.stampBorder,
                        backgroundColor: style.stampBg,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleWritingModeChange('handwritten')}
                        className="px-2.5 h-8 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        style={{
                          backgroundColor: writingMode === 'handwritten' ? style.ribbonColor : 'transparent',
                          color: writingMode === 'handwritten' ? '#ffffff' : style.inkColor,
                        }}
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        El Yazısı
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWritingModeChange('plain')}
                        className="px-2.5 h-8 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        style={{
                          backgroundColor: writingMode === 'plain' ? style.ribbonColor : 'transparent',
                          color: writingMode === 'plain' ? '#ffffff' : style.inkColor,
                        }}
                      >
                        <Type className="w-3.5 h-3.5" />
                        Düz Yazı
                      </button>
                    </div>

                    {/* Replay writing animation */}
                    <button
                      type="button"
                      onClick={isReplaying ? () => setIsReplaying(false) : handleStartReplay}
                      className="px-2.5 h-8 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-80"
                      style={{
                        borderColor: style.stampBorder,
                        color: style.stampText,
                        backgroundColor: isReplaying ? style.stampBg : 'transparent',
                      }}
                      title="Yazdıklarını dolma kalem animasyonuyla baştan izle"
                    >
                      {isReplaying ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          Durdur
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          Kalemle İzle
                        </>
                      )}
                    </button>

                    {/* Manual Save */}
                    <button
                      type="button"
                      disabled={saveState === 'saving'}
                      onClick={() => void persistEntry(selectedDateKey, title, content, mood, writingMode, true)}
                      className="px-2.5 h-8 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-55"
                      style={{
                        borderColor: style.stampBorder,
                        color: saveState === 'saved' ? '#16a34a' : style.inkColor,
                        backgroundColor: 'transparent',
                      }}
                    >
                      {saveState === 'saved' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      {saveState === 'saving'
                        ? 'Kaydediliyor'
                        : saveState === 'saved'
                        ? 'Kaydedildi'
                        : 'Kaydet'}
                    </button>

                    {/* Page-flip sound toggle */}
                    <button
                      type="button"
                      onClick={handleToggleSound}
                      aria-label={soundEnabled ? 'Sayfa çevirme sesini kapat' : 'Sayfa çevirme sesini aç'}
                      title={soundEnabled ? 'Sayfa çevirme sesi açık' : 'Sayfa çevirme sesi kapalı'}
                      className="w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                      style={{
                        borderColor: soundEnabled ? style.stampBorder : style.ruleLineColor,
                        backgroundColor: soundEnabled ? style.stampBg : 'transparent',
                        color: soundEnabled ? style.stampText : style.inkMutedColor,
                      }}
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Delete trigger */}
                    {(entries[selectedDateKey] || content.trim() || title.trim()) && (
                      <button
                        type="button"
                        aria-label="Bu sayfanın notunu sil"
                        onClick={() => setConfirmDelete(true)}
                        className="w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-75"
                        style={{
                          borderColor: style.ruleLineColor,
                          color: style.inkMutedColor,
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* CORNER DATE STAMP (Top-right of diary page) */}
                  <div
                    className="px-3.5 py-2 rounded-lg border text-right shrink-0 select-none"
                    style={{
                      backgroundColor: style.stampBg,
                      borderColor: style.stampBorder,
                      color: style.stampText,
                    }}
                  >
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span className="font-mono-num text-xl font-bold leading-none">
                        {dateStamp.day}
                      </span>
                      <span className="font-mono-num text-xs font-bold tracking-wider">
                        {dateStamp.monthShort} {dateStamp.year}
                      </span>
                    </div>
                    <p className="text-[10px] font-medium mt-0.5 tracking-wide opacity-90">
                      {dateStamp.weekday}
                    </p>
                  </div>
                </div>

                {/* Inline delete confirmation bar */}
                {confirmDelete && (
                  <div
                    className="relative z-10 px-5 sm:pl-16 sm:pr-6 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b text-xs"
                    style={{
                      backgroundColor: style.isDarkPaper ? 'rgba(225,29,72,0.18)' : 'rgba(225,29,72,0.08)',
                      borderColor: 'rgba(225,29,72,0.35)',
                      color: style.inkColor,
                    }}
                  >
                    <span className="font-semibold">
                      {dateStamp.day} {dateStamp.monthFull} sayfasındaki not silinsin mi?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDeleteEntry()}
                        className="px-3 h-7 rounded-md bg-rose-600 text-white font-semibold cursor-pointer"
                      >
                        Evet, Sil
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-3 h-7 rounded-md border font-semibold cursor-pointer"
                        style={{ borderColor: style.stampBorder, color: style.inkColor }}
                      >
                        Vazgeç
                      </button>
                    </div>
                  </div>
                )}

                {/* Title Line */}
                <div
                  className="relative z-10 px-5 sm:pl-16 sm:pr-7 pt-4 pb-1.5 border-b"
                  style={{ borderColor: style.ruleLineColor }}
                >
                  <input
                    type="text"
                    value={title}
                    maxLength={JOURNAL_LIMITS.TITLE_MAX}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setIsDirty(true);
                      setSaveState('idle');
                    }}
                    placeholder="Sayfanın başlığı..."
                    className={`w-full bg-transparent outline-none font-bold ${
                      writingMode === 'handwritten'
                        ? 'font-handwriting text-[28px] sm:text-[32px] leading-tight'
                        : 'font-journal-serif text-xl sm:text-2xl leading-snug'
                    }`}
                    style={{
                      color: style.inkColor,
                      caretColor: style.ribbonColor,
                    }}
                  />
                </div>

                {/* Theme-Tailored Paper Writing Surface + GPU-Composited Fountain Pen Layer (ZERO Bottom Jitter) */}
                <div
                  ref={paperBoxRef}
                  className="relative overflow-hidden px-5 sm:pl-16 sm:pr-7 py-2 h-[440px] sm:h-[490px]"
                  style={{
                    backgroundImage: paperPatternCss.backgroundImage,
                    backgroundSize: paperPatternCss.backgroundSize,
                    backgroundPosition: paperPatternCss.backgroundPosition,
                    contain: 'layout paint',
                  }}
                >
                  {/* Hidden mirror div measuring exact caret position inside textarea */}
                  <div
                    ref={mirrorRef}
                    aria-hidden="true"
                    className={`pointer-events-none invisible absolute top-2 left-5 sm:left-16 right-5 sm:right-7 bottom-2 overflow-hidden whitespace-pre-wrap break-words ${
                      writingMode === 'handwritten'
                        ? 'font-handwriting text-[24px] sm:text-[26px]'
                        : 'font-journal-serif text-[19px] sm:text-[20px]'
                    }`}
                    style={{
                      lineHeight: `${lineHeightPx}px`,
                    }}
                  >
                    <span>{textBeforeCaret}</span>
                    <span ref={mirrorMarkerRef}>{'\u200b'}</span>
                    <span>{textAfterCaret}</span>
                  </div>

                  {/* Replay Read-Only Surface ("Dolma Kalemle İzle") */}
                  {isReplaying ? (
                    <div
                      onClick={() => setIsReplaying(false)}
                      title="Düzenlemeye dönmek için tıkla"
                      className={`w-full h-full overflow-y-auto whitespace-pre-wrap break-words cursor-pointer bosluk-scroll ${
                        writingMode === 'handwritten'
                          ? 'font-handwriting text-[24px] sm:text-[26px]'
                          : 'font-journal-serif text-[19px] sm:text-[20px]'
                      }`}
                      style={{
                        color: style.inkColor,
                        lineHeight: `${lineHeightPx}px`,
                      }}
                    >
                      <span>{content.slice(0, replayIndex)}</span>
                      <span
                        ref={replayMarkerRef}
                        className="inline-block w-0.5 align-baseline"
                        style={{
                          height: `${Math.round(lineHeightPx * 0.6)}px`,
                          backgroundColor: style.ribbonColor,
                        }}
                      />
                    </div>
                  ) : (
                    <textarea
                      ref={textareaRef}
                      value={content}
                      maxLength={JOURNAL_LIMITS.CONTENT_MAX}
                      onChange={handleContentChange}
                      onSelect={measureCaretPosition}
                      onKeyUp={measureCaretPosition}
                      onClick={measureCaretPosition}
                      onScroll={measureCaretPosition}
                      onFocus={() => {
                        setIsTextareaFocused(true);
                        window.requestAnimationFrame(() => measureCaretPosition());
                      }}
                      onBlur={() => {
                        setIsTextareaFocused(false);
                        if (isDirty) {
                          void persistEntry(selectedDateKey, title, content, mood, writingMode);
                        }
                      }}
                      placeholder="Sevgili günlük, bugün aklımdan geçenler..."
                      className={`relative z-10 w-full h-full bg-transparent outline-none resize-none overflow-y-auto bosluk-scroll ${
                        writingMode === 'handwritten'
                          ? 'font-handwriting text-[24px] sm:text-[26px]'
                          : 'font-journal-serif text-[19px] sm:text-[20px]'
                      }`}
                      style={{
                        color: style.inkColor,
                        lineHeight: `${lineHeightPx}px`,
                        caretColor: style.ribbonColor,
                      }}
                    />
                  )}

                  {/* Isolated GPU-composited Fountain Pen Layer (transform: translate3d ONLY) */}
                  {penShouldShow && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                    >
                      <div
                        style={{
                          transform: `translate3d(${Math.max(4, caretPos.x - 4)}px, ${Math.max(-24, caretPos.y - 132)}px, 0)`,
                          transition: 'transform 110ms cubic-bezier(0.25, 0.8, 0.3, 1), opacity 220ms ease',
                          opacity: caretPos.visible ? 1 : 0,
                          willChange: 'transform, opacity',
                        }}
                      >
                        <FountainPenSvg
                          style={style}
                          isWriting={isTyping || isReplaying}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Quiet Footer Meta & Previous/Next Page Flip Controls */}
                <div
                  className="relative z-10 px-4 sm:pl-16 sm:pr-7 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  style={{
                    borderColor: style.ruleLineColor,
                    color: style.inkMutedColor,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleShiftDay(-1)}
                    className="inline-flex items-center gap-1 font-semibold px-2 py-1 rounded-md cursor-pointer transition-opacity hover:opacity-75"
                    style={{ color: style.stampText }}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Önceki Sayfa
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-center">
                    <span>{style.paperKindLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {writingMode === 'handwritten' ? 'El yazısı' : 'Düz yazı'}
                      {mood ? ` · ${JOURNAL_MOODS.find((m) => m.id === mood)?.label || ''}` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      {content.length} / {JOURNAL_LIMITS.CONTENT_MAX}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleShiftDay(1)}
                    className="inline-flex items-center gap-1 font-semibold px-2 py-1 rounded-md cursor-pointer transition-opacity hover:opacity-75"
                    style={{ color: style.stampText }}
                  >
                    Sonraki Sayfa
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </section>
  );
};
