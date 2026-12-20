import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { CATEGORY_MAP } from '../data/staticCatalog';
import { fetchDeckCards } from '../services/apiServices';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [rawDeck, setRawDeck] = useState<ActivityCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Sync subcategory when switching categories
  useEffect(() => {
    setSelectedSub(CATEGORY_MAP[category].subCategories[0]);
    setDurationFilter('Fark Etmez');
    setSearchQuery('');
  }, [category]);

  // Fetch deck cards (live API or curated catalog)
  useEffect(() => {
    let active = true;
    setLoading(true);
    setCurrentIndex(0);
    setIsFlipped(false);

    fetchDeckCards(category, selectedSub).then((cards) => {
      if (!active) return;
      setRawDeck(cards);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [category, selectedSub]);

  // Working Duration Filter + Live Search Filter
  const filteredDeck = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rawDeck.filter((card) => {
      const durationMatch =
        durationFilter === 'Fark Etmez' || card.duration === durationFilter;
      const searchMatch =
        !q ||
        card.title.toLowerCase().includes(q) ||
        card.summary.toLowerCase().includes(q);
      return durationMatch && searchMatch;
    });
  }, [rawDeck, durationFilter, searchQuery]);

  // Clamp index on filter changes
  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [durationFilter, searchQuery]);

  const currentCard = filteredDeck[currentIndex] || null;

  // Keyboard navigation (Left/Right arrows & Space to flip)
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
              {catDef.tagline}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
            Desteyi Karıştır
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
          {/* Search within deck */}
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
                placeholder="Başlık veya anahtar kelime..."
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          {/* Subcategory Selector */}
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

          {/* Working Duration Filter */}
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
        </aside>

        {/* Right Focal Card Stage */}
        <section className="lg:col-span-8 space-y-4">
          {/* Deck Header Strip */}
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>
              {selectedSub} · {durationFilter}
            </span>
            <span className="font-mono-num">
              {loading
                ? 'Yükleniyor...'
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
                <div className="h-4 w-44 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }} />
                <div className="h-52 w-full rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }} />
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

                {/* Progress dots / counter */}
                <div className="hidden sm:flex items-center gap-1.5">
                  {filteredDeck.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`Kart ${idx + 1}`}
                      onClick={() => {
                        setIsFlipped(false);
                        setCurrentIndex(idx);
                      }}
                      className="h-2 rounded-full transition-all cursor-pointer"
                      style={{
                        width: idx === currentIndex ? '22px' : '8px',
                        backgroundColor:
                          idx === currentIndex ? 'var(--accent)' : 'var(--border-hairline)',
                      }}
                    />
                  ))}
                </div>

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
            </>
          )}
        </section>
      </div>
    </div>
  );
};
