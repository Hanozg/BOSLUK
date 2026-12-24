import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  Delete,
  Flame,
  Globe,
  LogIn,
  RefreshCw,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CLEAN_TURKISH_WORDS,
  evaluateWordleGuess,
  getDailyWordForDate,
  getRandomTurkishWord,
  toTrUpper,
  type LetterEvaluation,
} from '../data/turkishWords';
import {
  deriveFriendCode,
  loadGlobalWordleLeaderboard,
  syncWordleLeaderboardEntry,
} from '../services/userStore';
import type { UserProfileData, WordleLeaderboardEntry } from '../types/bosluk';
import { getTodayIso } from '../utils/date';

const WORDLE_STORAGE_KEY = 'bosluk_wordle_state_v1';
const WORDLE_FRIENDS_KEY = 'bosluk_wordle_friends_v1';

const KEYBOARD_ROWS = [
  ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
  ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'BACK'],
];

const VALID_TR_LETTERS = new Set(
  KEYBOARD_ROWS.flat().filter((k) => k !== 'ENTER' && k !== 'BACK')
);

interface PersistedDailyState {
  lastDailyDate: string;
  dailyGuesses: string[];
  dailyStatus: 'playing' | 'won' | 'lost';
  dailyScore: number;
  totalScore: number;
  totalWins: number;
  gamesPlayed: number;
  currentStreak: number;
  bestStreak: number;
  lastWinDate: string;
  lastAttempts: number;
}

