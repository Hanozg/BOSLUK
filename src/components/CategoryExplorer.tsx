import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Globe,
  RefreshCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { CATEGORY_MAP } from '../data/staticCatalog';
import {
  fetchDeckCards,
  getCachedBookRating,
  hydrateMissingPosters,
} from '../services/apiServices';
import {
  DURATION_OPTIONS,
  type ActivityCard,
  type CategoryName,
  type DurationFilter,
  type SavedCardRecord,
} from '../types/bosluk';
import { CategoryIcon } from './CardArtwork';
import { FlipCard } from './FlipCard';

interface CategoryExplorerProps {
  category: CategoryName;
  onBack: () => void;
  savedCards: Record<string, SavedCardRecord>;
  onToggleFavorite: (card: ActivityCard) => void;
  onCompleteCard: (card: ActivityCard) => void;
  busyAction?: boolean;
}

export const CategoryExplorer: React.FC<CategoryExplorerProps> = ({
  category,
  onBack,
  savedCards,
  onToggleFavorite,
  onCompleteCard,
  busyAction = false,
}) => {
  const catDef = CATEGORY_MAP[category];
  const [selectedSub, setSelectedSub] = useState<string>(catDef.subCategories[0]);
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('Fark Etmez');
  const [sortMode, setSortMode] = useState<'default' | 'rating'>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [rawDeck, setRawDeck] = useState<ActivityCard[]>([]);
  const [webPage, setWebPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    setSelectedSub(CATEGORY_MAP[category].subCategories[0]);
    setDurationFilter('Fark Etmez');
    setSortMode('default');
    setSearchQuery('');
    setWebPage(0);
  }, [category]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setWebPage(0);
    setCurrentIndex(0);
    setIsFlipped(false);

    fetchDeckCards(category, selectedSub, 0, false).then((cards) => {
      if (!active) return;
      setRawDeck(cards);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [category, selectedSub]);

  // Automatically fetch and sync missing photos for cards in the active deck
  useEffect(() => {
    if (loading || rawDeck.length === 0) return;
    const hasMissing = rawDeck.some((c) => !c.poster || c.poster.trim().length === 0);
    if (!hasMissing) return;

    return hydrateMissingPosters(rawDeck, (cardId, posterUrl) => {
      setRawDeck((prev) =>
        prev.map((item) => (item.id === cardId ? { ...item, poster: posterUrl } : item))
      );
    });
  }, [loading, rawDeck]);

  const handleFetchMoreFromWeb = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    const nextPage = webPage + 1;
    try {
      const incoming = await fetchDeckCards(category, selectedSub, nextPage, true);
      setRawDeck((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        const uniqueNew = incoming.filter((c) => !seen.has(c.id));
        if (uniqueNew.length === 0) return prev;
        return [...prev, ...uniqueNew];
      });
      setWebPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  const filteredDeck = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rawDeck.filter((card) => {
      const durationMatch =
        durationFilter === 'Fark Etmez' || card.duration === durationFilter;
      const searchMatch =
        !q ||
        card.title.toLowerCase().includes(q) ||
        card.summary.toLowerCase().includes(q);
      return durationMatch && searchMatch;
    });

    if (sortMode === 'rating') {
      const normalizeScore = (c: ActivityCard): number => {
        const val = c.rating ?? getCachedBookRating(c.id);
        if (val !== undefined) {
          const scale = c.rating !== undefined ? c.ratingScale || 10 : 5;
          return (val / scale) * 10;
        }
        return -1;
      };
      return [...list].sort((a, b) => {
        const sa = normalizeScore(a);
        const sb = normalizeScore(b);
        if (sa !== sb) return sb - sa;
        if (a.chartRank !== undefined && b.chartRank !== undefined) {
          return a.chartRank - b.chartRank;
        }
        if (a.chartRank !== undefined) return -1;
        if (b.chartRank !== undefined) return 1;
        return 0;
      });
    }

    return list;
  }, [rawDeck, durationFilter, searchQuery, sortMode]);

  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [durationFilter, searchQuery, sortMode]);

  const currentCard = filteredDeck[currentIndex] || null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (filteredDeck.length === 0) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsFlipped(false);
        setCurrentIndex((i) => Math.min(filteredDeck.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsFlipped(false);
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredDeck.length]);

  const handleShuffle = () => {
    if (rawDeck.length < 2) return;
    const copy = [...rawDeck];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setRawDeck(copy);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Category Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            Kategoriler
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span style={{ color: 'var(--accent)' }}>
                <CategoryIcon category={category} className="w-5 h-5" />
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">
                {category} Keşfi
              </h1>
            </div>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {catDef.tagline} · Kaynak: {catDef.webSourceName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleFetchMoreFromWeb()}
            disabled={loading || loadingMore}
            className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <RefreshCw className={`w-4 h-4 ${loadingMore ? 'animate-spin' : ''}`} />
            {loadingMore ? 'Web’den Çekiliyor...' : 'Web’den Yeni Çek'}
          </button>

          <button
            type="button"
            onClick={handleShuffle}
            disabled={rawDeck.length < 2 || loading}
            className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-45"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <Shuffle className="w-4 h-4" />
            Karıştır
          </button>
        </div>
      </div>

      {/* Responsive 2-Column Desktop Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Filter & Subcategory Controls */}
        <aside
          className="lg:col-span-4 rounded-2xl border p-5 space-y-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <label
              htmlFor="deck-search"
              className="block text-xs font-semibold mb-2"
              style={{ color: 'var(--text-muted)' }}
            >
              Deste İçinde Ara
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                id="deck-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Başlık, yazar veya anahtar kelime..."
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Alt Tür Seçimi
              </span>
              <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                {catDef.subCategories.length} tür
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto bosluk-scroll pr-1">
              {catDef.subCategories.map((sub) => {
                const active = selectedSub === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSub(sub)}
                    className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-left truncate border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                      borderColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                    }}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 mb-2.5">
              <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Ayırabileceğin Süre
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((dur) => {
                const active = durationFilter === dur;
                return (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setDurationFilter(dur)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {dur}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort Mode Selector (Recommended vs Highest Score) */}
          <div>
            <div className="flex items-center gap-1.5 mb-2.5">
              <Star className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Sıralama
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'default', label: 'Önerilen' },
                  { id: 'rating', label: 'En Yüksek Puan' },
                ] as const
              ).map((opt) => {
                const active = sortMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortMode(opt.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Web Source Info */}
          <div
            className="pt-4 border-t flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              {catDef.webSourceName}
            </span>
            <span className="font-mono-num">{rawDeck.length} kart yüklü</span>
          </div>
        </aside>

        {/* Right Focal Card Stage */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>
              {selectedSub} · {durationFilter}
            </span>
            <span className="font-mono-num">
              {loading
                ? 'Web’den taze kapaklar ve içerikler çekiliyor...'
                : filteredDeck.length > 0
                ? `Kart ${currentIndex + 1} / ${filteredDeck.length}`
                : '0 kart eşleşti'}
            </span>
          </div>

          {loading ? (
            <div
              className="w-full h-[500px] rounded-2xl border p-6 flex flex-col justify-between animate-pulse"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="space-y-4">
                <div className="h-4 w-48 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }} />
                <div className="h-56 w-full rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }} />
                <div className="h-7 w-2/3 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }} />
                <div className="h-4 w-full rounded" style={{ backgroundColor: 'var(--bg-subtle)' }} />
              </div>
              <div className="h-4 w-32 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }} />
            </div>
          ) : !currentCard ? (
            <div
              className="w-full rounded-2xl border p-10 text-center space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h3 className="font-display text-xl font-bold">
                Bu süre filtresinde kart bulunamadı
              </h3>
              <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                “{selectedSub}” alt türünde “{durationFilter}” süresine uyan içerik yok. Tüm
                süreleri açarak destedeki {rawDeck.length} kartın tamamını görebilirsin.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDurationFilter('Fark Etmez');
                  setSearchQuery('');
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                Tüm Süreleri Göster
              </button>
            </div>
          ) : (
            <>
              <FlipCard
                card={currentCard}
                isFlipped={isFlipped}
                onToggleFlip={() => setIsFlipped((f) => !f)}
                savedRecord={savedCards[currentCard.id]}
                onToggleFavorite={onToggleFavorite}
                onCompleteCard={onCompleteCard}
                busyAction={busyAction}
              />

              {/* Previous / Next Navigation Bar */}
              <div
                className="flex items-center justify-between gap-3 pt-3 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    setIsFlipped(false);
                    setCurrentIndex((i) => Math.max(0, i - 1));
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                  Önceki Kart
                </button>

                <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                  {currentIndex + 1} / {filteredDeck.length}
                </span>

                <button
                  type="button"
                  disabled={currentIndex >= filteredDeck.length - 1}
                  onClick={() => {
                    setIsFlipped(false);
                    setCurrentIndex((i) => Math.min(filteredDeck.length - 1, i + 1));
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Sonraki Kart
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Visual Cover Strip (Quick-Jump Gallery of Loaded Covers) */}
              {filteredDeck.length > 1 && (
                <div className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-semibold">Destedeki Kapaklar ({filteredDeck.length})</span>
                    <span>Doğrudan atlamak için bir kapağa tıkla</span>
                  </div>
                  <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2 bosluk-scroll">
                    {filteredDeck.map((c, idx) => {
                      const active = idx === currentIndex;
                      const thumbRating = c.rating ?? getCachedBookRating(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setIsFlipped(false);
                            setCurrentIndex(idx);
                          }}
                          className="shrink-0 w-24 rounded-xl border overflow-hidden text-left cursor-pointer transition-transform hover:-translate-y-0.5"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                            boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
                          }}
                        >
                          <div
                            className="relative w-full h-24 overflow-hidden flex items-center justify-center"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                          >
                            {thumbRating !== undefined ? (
                              <span
                                className="absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono-num text-white backdrop-blur-sm"
                                style={{ backgroundColor: 'rgba(12, 12, 16, 0.78)' }}
                              >
                                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                                {thumbRating.toFixed(1)}
                              </span>
                            ) : c.chartRank !== undefined ? (
                              <span
                                className="absolute top-1.5 right-1.5 z-10 inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono-num text-amber-300 backdrop-blur-sm"
                                style={{ backgroundColor: 'rgba(12, 12, 16, 0.78)' }}
                              >
                                #{c.chartRank}
                              </span>
                            ) : null}
                            {c.poster ? (
                              <img
                                src={c.poster}
                                alt={c.title}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span style={{ color: 'var(--accent)' }}>
                                <CategoryIcon category={c.category} className="w-5 h-5" />
                              </span>
                            )}
                          </div>
                          <p
                            className="px-2 py-1.5 text-[11px] font-medium truncate"
                            style={{ color: active ? 'var(--accent)' : 'var(--text-secondary)' }}
                          >
                            {c.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
