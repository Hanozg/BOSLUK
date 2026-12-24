import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Crown,
  Dumbbell,
  Music,
  RefreshCw,
  Scissors,
  Sparkles,
  Tv,
  Utensils,
} from 'lucide-react';
import {
  getMemoryBestMoves,
  getMemoryRoundsToday,
  incrementMemoryRoundsToday,
  saveMemoryBestMoves,
} from '../services/ritualsService';

type BoardMode = '4x3' | '4x4';

interface MemorySymbol {
  id: string;
  label: string;
  Icon: React.FC<{ className?: string }>;
}

const SYMBOL_POOL: MemorySymbol[] = [
  { id: 'kitap', label: 'Kitap', Icon: BookOpen },
  { id: 'film', label: 'Film', Icon: Clapperboard },
  { id: 'dizi', label: 'Dizi', Icon: Tv },
  { id: 'yemek', label: 'Yemek', Icon: Utensils },
  { id: 'satranc', label: 'Satranç', Icon: Crown },
  { id: 'spor', label: 'Spor', Icon: Dumbbell },
  { id: 'muzik', label: 'Müzik', Icon: Music },
  { id: 'orgu', label: 'Örgü', Icon: Scissors },
];

interface DeckCard {
  uid: string;
  symbolId: string;
  label: string;
  Icon: React.FC<{ className?: string }>;
  matched: boolean;
}

