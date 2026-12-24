import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  HelpCircle,
  ListChecks,
  Music2,
  BookOpen,
  Clapperboard,
  Shuffle,
  Search,
  Send,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import {
  getGuessPoolByCategory,
  normalizeGuessCategory,
  resolveDailyGuessQuestion,
  type GuessFilterCategory,
} from '../data/campfirePrompts';
import type { DailyGuessQuestionRecord, DailyGuessResultRecord } from '../types/bosluk';
import { normalizeTurkishText } from '../utils/date';

interface ThreeClueGuessViewProps {
  dateKey: string;
  adminQuestions: DailyGuessQuestionRecord[];
  todayResult: DailyGuessResultRecord | null;
  onFinishDay: (result: Omit<DailyGuessResultRecord, 'createdAtMs'>) => Promise<void> | void;
}

const XP_BY_CLUE: Record<1 | 2 | 3, number> = {
  1: 40,
  2: 25,
  3: 15,
};

const CATEGORY_OPTIONS: {
  id: GuessFilterCategory;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'Karışık', label: 'Karışık (Günlük)', shortLabel: 'Karışık', Icon: Shuffle },
  { id: 'Müzik', label: 'Türk Müziği', shortLabel: 'Müzik', Icon: Music2 },
  { id: 'Edebiyat', label: 'Türk Edebiyatı', shortLabel: 'Edebiyat', Icon: BookOpen },
  { id: 'Sinema & Dizi', label: 'Türk Sinema & Dizi', shortLabel: 'Sinema & Dizi', Icon: Clapperboard },
];

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildFourChoices(
  question: DailyGuessQuestionRecord,
  sameCategoryPool: DailyGuessQuestionRecord[]
): string[] {
  const targetNorm = normalizeTurkishText(question.title);
  const distractors = sameCategoryPool
    .filter((q) => normalizeTurkishText(q.title) !== targetNorm)
    .map((q) => q.title)
    .filter((title, idx, arr) => arr.indexOf(title) === idx)
    .sort((a, b) => deterministicHash(a + question.questionId) - deterministicHash(b + question.questionId))
    .slice(0, 3);

  const combined = [question.title, ...distractors];
  return combined.sort(
    (a, b) => deterministicHash(a + '_opt_' + question.questionId) - deterministicHash(b + '_opt_' + question.questionId)
  );
}

function getCategoryLabel(cat: DailyGuessQuestionRecord['category']): string {
  const norm = normalizeGuessCategory(cat);
  if (norm === 'Müzik') return 'Türk Müziği';
  if (norm === 'Edebiyat') return 'Türk Edebiyatı';
  return 'Türk Sinema & Dizi';
}

