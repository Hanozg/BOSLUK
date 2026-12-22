import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gamepad2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Star,
  Volume2,
} from 'lucide-react';
import { getWorkoutMovesForCard } from '../data/workoutsCatalog';
import { getCachedBookRating } from '../services/apiServices';
import { useTurkishCard } from '../services/turkishTranslator';
import type { ActivityCard, SavedCardRecord } from '../types/bosluk';
import { CardArtwork } from './CardArtwork';
import { MiniGameChallenge } from './MiniGameChallenge';
import { WorkoutGuideModal, WorkoutMoveList } from './WorkoutIllustration';

interface FlipCardProps {
  card: ActivityCard;
  isFlipped: boolean;
  onToggleFlip: () => void;
  savedRecord?: SavedCardRecord;
  onToggleFavorite: (card: ActivityCard) => void;
  onCompleteCard: (card: ActivityCard) => void;
  busyAction?: boolean;
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FlipCard: React.FC<FlipCardProps> = ({
  card,
  isFlipped,
  onToggleFlip,
  savedRecord,
  onToggleFavorite,
  onCompleteCard,
  busyAction = false,
}) => {
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [revealedHints, setRevealedHints] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number>(card.timerSeconds || 0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [workoutGuideOpen, setWorkoutGuideOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  const { localizedCard, translating } = useTurkishCard(card, true);
  const hasMiniGame = card.category === 'Satranç' || card.category === 'Sudoku';
  const workoutMoves =
    card.category === 'Spor' ? getWorkoutMovesForCard(card) : undefined;
  const hasWorkoutGuide = Boolean(workoutMoves && workoutMoves.length > 0);

  // Reset interactive back-face utilities whenever the displayed card changes
  useEffect(() => {
    setCheckedIngredients({});
    setRevealedHints(0);
    setRemainingSec(card.timerSeconds || 0);
    setTimerRunning(false);
    setMiniGameOpen(false);
    setWorkoutGuideOpen(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setAudioPlaying(false);
  }, [card.id, card.timerSeconds]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleAudioPreview = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!card.audioPreviewUrl) return;
    if (!audioRef.current || audioRef.current.src !== card.audioPreviewUrl) {
      if (audioRef.current) audioRef.current.pause();
      const el = new Audio(card.audioPreviewUrl);
      el.volume = 0.7;
      el.onended = () => setAudioPlaying(false);
      el.onerror = () => setAudioPlaying(false);
      audioRef.current = el;
    }
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      void audioRef.current
        .play()
        .then(() => setAudioPlaying(true))
        .catch(() => setAudioPlaying(false));
    }
  };

  const safeExternalUrl =
    card.externalUrl && /^https:\/\//i.test(card.externalUrl) ? card.externalUrl : null;

  useEffect(() => {
    if (!timerRunning || remainingSec <= 0) return;
    const interval = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, remainingSec]);

  const isFavorite = Boolean(savedRecord?.isFavorite);
  const isCompleted = Boolean(savedRecord?.isCompleted);
  const checkedCount = Object.values(checkedIngredients).filter(Boolean).length;
  const ratingVal = card.rating ?? getCachedBookRating(card.id);
  const ratingLabel =
    ratingVal !== undefined
      ? `${ratingVal.toFixed(1)} ${card.ratingSource || 'Okur'}`
      : card.chartRank !== undefined
      ? `Top #${card.chartRank}`
      : null;

  return (
    <div className="w-full">
      {/* 3D Flip Stage */}
      <div className="flip-scene w-full h-[470px] sm:h-[500px]">
        <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
          {/* FRONT FACE */}
          <div
            role="button"
            tabIndex={0}
            aria-label={`${card.title} kartının detaylarını görmek için çevir`}
            onClick={onToggleFlip}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleFlip();
              }
            }}
            className="flip-face rounded-2xl border p-5 sm:p-6 flex flex-col justify-between cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: isCompleted ? 'var(--success)' : 'var(--border-hairline)',
              boxShadow: 'var(--card-shadow)',
              outlineColor: 'var(--accent)',
            }}
          >
            <div>
              <div className="flex items-center justify-between gap-3 mb-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                    {card.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{card.subCategory}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num shrink-0">{card.duration}</span>
                  {ratingLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold font-mono-num shrink-0 text-amber-600 dark:text-amber-400">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {ratingLabel}
                      </span>
                    </>
                  )}
                </div>
                {isCompleted && (
                  <span
                    className="inline-flex items-center gap-1 font-semibold shrink-0"
                    style={{ color: 'var(--success)' }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tamamlandı
                  </span>
                )}
              </div>

              <CardArtwork card={card} />

              <div className="mt-5">
                <h2
                  className="font-display text-xl sm:text-2xl font-bold leading-snug mb-2"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {card.title}
                </h2>
                <p
                  className="text-sm sm:text-[15px] leading-relaxed line-clamp-3"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {localizedCard.summary}
                </p>
                {translating && (
                  <p className="text-[10px] mt-1 font-medium" style={{ color: 'var(--text-muted)' }}>
                    Türkçeye çevriliyor...
                  </p>
                )}
              </div>
            </div>

            <div
              className="pt-4 mt-4 border-t flex items-center justify-between text-xs"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
            >
              <span className="truncate">
                {card.contributorName
                  ? `${
                      card.submissionKind === 'own_work' ? 'Kendi Eseri' : 'Topluluk Önerisi'
                    } · ${card.contributorName}`
                  : card.metaNote || 'Boşluk Kart Destesi'}
              </span>
              <div className="flex items-center gap-2.5 shrink-0 ml-3">
                {card.audioPreviewUrl && (
                  <button
                    type="button"
                    onClick={toggleAudioPreview}
                    aria-label={audioPlaying ? 'Önizlemeyi durdur' : '30 sn dinle'}
                    className="h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {audioPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    {audioPlaying ? 'Durdur' : 'Dinle'}
                  </button>
                )}
                <span
                  className="inline-flex items-center gap-1.5 font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Detay için çevir
                </span>
              </div>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            className="flip-face flip-face-back rounded-2xl border p-5 sm:p-6 flex flex-col justify-between"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-start justify-between gap-3 pb-3 border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="min-w-0">
                <p className="text-xs mb-1 flex items-center gap-2 flex-wrap" style={{ color: 'var(--accent)' }}>
                  <span>Arka Yüz · {card.category} / {card.subCategory}</span>
                  {ratingLabel && (
                    <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-amber-600 dark:text-amber-400">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {ratingLabel}
                    </span>
                  )}
                </p>
                <h3
                  className="font-display text-lg font-bold leading-snug truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {card.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={onToggleFlip}
                className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap border transition-colors"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <RotateCw className="w-3.5 h-3.5" />
                Ön Yüz
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto bosluk-scroll py-4 space-y-5 pr-1">
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {localizedCard.backSummary}
              </p>
              {translating && (
                <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Açıklama ve adımlar Türkçeleştiriliyor...
                </p>
              )}

              {/* Contributor Credit & Safe External Link (Approved Community Cards & Music) */}
              {(card.contributorName || safeExternalUrl) && (
                <div
                  className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <span style={{ color: 'var(--text-primary)' }}>
                    {card.contributorName ? (
                      <>
                        <strong>
                          {card.submissionKind === 'own_work'
                            ? 'Yaratıcı / Kendi Eseri'
                            : 'Öneren Üye'}
                          :
                        </strong>{' '}
                        {card.contributorName}
                      </>
                    ) : (
                      'Dış kaynak bağlantısı'
                    )}
                  </span>
                  {safeExternalUrl && (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      Kaynağa Git
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {/* 30-Second Random Obscure Music Preview Player */}
              {card.audioPreviewUrl && (
                <div
                  className="rounded-xl p-3.5 border flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Volume2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">30 Saniyelik Parça Önizleme</p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                        {card.creatorName || 'Bağımsız Müzisyen'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAudioPreview}
                    className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {audioPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Durdur
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Dinle
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Built-in Activity Timer (Spor / Kitap / Sudoku / Yemek / Satranç / Örgü) */}
              {card.timerSeconds && card.timerSeconds > 0 && (
                <div
                  className="rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Aktivite Sayacı
                      </p>
                      <p
                        className="font-mono-num text-lg font-semibold leading-tight"
                        style={{
                          color: remainingSec === 0 ? 'var(--success)' : 'var(--text-primary)',
                        }}
                      >
                        {remainingSec === 0 ? 'Tamamlandı!' : formatClock(remainingSec)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTimerRunning((r) => !r);
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      {timerRunning ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          Duraklat
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Başlat
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Sayacı sıfırla"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTimerRunning(false);
                        setRemainingSec(card.timerSeconds || 0);
                      }}
                      className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center cursor-pointer border"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Checkable Ingredients / Materials List */}
              {localizedCard.ingredients && localizedCard.ingredients.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Malzemeler
                    </h4>
                    <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                      {checkedCount}/{localizedCard.ingredients.length} hazır
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {localizedCard.ingredients.map((item, idx) => {
                      const checked = Boolean(checkedIngredients[idx]);
                      return (
                        <li key={`${card.id}-ing-${idx}`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCheckedIngredients((prev) => ({
                                ...prev,
                                [idx]: !prev[idx],
                              }));
                            }}
                            className="w-full text-left flex items-start gap-2.5 py-1.5 px-2 rounded-lg text-sm transition-colors cursor-pointer"
                            style={{
                              backgroundColor: checked ? 'var(--accent-soft)' : 'transparent',
                              color: checked ? 'var(--text-muted)' : 'var(--text-secondary)',
                            }}
                          >
                            <span
                              className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0"
                              style={{
                                borderColor: checked ? 'var(--accent)' : 'var(--border-hairline)',
                                backgroundColor: checked ? 'var(--accent)' : 'transparent',
                                color: 'var(--accent-contrast)',
                              }}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className={checked ? 'line-through' : ''}>{item}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Illustrated Interactive Workout Move List for Spor */}
              {hasWorkoutGuide && workoutMoves && (
                <WorkoutMoveList
                  moves={workoutMoves}
                  rounds={card.workoutRounds}
                  difficulty={card.workoutDifficulty}
                  calories={card.workoutCalories}
                  onOpenGuided={() => setWorkoutGuideOpen(true)}
                />
              )}

              {/* Numbered Steps (non-illustrated cards) */}
              {!hasWorkoutGuide && localizedCard.steps && localizedCard.steps.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
                    Adım Adım Rehber
                  </h4>
                  <ol className="space-y-2">
                    {localizedCard.steps.map((step, idx) => (
                      <li
                        key={`${card.id}-step-${idx}`}
                        className="flex items-start gap-2.5 text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span
                          className="font-mono-num text-xs font-semibold mt-0.5 shrink-0"
                          style={{ color: 'var(--accent)' }}
                        >
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Progressive Hints for Sudoku & Chess */}
              {card.hints && card.hints.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Kademeli İpuçları
                    </h4>
                    {revealedHints < card.hints.length && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRevealedHints((n) => Math.min(card.hints!.length, n + 1));
                        }}
                        className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        İpucu Göster ({revealedHints}/{card.hints.length})
                      </button>
                    )}
                  </div>
                  {revealedHints === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Takıldığında yukarıdan adım adım ipucu açabilirsin.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {card.hints.slice(0, revealedHints).map((hint, idx) => (
                        <li
                          key={`${card.id}-hint-${idx}`}
                          className="text-sm rounded-lg p-2.5 border"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {hint}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Footer hint */}
            <div
              className="pt-3 border-t flex items-center justify-between text-xs"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
            >
              <span>{card.metaNote || card.duration}</span>
              <span className="font-mono-num">Boşluk Tuşu: Çevir</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Action Dock below the card */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onToggleFlip}
          className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap transition-colors"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          <RotateCw className="w-4 h-4" />
          {isFlipped ? 'Ön Yüze Dön' : 'Kartı Çevir'}
        </button>

        <button
          type="button"
          disabled={busyAction}
          onClick={() => onToggleFavorite(localizedCard)}
          className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap transition-colors disabled:opacity-60"
          style={{
            backgroundColor: isFavorite ? 'var(--accent-soft)' : 'var(--bg-surface)',
            borderColor: isFavorite ? 'var(--accent)' : 'var(--border-hairline)',
            color: isFavorite ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          {isFavorite ? 'Favorilerde' : 'Favorilere Ekle'}
        </button>

        {hasMiniGame && (
          <button
            type="button"
            onClick={() => setMiniGameOpen(true)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap transition-colors"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Gamepad2 className="w-4 h-4" />
            {isCompleted ? 'Mini Oyunu Tekrar Oyna' : 'Mini Oyunla Test Et & Tamamla'}
          </button>
        )}

        {hasWorkoutGuide && (
          <button
            type="button"
            onClick={() => setWorkoutGuideOpen(true)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 border cursor-pointer whitespace-nowrap transition-colors"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Play className="w-4 h-4" />
            Hareket Çizimleri
          </button>
        )}

        <button
          type="button"
          disabled={isCompleted || busyAction}
          onClick={() => onCompleteCard(localizedCard)}
          className="min-h-[44px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-opacity disabled:cursor-default"
          style={{
            backgroundColor: isCompleted ? 'var(--bg-subtle)' : 'var(--accent)',
            color: isCompleted ? 'var(--success)' : 'var(--accent-contrast)',
            border: isCompleted ? '1px solid var(--success)' : '1px solid transparent',
          }}
        >
          <CheckCircle2 className="w-4 h-4" />
          {isCompleted ? 'Tamamlandı (+25 XP Alındı)' : 'Tamamlandı (+25 XP)'}
        </button>
      </div>

      {miniGameOpen && hasMiniGame && (
        <MiniGameChallenge
          card={localizedCard}
          isCompleted={isCompleted}
          onSuccessComplete={onCompleteCard}
          onClose={() => setMiniGameOpen(false)}
        />
      )}

      {workoutGuideOpen && hasWorkoutGuide && workoutMoves && (
        <WorkoutGuideModal
          card={card}
          moves={workoutMoves}
          isCompleted={isCompleted}
          onComplete={() => onCompleteCard(localizedCard)}
          onClose={() => setWorkoutGuideOpen(false)}
        />
      )}
    </div>
  );
};