function createShuffledDeck(mode: BoardMode): DeckCard[] {
  const pairCount = mode === '4x3' ? 6 : 8;
  const chosen = SYMBOL_POOL.slice(0, pairCount);
  const deck: DeckCard[] = [];
  chosen.forEach((sym) => {
    deck.push({ uid: `${sym.id}_a`, symbolId: sym.id, label: sym.label, Icon: sym.Icon, matched: false });
    deck.push({ uid: `${sym.id}_b`, symbolId: sym.id, label: sym.label, Icon: sym.Icon, matched: false });
  });
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

interface CalmMemoryGameProps {
  onRoundComplete: (params: { xpEarned: number; label: string }) => Promise<void> | void;
}

export const CalmMemoryGame: React.FC<CalmMemoryGameProps> = ({ onRoundComplete }) => {
  const [boardMode, setBoardMode] = useState<BoardMode>('4x3');
  const [deck, setDeck] = useState<DeckCard[]>(() => createShuffledDeck('4x3'));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState<number | null>(() => getMemoryBestMoves('4x3'));
  const [roundsToday, setRoundsToday] = useState<number>(() => getMemoryRoundsToday());
  const [completedXp, setCompletedXp] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);

  const resetBoard = (mode: BoardMode = boardMode) => {
    setBoardMode(mode);
    setDeck(createShuffledDeck(mode));
    setFlipped([]);
    setMoves(0);
    setLocked(false);
    setCompletedXp(null);
    setBestMoves(getMemoryBestMoves(mode));
  };

  useEffect(() => {
    if (flipped.length !== 2) return;
    const [firstIdx, secondIdx] = flipped;
    const first = deck[firstIdx];
    const second = deck[secondIdx];
    if (!first || !second) return;

    setLocked(true);
    if (first.symbolId === second.symbolId) {
      const nextDeck = deck.map((card, i) =>
        i === firstIdx || i === secondIdx ? { ...card, matched: true } : card
      );
      const t = window.setTimeout(() => {
        setDeck(nextDeck);
        setFlipped([]);
        setLocked(false);

        if (nextDeck.every((c) => c.matched)) {
          const finalMoves = moves;
          setBestMoves(saveMemoryBestMoves(boardMode, finalMoves));
          const prevRounds = getMemoryRoundsToday();
          const nextRounds = incrementMemoryRoundsToday();
          setRoundsToday(nextRounds);

          const xpEarned = prevRounds === 0 ? 20 : prevRounds < 3 ? 5 : 0;
          setCompletedXp(xpEarned);
          if (xpEarned > 0) {
            void onRoundComplete({
              xpEarned,
              label:
                prevRounds === 0
                  ? 'Huzurlu Hafıza (günün ilk turu)'
                  : 'Huzurlu Hafıza (ek tur)',
            });
          }
        }
      }, 360);
      return () => window.clearTimeout(t);
    }

    const t = window.setTimeout(() => {
      setFlipped([]);
      setLocked(false);
    }, 760);
    return () => window.clearTimeout(t);
  }, [flipped, deck, moves, boardMode, onRoundComplete]);

  const handleFlip = (idx: number) => {
    if (locked) return;
    if (flipped.includes(idx)) return;
    if (deck[idx]?.matched) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
    }
  };

  const matchedPairs = deck.filter((c) => c.matched).length / 2;
  const totalPairs = deck.length / 2;
  const allDone = totalPairs > 0 && matchedPairs === totalPairs;

  return (
    <div
      className="rounded-3xl border p-6 sm:p-8"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Huzurlu Hafıza
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Süre baskısı yok, ceza yok. Kendi hızında kategori kartlarını eşleştir.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(['4x3', '4x4'] as BoardMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => resetBoard(mode)}
              className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
              style={{
                borderColor: boardMode === mode ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: boardMode === mode ? 'var(--bg-subtle)' : 'transparent',
                color: boardMode === mode ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {mode === '4x3' ? 'Kolay (4×3)' : 'Normal (4×4)'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => resetBoard(boardMode)}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
            aria-label="Yeniden karıştır"
            title="Yeniden karıştır"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 text-xs">
        <div className="flex items-center gap-4">
          <span style={{ color: 'var(--text-muted)' }}>
            Hamle: <strong style={{ color: 'var(--text-primary)' }}>{moves}</strong>
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            Eşleşen: <strong style={{ color: 'var(--text-primary)' }}>{matchedPairs}/{totalPairs}</strong>
          </span>
          {bestMoves !== null && (
            <span style={{ color: 'var(--text-muted)' }}>
              En iyi ({boardMode}): <strong style={{ color: 'var(--accent)' }}>{bestMoves} hamle</strong>
            </span>
          )}
        </div>
        <span style={{ color: 'var(--text-muted)' }}>
          Bugünkü XP ödülleri: <strong style={{ color: 'var(--accent)' }}>{Math.min(roundsToday, 3)}/3</strong>
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 max-w-md mx-auto">
        {deck.map((card, idx) => {
          const revealed = card.matched || flipped.includes(idx);
          const Icon = card.Icon;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                card.matched ? 'opacity-85 scale-[0.98]' : revealed ? 'scale-[1.02]' : 'hover:opacity-90'
              }`}
              style={{
                borderColor: revealed ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: revealed ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                color: revealed ? 'var(--accent)' : 'var(--text-muted)',
              }}
              aria-label={revealed ? card.label : 'Kapalı kart'}
            >
              {revealed ? (
                <>
                  <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                  <span className="text-[10px] sm:text-[11px] font-medium" style={{ color: 'var(--text-primary)' }}>
                    {card.label}
                  </span>
                </>
              ) : (
                <Sparkles className="w-5 h-5 opacity-45" />
              )}
            </button>
          );
        })}
      </div>

      {allDone && (
        <div
          className="mt-6 max-w-md mx-auto rounded-2xl border p-4 text-center space-y-2"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            Tebrikler! {moves} hamlede tamamladın.
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {completedXp && completedXp > 0
              ? `+${completedXp} XP hesabına ve ağacına eklendi.`
              : 'Bugünkü 3 ödüllü tur tamamlandı; dilediğin kadar huzurla oynayabilirsin.'}
          </p>
          <button
            type="button"
            onClick={() => resetBoard(boardMode)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer mt-1"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Yeni Tur Başlat
          </button>
        </div>
      )}
    </div>
  );
};