export const ThreeClueGuessView: React.FC<ThreeClueGuessViewProps> = ({
  dateKey,
  adminQuestions,
  todayResult,
  onFinishDay,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GuessFilterCategory>('Karışık');
  const [practiceOffset, setPracticeOffset] = useState(0);
  const [cluesShown, setCluesShown] = useState<1 | 2 | 3>(1);
  const [choicesVisible, setChoicesVisible] = useState(false);
  const [input, setInput] = useState('');
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [practiceResult, setPracticeResult] = useState<{
    won: boolean;
    cluesUsed: 1 | 2 | 3;
    guessedText: string;
  } | null>(null);

  const isDailyScoredMode = selectedCategory === 'Karışık' && practiceOffset === 0 && !todayResult;

  const categoryPool = useMemo(
    () => getGuessPoolByCategory(selectedCategory, adminQuestions),
    [selectedCategory, adminQuestions]
  );

  const question = useMemo(() => {
    if (selectedCategory === 'Karışık' && practiceOffset === 0) {
      return resolveDailyGuessQuestion(dateKey, adminQuestions, 'Karışık');
    }
    const base = resolveDailyGuessQuestion(dateKey, adminQuestions, selectedCategory);
    const baseIdx = categoryPool.findIndex((q) => q.questionId === base.questionId);
    const safeIdx = ((baseIdx >= 0 ? baseIdx : 0) + practiceOffset) % Math.max(1, categoryPool.length);
    return categoryPool[safeIdx] || base;
  }, [selectedCategory, practiceOffset, dateKey, adminQuestions, categoryPool]);

  const sameCatPool = useMemo(
    () => getGuessPoolByCategory(normalizeGuessCategory(question.category), adminQuestions),
    [question.category, adminQuestions]
  );

  const fourChoices = useMemo(
    () => buildFourChoices(question, sameCatPool),
    [question, sameCatPool]
  );

  const suggestionPool = useMemo(() => {
    const names = new Map<string, string>();
    getGuessPoolByCategory('Karışık', adminQuestions).forEach((item) => {
      if (item.title.trim()) {
        names.set(normalizeTurkishText(item.title), item.title.trim());
      }
    });
    return Array.from(names.values()).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [adminQuestions]);

  const filteredSuggestions = useMemo(() => {
    const q = normalizeTurkishText(input);
    if (q.length < 2) return [];
    return suggestionPool
      .filter((title) => normalizeTurkishText(title).includes(q))
      .slice(0, 6);
  }, [input, suggestionPool]);

  const isCorrectGuess = (guess: string): boolean => {
    const normGuess = normalizeTurkishText(guess);
    if (!normGuess) return false;
    const validAnswers = [question.title, ...(question.aliases || [])]
      .map(normalizeTurkishText)
      .filter(Boolean);
    return validAnswers.includes(normGuess);
  };

  const resetRound = (nextCat?: GuessFilterCategory, nextOffset?: number) => {
    if (nextCat !== undefined) setSelectedCategory(nextCat);
    if (nextOffset !== undefined) setPracticeOffset(nextOffset);
    setCluesShown(1);
    setChoicesVisible(false);
    setInput('');
    setWrongMsg(null);
    setPracticeResult(null);
  };

  const currentRoundReward = (clueNum: 1 | 2 | 3) => {
    if (!isDailyScoredMode) return 0;
    return choicesVisible ? Math.round(XP_BY_CLUE[clueNum] / 2) : XP_BY_CLUE[clueNum];
  };

  const activeResult =
    selectedCategory === 'Karışık' && practiceOffset === 0
      ? todayResult
      : practiceResult
      ? {
          dateKey,
          questionId: question.questionId,
          won: practiceResult.won,
          cluesUsed: practiceResult.cluesUsed,
          guessedText: practiceResult.guessedText,
          xpEarned: 0,
          createdAtMs: Date.now(),
        }
      : null;

  const handleSubmit = async (rawGuess?: string) => {
    const guess = (rawGuess ?? input).trim();
    if (!guess || activeResult || submitting) return;

    setWrongMsg(null);
    if (isCorrectGuess(guess)) {
      if (isDailyScoredMode) {
        setSubmitting(true);
        try {
          await onFinishDay({
            dateKey,
            questionId: question.questionId,
            won: true,
            cluesUsed: cluesShown,
            guessedText: guess.slice(0, 120),
            xpEarned: currentRoundReward(cluesShown),
          });
        } finally {
          setSubmitting(false);
        }
      } else {
        setPracticeResult({
          won: true,
          cluesUsed: cluesShown,
          guessedText: guess.slice(0, 120),
        });
      }
      return;
    }

    if (cluesShown < 3) {
      const nextClue = (cluesShown + 1) as 1 | 2 | 3;
      setCluesShown(nextClue);
      setWrongMsg(`Henüz doğru değil. ${nextClue}. ipucunu açtık, yeniden deneyebilirsin.`);
      setInput('');
    } else if (isDailyScoredMode) {
      setSubmitting(true);
      try {
        await onFinishDay({
          dateKey,
          questionId: question.questionId,
          won: false,
          cluesUsed: 3,
          guessedText: guess.slice(0, 120),
          xpEarned: 0,
        });
      } finally {
        setSubmitting(false);
      }
    } else {
      setPracticeResult({
        won: false,
        cluesUsed: 3,
        guessedText: guess.slice(0, 120),
      });
    }
  };

  const revealedCount = activeResult ? 3 : cluesShown;
  const categoryLabel = getCategoryLabel(question.category);
  const inputPlaceholder =
    normalizeGuessCategory(question.category) === 'Müzik'
      ? 'Şarkı adını veya sanatçıyı yaz...'
      : normalizeGuessCategory(question.category) === 'Edebiyat'
      ? 'Kitap adını yaz...'
      : 'Film veya dizi adını yaz...';

  return (
    <div
      className="rounded-3xl border p-6 sm:p-8 space-y-6"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--accent)' }}>
            {isDailyScoredMode
              ? `Günün Sorusu · ${categoryLabel} · ${dateKey}`
              : `Serbest Tur · ${categoryLabel}`}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            3 İpucunda Bil
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {isDailyScoredMode ? (
              <>
                İlk ipucunda <strong>+40 XP</strong>, ikincide <strong>+25 XP</strong>, üçüncüde <strong>+15 XP</strong>.
                Şıkları açarsan ödül yarıya düşer (<strong>20 / 13 / 8 XP</strong>).
              </>
            ) : (
              'Günlük puanlı hakkın dışında istediğin kategoride sınırsız pratik yapabilirsin.'
            )}
          </p>
        </div>

        <div
          className="px-3.5 py-2 rounded-xl border text-xs font-semibold shrink-0 self-start"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--accent)',
          }}
        >
          {activeResult
            ? isDailyScoredMode || (selectedCategory === 'Karışık' && practiceOffset === 0 && todayResult)
              ? `Ödül: +${activeResult.xpEarned} XP`
              : 'Serbest Tur'
            : isDailyScoredMode
            ? `Ödül: +${currentRoundReward(cluesShown)} XP${choicesVisible ? ' (Şıklı)' : ''}`
            : 'Pratik (+0 XP)'}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {CATEGORY_OPTIONS.map(({ id, shortLabel, Icon }) => {
          const active = selectedCategory === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => resetRound(id, 0)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Clues */}
      <div className="space-y-3">
        {question.clues.map((clueText, idx) => {
          const clueNum = (idx + 1) as 1 | 2 | 3;
          const visible = clueNum <= revealedCount;
          const clueReward = isDailyScoredMode
            ? choicesVisible
              ? Math.round(XP_BY_CLUE[clueNum] / 2)
              : XP_BY_CLUE[clueNum]
            : 0;
          return (
            <div
              key={clueNum}
              className="rounded-2xl border p-4 transition-all"
              style={{
                borderColor: visible ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: visible ? 'var(--bg-subtle)' : 'transparent',
                opacity: visible ? 1 : 0.62,
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold" style={{ color: visible ? 'var(--accent)' : 'var(--text-muted)' }}>
                  {clueNum}. İpucu
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {isDailyScoredMode ? `+${clueReward} XP` : 'Pratik'}
                </span>
              </div>
              {visible ? (
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                  {clueText}
                </p>
              ) : (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>İstersen aşağıdaki butonla bu ipucunu açabilirsin.</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Result or Guess Controls */}
      {activeResult ? (
        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            borderColor: activeResult.won ? 'var(--accent)' : 'var(--border-hairline)',
            backgroundColor: 'var(--bg-subtle)',
          }}
        >
          <div className="flex items-start gap-3">
            {activeResult.won ? (
              <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            ) : (
              <XCircle className="w-6 h-6 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }} />
            )}
            <div className="space-y-1">
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {activeResult.won
                  ? `Harika bildin! Doğru cevap: ${question.title}`
                  : `Doğru cevap: ${question.title}`}
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {activeResult.won
                  ? selectedCategory === 'Karışık' && practiceOffset === 0 && activeResult.xpEarned > 0
                    ? `${activeResult.cluesUsed}. ipucunda yakaladın ve +${activeResult.xpEarned} XP kazandın.`
                    : `${activeResult.cluesUsed}. ipucunda doğru buldun!`
                  : `Son tahminin: "${activeResult.guessedText}".`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => resetRound(selectedCategory, practiceOffset + 1)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sonraki Soru
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {wrongMsg && (
            <p
              className="text-xs font-medium px-3 py-2 rounded-xl border"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              {wrongMsg}
            </p>
          )}

          {/* Optional 4-Choice Mode */}
          {choicesVisible && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                4 Seçenekli Tahmin {isDailyScoredMode ? '(Yarı XP)' : ''}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {fourChoices.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmit(option)}
                    className="text-left px-4 py-3 rounded-2xl border text-sm font-medium cursor-pointer transition-all hover:opacity-90 disabled:opacity-50"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Free-text guess */}
          <div className="relative">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  placeholder={inputPlaceholder}
                  maxLength={120}
                  className="w-full pl-10 pr-4 py-3 rounded-2xl border text-sm outline-none"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <button
                type="button"
                disabled={!input.trim() || submitting}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Send className="w-4 h-4" />
                Tahmin Et
              </button>
            </div>

            {filteredSuggestions.length > 0 && (
              <div
                className="absolute z-20 left-0 right-0 mt-1.5 rounded-2xl border shadow-lg overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                {filteredSuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setInput(item);
                      void handleSubmit(item);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm hover:opacity-80 cursor-pointer border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {cluesShown < 3 ? (
              <button
                type="button"
                onClick={() => setCluesShown((prev) => Math.min(3, prev + 1) as 1 | 2 | 3)}
                className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                <Eye className="w-3.5 h-3.5" />
                Bir sonraki ipucunu aç ({cluesShown + 1}. ipucu
                {isDailyScoredMode
                  ? ` · +${choicesVisible ? Math.round(XP_BY_CLUE[(cluesShown + 1) as 2 | 3] / 2) : XP_BY_CLUE[(cluesShown + 1) as 2 | 3]} XP`
                  : ''}
                )
              </button>
            ) : (
              <span />
            )}

            {!choicesVisible && (
              <button
                type="button"
                onClick={() => setChoicesVisible(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-90"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--accent)',
                }}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Şıklarla Göster (4 seçenek{isDailyScoredMode ? ' · yarı XP' : ''})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
