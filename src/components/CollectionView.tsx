import React, { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Search, X } from 'lucide-react';
import { getCachedTurkish } from '../services/turkishTranslator';
import type { ActivityCard, SavedCardRecord } from '../types/bosluk';
import { CardArtwork } from './CardArtwork';
import { FlipCard } from './FlipCard';

interface CollectionViewProps {
  savedCards: Record<string, SavedCardRecord>;
  onToggleFavorite: (card: ActivityCard) => void;
  onCompleteCard: (card: ActivityCard) => void;
  onExploreStart: () => void;
  busyAction?: boolean;
}

type CollectionTab = 'favorites' | 'completed' | 'all';

function recordToActivityCard(rec: SavedCardRecord): ActivityCard {
  return {
    id: rec.cardId,
    category: rec.category,
    subCategory: rec.subCategory,
    title: rec.title,
    duration: (rec.duration as ActivityCard['duration']) || '30-45 Dakika',
    summary: rec.summary,
    backSummary: rec.backSummary,
    poster: rec.poster || undefined,
    metaNote: rec.isCompleted
      ? `Tamamlandı · ${new Date(rec.completedAt).toLocaleDateString('tr-TR')}`
      : 'Kaydedilen Kart',
  };
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  savedCards,
  onToggleFavorite,
  onCompleteCard,
  onExploreStart,
  busyAction = false,
}) => {
  const [tab, setTab] = useState<CollectionTab>('all');
  const [queryText, setQueryText] = useState('');
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectFlipped, setInspectFlipped] = useState(false);

  const allRecords = useMemo(() => Object.values(savedCards), [savedCards]);

  const counts = useMemo(() => {
    const favorites = allRecords.filter((r) => r.isFavorite).length;
    const completed = allRecords.filter((r) => r.isCompleted).length;
    return { all: allRecords.length, favorites, completed };
  }, [allRecords]);

  const visibleRecords = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return allRecords.filter((rec) => {
      const tabMatch =
        tab === 'all' ||
        (tab === 'favorites' && rec.isFavorite) ||
        (tab === 'completed' && rec.isCompleted);
      const qMatch =
        !q ||
        rec.title.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        rec.subCategory.toLowerCase().includes(q);
      return tabMatch && qMatch;
    });
  }, [allRecords, tab, queryText]);

  const inspectedRecord = inspectId ? savedCards[inspectId] : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Koleksiyonum</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Favoriye aldığın ve tamamladığın tüm aktivite kartları burada birikir.
          </p>
        </div>

        {/* Segmented filter bar */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {(
            [
              { id: 'all', label: `Tümü (${counts.all})` },
              { id: 'favorites', label: `Favoriler (${counts.favorites})` },
              { id: 'completed', label: `Tamamlanan (${counts.completed})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search Bar */}
      {allRecords.length > 0 && (
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Koleksiyonda ara..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border text-sm focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      )}

      {/* Grid or Empty State */}
      {visibleRecords.length === 0 ? (
        <div
          className="rounded-2xl border p-10 text-center space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h2 className="font-display text-xl font-bold">
            {allRecords.length === 0
              ? 'Koleksiyonun henüz boş'
              : 'Bu filtrede kayıtlı kart bulunamadı'}
          </h2>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
            {allRecords.length === 0
              ? 'Keşfet bölümünden ilgini çeken kartları favorilere ekleyebilir veya tamamladıkça XP kazanıp burada saklayabilirsin.'
              : 'Arama metnini veya sekme filtresini değiştirerek diğer kayıtlarına ulaşabilirsin.'}
          </p>
          <button
            type="button"
            onClick={allRecords.length === 0 ? onExploreStart : () => { setTab('all'); setQueryText(''); }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            {allRecords.length === 0 ? 'Kart Keşfetmeye Başla' : 'Tüm Kayıtları Göster'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleRecords.map((rec) => {
            const cardObj = recordToActivityCard(rec);
            return (
              <article
                key={rec.cardId}
                className="rounded-2xl border p-4 flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectId(rec.cardId);
                      setInspectFlipped(false);
                    }}
                    className="w-full text-left cursor-pointer focus-visible:outline-2 rounded-xl"
                  >
                    <CardArtwork card={cardObj} compact />
                  </button>

                  <div
                    className="flex items-center gap-2 text-xs mt-3.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                      {rec.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{rec.subCategory}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num shrink-0">{rec.duration}</span>
                  </div>

                  <h3 className="font-display font-bold text-base mt-1.5 line-clamp-2">
                    {rec.title}
                  </h3>
                  <p
                    className="text-xs leading-relaxed mt-1.5 line-clamp-2"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {getCachedTurkish(rec.summary) || rec.summary}
                  </p>
                </div>

                <div
                  className="pt-3 mt-4 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setInspectId(rec.cardId);
                      setInspectFlipped(false);
                    }}
                    className="min-h-[38px] text-xs font-semibold cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    Kartı Aç
                  </button>

                  <div className="flex items-center gap-2">
                    {rec.isCompleted && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-medium"
                        style={{ color: 'var(--success)' }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tamamlandı
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busyAction}
                      aria-label={rec.isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                      onClick={() => onToggleFavorite(cardObj)}
                      className="min-h-[38px] min-w-[38px] rounded-lg inline-flex items-center justify-center border cursor-pointer"
                      style={{
                        borderColor: rec.isFavorite ? 'var(--accent)' : 'var(--border-hairline)',
                        color: rec.isFavorite ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      <Bookmark className={`w-4 h-4 ${rec.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Inspect Modal */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setInspectId(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border p-5 sm:p-6 max-h-[92vh] overflow-y-auto bosluk-scroll"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-semibold">Koleksiyon Kartı</p>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setInspectId(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FlipCard
              card={recordToActivityCard(inspectedRecord)}
              isFlipped={inspectFlipped}
              onToggleFlip={() => setInspectFlipped((f) => !f)}
              savedRecord={inspectedRecord}
              onToggleFavorite={onToggleFavorite}
              onCompleteCard={onCompleteCard}
              busyAction={busyAction}
            />
          </div>
        </div>
      )}
    </div>
  );
};