function getYesterdayIso(todayIso: string): string {
  const dt = new Date(`${todayIso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function createEmptyState(todayIso: string): PersistedDailyState {
  return {
    lastDailyDate: todayIso,
    dailyGuesses: [],
    dailyStatus: 'playing',
    dailyScore: 0,
    totalScore: 0,
    totalWins: 0,
    gamesPlayed: 0,
    currentStreak: 0,
    bestStreak: 0,
    lastWinDate: '',
    lastAttempts: 0,
  };
}

function loadWordleState(todayIso: string): PersistedDailyState {
  try {
    const raw = localStorage.getItem(WORDLE_STORAGE_KEY);
    if (!raw) return createEmptyState(todayIso);
    const parsed = JSON.parse(raw) as Partial<PersistedDailyState>;
    const base = createEmptyState(todayIso);
    const merged: PersistedDailyState = { ...base, ...parsed };

    // If a new calendar day started, reset today's daily board while preserving stats & streak
    if (merged.lastDailyDate !== todayIso) {
      const yesterday = getYesterdayIso(todayIso);
      const streakAlive = merged.lastWinDate === yesterday || merged.lastWinDate === todayIso;
      return {
        ...merged,
        lastDailyDate: todayIso,
        dailyGuesses: [],
        dailyStatus: 'playing',
        dailyScore: 0,
        currentStreak: streakAlive ? merged.currentStreak : 0,
      };
    }
    return merged;
  } catch {
    return createEmptyState(todayIso);
  }
}

function saveWordleState(state: PersistedDailyState): void {
  try {
    localStorage.setItem(WORDLE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function loadFriendCodes(): string[] {
  try {
    const raw = localStorage.getItem(WORDLE_FRIENDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveFriendCodes(codes: string[]): void {
  try {
    localStorage.setItem(WORDLE_FRIENDS_KEY, JSON.stringify(codes));
  } catch {
    // ignore storage errors
  }
}

interface WordleViewProps {
  authUser: User | null;
  profile: UserProfileData;
  onSignIn: () => Promise<void>;
  authBusy?: boolean;
  onOpenReminders?: () => void;
  remindersEnabled?: boolean;
  onGameFinished?: (won: boolean) => void;
}

export const WordleView: React.FC<WordleViewProps> = ({
  authUser,
  profile,
  onSignIn,
  authBusy = false,
  onOpenReminders,
  remindersEnabled = false,
  onGameFinished,
}) => {
  const onGameFinishedRef = useRef(onGameFinished);
  onGameFinishedRef.current = onGameFinished;
  const todayIso = useMemo(() => getTodayIso(), []);
  const dailyPuzzle = useMemo(() => getDailyWordForDate(todayIso), [todayIso]);

  const [mode, setMode] = useState<'daily' | 'practice'>('daily');
  const [dailyState, setDailyState] = useState<PersistedDailyState>(() =>
    loadWordleState(todayIso)
  );

  // Practice mode ephemeral board
  const [practiceTarget, setPracticeTarget] = useState<string>(() =>
    getRandomTurkishWord(dailyPuzzle.word)
  );
  const [practiceGuesses, setPracticeGuesses] = useState<string[]>([]);
  const [practiceStatus, setPracticeStatus] = useState<'playing' | 'won' | 'lost'>('playing');

  const [currentInput, setCurrentInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [shakeRow, setShakeRow] = useState(false);

  // Leaderboard & Friends
  const [boardTab, setBoardTab] = useState<'global' | 'friends'>('global');
  const [leaderboard, setLeaderboard] = useState<WordleLeaderboardEntry[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [syncingScore, setSyncingScore] = useState(false);
  const [friendCodes, setFriendCodes] = useState<string[]>(() => loadFriendCodes());
  const [friendInput, setFriendInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const myFriendCode = useMemo(
    () => deriveFriendCode(authUser?.uid || profile.uid || 'guest_player'),
    [authUser?.uid, profile.uid]
  );

  const activeTarget = mode === 'daily' ? dailyPuzzle.word : practiceTarget;
  const activeGuesses = mode === 'daily' ? dailyState.dailyGuesses : practiceGuesses;
  const activeStatus = mode === 'daily' ? dailyState.dailyStatus : practiceStatus;

  const showNotice = useCallback((text: string) => {
    setNotice(text);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(id);
  }, [notice]);

  const refreshLeaderboard = useCallback(async () => {
    if (!authUser) {
      setLeaderboard([]);
      return;
    }
    setBoardLoading(true);
    try {
      const rows = await loadGlobalWordleLeaderboard();
      setLeaderboard(rows);
    } catch {
      // keep existing rows if offline
    } finally {
      setBoardLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    void refreshLeaderboard();
  }, [refreshLeaderboard]);

  const syncMyScoreToCloud = useCallback(
    async (nextState: PersistedDailyState) => {
      if (!authUser) return;
      setSyncingScore(true);
      try {
        await syncWordleLeaderboardEntry(authUser, {
          username: profile.username,
          friendCode: myFriendCode,
          dailyScore: nextState.dailyScore,
          totalScore: nextState.totalScore,
          totalWins: nextState.totalWins,
          gamesPlayed: nextState.gamesPlayed,
          currentStreak: nextState.currentStreak,
          bestStreak: nextState.bestStreak,
          lastPlayedDate: nextState.lastDailyDate,
          lastAttempts: nextState.lastAttempts,
        });
        await refreshLeaderboard();
      } catch {
        // non-blocking
      } finally {
        setSyncingScore(false);
      }
    },
    [authUser, myFriendCode, profile.username, refreshLeaderboard]
  );

  // Sync existing daily progress once user signs in
  useEffect(() => {
    if (authUser && dailyState.gamesPlayed > 0) {
      void syncMyScoreToCloud(dailyState);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.uid]);

  // Compute keyboard letter colors (priority: correct > present > absent)
  const keyStates = useMemo(() => {
    const map: Record<string, LetterEvaluation> = {};
    const rank: Record<LetterEvaluation, number> = { absent: 1, present: 2, correct: 3 };

    for (const guess of activeGuesses) {
      const evals = evaluateWordleGuess(guess, activeTarget);
      const chars = Array.from(guess);
      chars.forEach((ch, idx) => {
        const nextEval = evals[idx];
        const prevEval = map[ch];
        if (!prevEval || rank[nextEval] > rank[prevEval]) {
          map[ch] = nextEval;
        }
      });
    }
    return map;
  }, [activeGuesses, activeTarget]);

  const submitGuess = useCallback(() => {
    if (activeStatus !== 'playing') return;
    const letters = Array.from(currentInput);
    if (letters.length < 5) {
      setShakeRow(true);
      window.setTimeout(() => setShakeRow(false), 380);
      showNotice('5 harfli bir kelime girmelisin.');
      return;
    }

    const normalizedGuess = toTrUpper(currentInput);
    const nextGuesses = [...activeGuesses, normalizedGuess];
    const isWin = normalizedGuess === activeTarget;
    const isLoss = !isWin && nextGuesses.length >= 6;
    const nextStatus: 'playing' | 'won' | 'lost' = isWin ? 'won' : isLoss ? 'lost' : 'playing';

    setCurrentInput('');

    if (mode === 'practice') {
      setPracticeGuesses(nextGuesses);
      setPracticeStatus(nextStatus);
      if (isWin) {
        showNotice(`Harika! ${nextGuesses.length}. denemede bildin!`);
      } else if (isLoss) {
        showNotice(`Kelime "${activeTarget}" idi. Yeni kelimeyle tekrar dene!`);
      }
      return;
    }

    // Daily mode update + automatic streak calculation
    let updated: PersistedDailyState = {
      ...dailyState,
      lastDailyDate: todayIso,
      dailyGuesses: nextGuesses,
      dailyStatus: nextStatus,
    };

    if (isWin) {
      const yesterday = getYesterdayIso(todayIso);
      const nextStreak =
        dailyState.lastWinDate === yesterday
          ? dailyState.currentStreak + 1
          : dailyState.lastWinDate === todayIso
          ? Math.max(1, dailyState.currentStreak)
          : 1;
      const attemptPoints = (7 - nextGuesses.length) * 100;
      const streakBonus = Math.min(nextStreak, 10) * 15;
      const earnedDailyScore = attemptPoints + streakBonus;

      updated = {
        ...updated,
        dailyScore: earnedDailyScore,
        totalScore: dailyState.totalScore + earnedDailyScore,
        totalWins: dailyState.totalWins + 1,
        gamesPlayed: dailyState.gamesPlayed + 1,
        currentStreak: nextStreak,
        bestStreak: Math.max(dailyState.bestStreak, nextStreak),
        lastWinDate: todayIso,
        lastAttempts: nextGuesses.length,
      };
      showNotice(`Tebrikler! +${earnedDailyScore} puan · Günlük serin ${nextStreak} gün!`);
    } else if (isLoss) {
      updated = {
        ...updated,
        dailyScore: 25,
        totalScore: dailyState.totalScore + 25,
        gamesPlayed: dailyState.gamesPlayed + 1,
        currentStreak: 0,
        lastAttempts: 6,
      };
      showNotice(`Günün kelimesi "${activeTarget}" idi. Yarın yeni kelime seni bekliyor!`);
    }

    setDailyState(updated);
    saveWordleState(updated);

    if (isWin || isLoss) {
      void syncMyScoreToCloud(updated);
      onGameFinishedRef.current?.(isWin);
    }
  }, [
    activeGuesses,
    activeStatus,
    activeTarget,
    currentInput,
    dailyState,
    mode,
    showNotice,
    syncMyScoreToCloud,
    todayIso,
  ]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (activeStatus !== 'playing') return;

      if (key === 'ENTER') {
        submitGuess();
        return;
      }
      if (key === 'BACK') {
        setCurrentInput((prev) => Array.from(prev).slice(0, -1).join(''));
        return;
      }
      const upper = toTrUpper(key);
      if (VALID_TR_LETTERS.has(upper)) {
        setCurrentInput((prev) => {
          const chars = Array.from(prev);
          if (chars.length >= 5) return prev;
          return [...chars, upper].join('');
        });
      }
    },
    [activeStatus, submitGuess]
  );

  // Physical keyboard support (disabled when typing inside friend code input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyPress('ENTER');
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyPress('BACK');
        return;
      }
      if (e.key.length === 1) {
        const mapped = toTrUpper(e.key);
        if (VALID_TR_LETTERS.has(mapped)) {
          e.preventDefault();
          handleKeyPress(mapped);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress]);

  const startNewPractice = () => {
    setPracticeTarget(getRandomTurkishWord(practiceTarget));
    setPracticeGuesses([]);
    setPracticeStatus('playing');
    setCurrentInput('');
  };

  const handleCopyShare = async () => {
    const rows = activeGuesses
      .map((guess) =>
        evaluateWordleGuess(guess, activeTarget)
          .map((e) => (e === 'correct' ? '🟩' : e === 'present' ? '🟨' : '⬛'))
          .join('')
      )
      .join('\n');
    const scoreLine = activeStatus === 'won' ? `${activeGuesses.length}/6` : 'X/6';
    const header =
      mode === 'daily'
        ? `BOŞLUK Kelime #${dailyPuzzle.puzzleNumber} (${scoreLine}) · Seri: ${dailyState.currentStreak}🔥`
        : `BOŞLUK Kelime Alıştırma (${scoreLine})`;
    try {
      await navigator.clipboard.writeText(`${header}\n\n${rows}`);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setCopiedShare(false);
    }
  };

  const handleCopyFriendCode = async () => {
    try {
      await navigator.clipboard.writeText(myFriendCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleAddFriendCode = (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (clean.length < 5) {
      showNotice('Geçerli bir arkadaş kodu gir (örn: BSL-AB1234).');
      return;
    }
    if (clean === myFriendCode) {
      showNotice('Kendi arkadaş kodun zaten listende.');
      return;
    }
    if (friendCodes.includes(clean)) {
      showNotice('Bu arkadaş zaten listende.');
      return;
    }
    const next = [clean, ...friendCodes].slice(0, 40);
    setFriendCodes(next);
    saveFriendCodes(next);
    setFriendInput('');
    showNotice(`${clean} arkadaş listene eklendi!`);
  };

  const handleRemoveFriendCode = (code: string) => {
    const next = friendCodes.filter((c) => c !== code);
    setFriendCodes(next);
    saveFriendCodes(next);
  };

  // Merge local player row into displayed leaderboard so the user always sees their live standing
  const mergedLeaderboard = useMemo(() => {
    const myUid = authUser?.uid || profile.uid;
    const existsInCloud = leaderboard.some((r) => r.uid === myUid);
    const localSelf: WordleLeaderboardEntry = {
      uid: myUid,
      username: profile.username,
      friendCode: myFriendCode,
      isPublic: true,
      dailyScore: dailyState.dailyScore,
      totalScore: dailyState.totalScore,
      totalWins: dailyState.totalWins,
      gamesPlayed: dailyState.gamesPlayed,
      currentStreak: dailyState.currentStreak,
      bestStreak: dailyState.bestStreak,
      lastPlayedDate: dailyState.lastDailyDate,
      lastAttempts: dailyState.lastAttempts,
    };

    const combined = existsInCloud
      ? leaderboard.map((r) => (r.uid === myUid && dailyState.totalScore > r.totalScore ? localSelf : r))
      : [localSelf, ...leaderboard];

    return [...combined].sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      return b.totalWins - a.totalWins;
    });
  }, [authUser?.uid, dailyState, leaderboard, myFriendCode, profile.uid, profile.username]);

  const displayedRows = useMemo(() => {
    if (boardTab === 'global') return mergedLeaderboard;
    const myUid = authUser?.uid || profile.uid;
    const codeSet = new Set(friendCodes);
    return mergedLeaderboard.filter(
      (row) => row.uid === myUid || codeSet.has(row.friendCode.toUpperCase())
    );
  }, [authUser?.uid, boardTab, friendCodes, mergedLeaderboard, profile.uid]);

  return (
    <div className="space-y-7">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            Günün Kelimesi #{dailyPuzzle.puzzleNumber} · {CLEAN_TURKISH_WORDS.length} Kelimelik Türkçe Sözlük
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            5 Harfli Kelime Yarışı
          </h1>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Her gün sözlükten otomatik seçilen 5 harfli kelimeyi 6 denemede bul, günlük serini
            büyüt, arkadaşlarınla ve global sıralamada yarış.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenReminders && (
            <button
              type="button"
              onClick={onOpenReminders}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: remindersEnabled ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: remindersEnabled ? 'var(--accent)' : 'var(--border-hairline)',
                color: remindersEnabled ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <BellRing className="w-3.5 h-3.5" />
              {remindersEnabled ? 'Hatırlatıcı Açık' : 'Günlük Hatırlatıcı'}
            </button>
          )}

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('daily');
                setCurrentInput('');
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: mode === 'daily' ? 'var(--accent)' : 'transparent',
                color: mode === 'daily' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              Günün Kelimesi
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('practice');
                setCurrentInput('');
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: mode === 'practice' ? 'var(--accent)' : 'transparent',
                color: mode === 'practice' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              Sınırsız Alıştırma
            </button>
          </div>
        </div>
      </div>

      {/* Top Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div
          className="rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Günlük Seri
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1 inline-flex items-center gap-1.5">
            <Flame className="w-5 h-5" style={{ color: 'var(--warning)' }} />
            {dailyState.currentStreak} gün
          </p>
        </div>
        <div
          className="rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            En İyi Seri
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1">{dailyState.bestStreak} gün</p>
        </div>
        <div
          className="rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Toplam Galibiyet
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1">
            {dailyState.totalWins}{' '}
            <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
              / {dailyState.gamesPlayed}
            </span>
          </p>
        </div>
        <div
          className="rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Toplam Puan
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--accent)' }}>
            {dailyState.totalScore}
          </p>
        </div>
      </div>

      {/* Main 2-Column Layout: Wordle Game Board (Left) + Friends & Global Leaderboard (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Authentic Wordle Board + Turkish QWERTY Keyboard */}
        <section
          className="lg:col-span-7 rounded-3xl border p-4 sm:p-6 flex flex-col items-center space-y-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          {/* Mode bar & feedback notice */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              {mode === 'daily'
                ? `Günlük Bulmaca · ${todayIso}`
                : 'Sınırsız Alıştırma · Rastgele Sözlük Kelimesi'}
            </span>
            {mode === 'practice' && (
              <button
                type="button"
                onClick={startNewPractice}
                className="min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Yeni Rastgele Kelime
              </button>
            )}
          </div>

          {notice && (
            <div
              role="status"
              className="w-full max-w-md rounded-xl border px-3.5 py-2 text-center text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--text-primary)',
              }}
            >
              {notice}
            </div>
          )}

          {/* 6x5 Authentic Wordle Grid */}
          <div className="grid grid-rows-6 gap-2 w-full max-w-[330px] select-none">
            {Array.from({ length: 6 }).map((_, rowIdx) => {
              const isSubmitted = rowIdx < activeGuesses.length;
              const isCurrent = rowIdx === activeGuesses.length && activeStatus === 'playing';
              const rowWord = isSubmitted
                ? activeGuesses[rowIdx]
                : isCurrent
                ? currentInput
                : '';
              const chars = Array.from(rowWord);
              const evals = isSubmitted ? evaluateWordleGuess(rowWord, activeTarget) : null;

              return (
                <div
                  key={rowIdx}
                  className={`grid grid-cols-5 gap-2 ${
                    isCurrent && shakeRow ? 'animate-pulse' : ''
                  }`}
                >
                  {Array.from({ length: 5 }).map((__, colIdx) => {
                    const ch = chars[colIdx] || '';
                    const state = evals ? evals[colIdx] : null;

                    let bg = 'var(--bg-canvas)';
                    let border = ch ? 'var(--text-muted)' : 'var(--border-strong)';
                    let color = 'var(--text-primary)';

                    if (state === 'correct') {
                      bg = '#538d4e';
                      border = '#538d4e';
                      color = '#ffffff';
                    } else if (state === 'present') {
                      bg = '#b59f3b';
                      border = '#b59f3b';
                      color = '#ffffff';
                    } else if (state === 'absent') {
                      bg = '#52525b';
                      border = '#52525b';
                      color = '#ffffff';
                    }

                    return (
                      <div
                        key={colIdx}
                        className="aspect-square rounded-lg border-2 flex items-center justify-center font-display text-2xl sm:text-[26px] font-bold uppercase transition-all duration-200"
                        style={{
                          backgroundColor: bg,
                          borderColor: border,
                          color,
                        }}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Post-Game Result Banner */}
          {activeStatus !== 'playing' && (
            <div
              className="w-full max-w-md rounded-2xl border p-4 text-center space-y-3"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: activeStatus === 'won' ? '#538d4e' : 'var(--border-strong)',
              }}
            >
              <div className="flex items-center justify-center gap-2">
                <Sparkles
                  className="w-4 h-4"
                  style={{ color: activeStatus === 'won' ? '#538d4e' : 'var(--accent)' }}
                />
                <p className="font-display font-bold text-base">
                  {activeStatus === 'won'
                    ? `${activeGuesses.length}/6 denemede doğru bildin!`
                    : `Doğru kelime: ${activeTarget}`}
                </p>
              </div>
              {mode === 'daily' && (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Bugünkü puanın: <strong>+{dailyState.dailyScore}</strong> · Yarın gece yarısı
                  yeni 5 harfli kelime otomatik açılır.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: '#538d4e',
                    color: '#ffffff',
                  }}
                >
                  {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                  {copiedShare ? 'Sonuç Kopyalandı!' : 'Sonucu Paylaş (🟩🟨⬛)'}
                </button>
                {mode === 'daily' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('practice');
                      startNewPractice();
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Alıştırma Oyna
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startNewPractice}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Yeni Kelime Getir
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Authentic Turkish QWERTY On-Screen Keyboard */}
          <div className="w-full max-w-lg space-y-1.5 pt-1 select-none">
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
                {row.map((key) => {
                  const isAction = key === 'ENTER' || key === 'BACK';
                  const state = keyStates[key];
                  let bg = 'var(--bg-subtle)';
                  let color = 'var(--text-primary)';

                  if (state === 'correct') {
                    bg = '#538d4e';
                    color = '#ffffff';
                  } else if (state === 'present') {
                    bg = '#b59f3b';
                    color = '#ffffff';
                  } else if (state === 'absent') {
                    bg = '#52525b';
                    color = '#ffffff';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleKeyPress(key)}
                      aria-label={key === 'BACK' ? 'Sil' : key}
                      className={`h-11 sm:h-12 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center cursor-pointer transition-opacity active:scale-95 ${
                        isAction ? 'px-2.5 sm:px-3.5 min-w-[48px]' : 'flex-1 max-w-[42px]'
                      }`}
                      style={{
                        backgroundColor: bg,
                        color,
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      {key === 'BACK' ? (
                        <Delete className="w-4 h-4" />
                      ) : key === 'ENTER' ? (
                        'GİR'
                      ) : (
                        key
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Mini Color Legend */}
          <div
            className="flex flex-wrap items-center justify-center gap-4 text-[11px] pt-1"
            style={{ color: 'var(--text-muted)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: '#538d4e' }} />
              Doğru yer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: '#b59f3b' }} />
              Kelimede var, yeri yanlış
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: '#52525b' }} />
              Kelimede yok
            </span>
          </div>
        </section>

        {/* RIGHT: Friends Competition + Global Leaderboard */}
        <aside
          className="lg:col-span-5 rounded-3xl border p-5 sm:p-6 space-y-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display text-lg font-bold">Sıralama Yarışı</h2>
            </div>

            <button
              type="button"
              disabled={!authUser || boardLoading || syncingScore}
              onClick={() => void refreshLeaderboard()}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${boardLoading ? 'animate-spin' : ''}`} />
              Yenile
            </button>
          </div>

          {/* Global vs Friends Tab Toggle */}
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setBoardTab('global')}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: boardTab === 'global' ? 'var(--accent)' : 'transparent',
                color: boardTab === 'global' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <Globe className="w-3.5 h-3.5" />
              Global Sıralama
            </button>
            <button
              type="button"
              onClick={() => setBoardTab('friends')}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: boardTab === 'friends' ? 'var(--accent)' : 'transparent',
                color: boardTab === 'friends' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <Users className="w-3.5 h-3.5" />
              Arkadaşlar ({friendCodes.length + 1})
            </button>
          </div>

          {/* Cloud Sign-In Banner for Guests */}
          {!authUser && (
            <div
              className="rounded-2xl border p-3.5 flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
              }}
            >
              <p className="text-xs leading-snug" style={{ color: 'var(--text-primary)' }}>
                Skorunun Global & Arkadaş sıralamasında görünmesi için Google ile giriş yap.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignIn()}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <LogIn className="w-3.5 h-3.5" />
                Giriş Yap
              </button>
            </div>
          )}

          {/* Personal Friend Code Box + Add Friend Input */}
          <div
            className="rounded-2xl border p-3.5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Senin Arkadaş Kodun
                </p>
                <p className="font-mono-num text-sm font-bold tracking-wider">{myFriendCode}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyFriendCode()}
                className="min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Kopyalandı' : 'Kodu Kopyala'}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddFriendCode(friendInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={friendInput}
                onChange={(e) => setFriendInput(e.target.value)}
                maxLength={16}
                placeholder="Arkadaş kodu ekle (BSL-XXXX)"
                className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-mono-num uppercase focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Ekle
              </button>
            </form>

            {friendCodes.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {friendCodes.map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono-num"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {code}
                    <button
                      type="button"
                      aria-label={`${code} kaldır`}
                      onClick={() => handleRemoveFriendCode(code)}
                      className="cursor-pointer hover:opacity-75"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Leaderboard List */}
          <div className="space-y-2 max-h-[410px] overflow-y-auto pr-1 bosluk-scroll">
            {displayedRows.length === 0 ? (
              <div
                className="rounded-xl border p-6 text-center text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-muted)',
                }}
              >
                Henüz bu listede skor yok. Günün kelimesini çözerek ilk sıraya yerleş!
              </div>
            ) : (
              displayedRows.map((entry, idx) => {
                const isSelf = entry.uid === (authUser?.uid || profile.uid);
                const isFriend = friendCodes.includes(entry.friendCode.toUpperCase());
                const rankBadgeColor =
                  idx === 0
                    ? '#d97706'
                    : idx === 1
                    ? '#64748b'
                    : idx === 2
                    ? '#b45309'
                    : 'var(--text-muted)';

                return (
                  <div
                    key={entry.uid}
                    className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: isSelf ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                      borderColor: isSelf ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="font-mono-num text-sm font-bold w-6 text-center shrink-0"
                        style={{ color: rankBadgeColor }}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold truncate">
                            {entry.username}
                            {isSelf && (
                              <span
                                className="ml-1.5 text-[10px] font-semibold"
                                style={{ color: 'var(--accent)' }}
                              >
                                (Sen)
                              </span>
                            )}
                          </p>
                        </div>
                        <p
                          className="text-[11px] font-mono-num flex items-center gap-2"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span>{entry.friendCode}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Flame className="w-3 h-3" style={{ color: 'var(--warning)' }} />
                            {entry.currentStreak} seri
                          </span>
                          <span>·</span>
                          <span>{entry.totalWins} galibiyet</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="font-mono-num text-sm font-bold" style={{ color: 'var(--accent)' }}>
                          {entry.totalScore}
                        </p>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          puan
                        </p>
                      </div>

                      {!isSelf && boardTab === 'global' && (
                        <button
                          type="button"
                          onClick={() =>
                            isFriend
                              ? handleRemoveFriendCode(entry.friendCode.toUpperCase())
                              : handleAddFriendCode(entry.friendCode)
                          }
                          title={isFriend ? 'Arkadaşlıktan çıkar' : 'Arkadaş olarak ekle'}
                          className="min-h-[32px] min-w-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer"
                          style={{
                            backgroundColor: isFriend ? 'var(--accent)' : 'var(--bg-surface)',
                            borderColor: isFriend ? 'var(--accent)' : 'var(--border-hairline)',
                            color: isFriend ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                          }}
                        >
                          {isFriend ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <UserPlus className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
