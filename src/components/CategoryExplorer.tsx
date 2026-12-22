import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CATEGORY_MAP } from '../data/staticCatalog';
import {
  fetchDeckCards,
  getCachedBookRating,
  hydrateMissingPosters,
} from '../services/apiServices';
import {
  applyCardOverride,
  deleteCardOverride,
  saveCardOverride,
} from '../services/staffAndConfig';
import {
  CARD_OVERRIDE_LIMITS,
  DURATION_OPTIONS,
  SITE_CONFIG_LIMITS,
  type ActivityCard,
  type CardOverrideRecord,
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
  communityCards?: ActivityCard[];
  categoryTaglineOverride?: string;
  cardOverrides?: Record<string, CardOverrideRecord>;
  canModerate?: boolean;
  authUser?: User | null;
  actorName?: string;
  onSaveCategoryTagline?: (category: CategoryName, tagline: string) => Promise<void>;
  onNotify?: (message: string, tone?: 'success' | 'info') => void;
  onOpenSubmit?: (category: CategoryName) => void;
  onToggleFavorite: (card: ActivityCard) => void;
  onCompleteCard: (card: ActivityCard) => void;
  busyAction?: boolean;
}

export const CategoryExplorer: React.FC<CategoryExplorerProps> = ({
  category,
  onBack,
  savedCards,
  communityCards = [],
  categoryTaglineOverride,
  cardOverrides = {},
  canModerate = false,
  authUser = null,
  actorName = 'Yetkili',
  onSaveCategoryTagline,
  onNotify,
  onOpenSubmit,
  onToggleFavorite,
  onCompleteCard,
  busyAction = false,
}) => {
  const catDef = CATEGORY_MAP[category];
  const effectiveTagline = categoryTaglineOverride || catDef.tagline;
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

  // Moderation UI states (only visible to mods/admins)
  const [editingTagline, setEditingTagline] = useState(false);
  const [taglineDraft, setTaglineDraft] = useState(effectiveTagline);
  const [savingTagline, setSavingTagline] = useState(false);
  const [editCardTarget, setEditCardTarget] = useState<ActivityCard | null>(null);
  const [editDraft, setEditDraft] = useState({
    title: '',
    subCategory: '',
    duration: '' as string,
    summary: '',
    backSummary: '',
    metaNote: '',
    poster: '',
  });
  const [savingCardEdit, setSavingCardEdit] = useState(false);
  const [confirmHideCard, setConfirmHideCard] = useState<ActivityCard | null>(null);
  const [busyModAction, setBusyModAction] = useState(false);
  const [showHiddenPanel, setShowHiddenPanel] = useState(false);

  useEffect(() => {
    setTaglineDraft(effectiveTagline);
  }, [effectiveTagline, category]);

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

  const categoryOverridesList = useMemo(() => {
    return Object.values(cardOverrides)
      .filter((o) => o.category === category)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [cardOverrides, category]);

  const hiddenCountInCategory = useMemo(
    () => categoryOverridesList.filter((o) => o.hidden).length,
    [categoryOverridesList]
  );

  const filteredDeck = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const seen = new Set(rawDeck.map((c) => c.id));
    const merged = [
      ...communityCards.filter((c) => c.category === category && !seen.has(c.id)),
      ...rawDeck,
    ];
    const normalized = merged
      .filter((card) => !cardOverrides[card.id]?.hidden)
      .map((card) => applyCardOverride(card, cardOverrides[card.id]));

    const list = normalized.filter((card) => {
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
  }, [rawDeck, communityCards, category, cardOverrides, durationFilter, searchQuery, sortMode]);

  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [durationFilter, searchQuery, sortMode]);

  useEffect(() => {
    if (currentIndex >= filteredDeck.length && filteredDeck.length > 0) {
      setCurrentIndex(filteredDeck.length - 1);
    }
  }, [currentIndex, filteredDeck.length]);

  const currentCard = filteredDeck[currentIndex] || null;

  const openCardEditor = (card: ActivityCard) => {
    const existingOv = cardOverrides[card.id];
    setEditCardTarget(card);
    setEditDraft({
      title: existingOv?.title || card.title,
      subCategory: existingOv?.subCategory || card.subCategory,
      duration: existingOv?.duration || card.duration,
      summary: existingOv?.summary || card.summary,
      backSummary: existingOv?.backSummary || card.backSummary,
      metaNote: existingOv?.metaNote || card.metaNote || '',
      poster: existingOv?.poster || (card.poster?.startsWith('https://') ? card.poster : ''),
    });
  };

  const handleSaveCardEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !canModerate || !editCardTarget || savingCardEdit) return;
    setSavingCardEdit(true);
    try {
      await saveCardOverride({
        cardId: editCardTarget.id,
        category: editCardTarget.category,
        subCategory: editDraft.subCategory,
        hidden: false,
        title: editDraft.title,
        summary: editDraft.summary,
        backSummary: editDraft.backSummary,
        duration: editDraft.duration,
        metaNote: editDraft.metaNote,
        poster: editDraft.poster,
        actorUid: authUser.uid,
        actorName,
      });
      setEditCardTarget(null);
      onNotify?.('Kart bilgisi tüm sitede global olarak güncellendi.', 'success');
    } catch {
      onNotify?.('Kart düzenlemesi kaydedilemedi. Yetkini kontrol et.', 'info');
    } finally {
      setSavingCardEdit(false);
    }
  };

  const handleConfirmHideCard = async (card: ActivityCard) => {
    if (!authUser || !canModerate || busyModAction) return;
    setBusyModAction(true);
    try {
      await saveCardOverride({
        cardId: card.id,
        category: card.category,
        subCategory: card.subCategory,
        hidden: true,
        title: card.title,
        summary: '',
        backSummary: '',
        duration: '',
        metaNote: '',
        poster: '',
        actorUid: authUser.uid,
        actorName,
      });
      setConfirmHideCard(null);
      setIsFlipped(false);
      onNotify?.(`“${card.title}” tüm kullanıcılardan gizlendi.`, 'success');
    } catch {
      onNotify?.('Kart gizlenemedi. Lütfen tekrar dene.', 'info');
    } finally {
      setBusyModAction(false);
    }
  };

  const handleRestoreOverride = async (cardId: string) => {
    if (!canModerate || busyModAction) return;
    setBusyModAction(true);
    try {
      await deleteCardOverride(cardId);
      onNotify?.('Kart varsayılan haline geri yüklendi.', 'success');
    } catch {
      onNotify?.('Geri yükleme tamamlanamadı.', 'info');
    } finally {
      setBusyModAction(false);
    }
  };

  const handleSaveTagline = async () => {
    if (!onSaveCategoryTagline || savingTagline) return;
    setSavingTagline(true);
    try {
      await onSaveCategoryTagline(category, taglineDraft.trim());
      setEditingTagline(false);
      onNotify?.(`${category} kategori açıklaması tüm sitede güncellendi.`, 'success');
    } catch {
      onNotify?.('Açıklama güncellenemedi.', 'info');
    } finally {
      setSavingTagline(false);
    }
  };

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
            <p className="text-xs sm:text-sm mt-0.5 flex items-center gap-2 flex-wrap" style={{ color: 'var(--text-muted)' }}>
              <span>{effectiveTagline} · Kaynak: {catDef.webSourceName}</span>
              {canModerate && onSaveCategoryTagline && !editingTagline && (
                <button
                  type="button"
                  onClick={() => setEditingTagline(true)}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  <Edit3 className="w-3 h-3" />
                  Açıklamayı Düzenle
                </button>
              )}
            </p>
            {editingTagline && canModerate && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={SITE_CONFIG_LIMITS.TAGLINE_MAX}
                  value={taglineDraft}
                  onChange={(e) => setTaglineDraft(e.target.value)}
                  className="min-h-[36px] flex-1 min-w-[220px] px-3 rounded-lg border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--accent)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  disabled={savingTagline}
                  onClick={() => void handleSaveTagline()}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingTagline ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTaglineDraft(effectiveTagline);
                    setEditingTagline(false);
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Vazgeç
                </button>
              </div>
            )}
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
            {category === 'Spor'
              ? loadingMore
                ? 'Hazırlanıyor...'
                : 'Yeni Antrenman Çek'
              : loadingMore
              ? 'Web’den Çekiliyor...'
              : 'Web’den Yeni Çek'}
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

          {onOpenSubmit && (
            <button
              type="button"
              onClick={() => onOpenSubmit(category)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent)',
              }}
            >
              <PlusCircle className="w-4 h-4" />
              Öneri / Eser Ekle
            </button>
          )}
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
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

          {/* Inline Moderator / Admin Card Management Bar */}
          {canModerate && (
            <div
              className="rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                Yetkili İçerik Kontrolü
                {currentCard && cardOverrides[currentCard.id] && (
                  <span className="ml-2 font-normal text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    (Bu kart düzenlenmiş · {cardOverrides[currentCard.id].updatedByName})
                  </span>
                )}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {currentCard && (
                  <>
                    <button
                      type="button"
                      onClick={() => openCardEditor(currentCard)}
                      className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Edit3 className="w-3 h-3" />
                      Kartı Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmHideCard(currentCard)}
                      className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--danger)',
                        color: 'var(--danger)',
                      }}
                    >
                      <Trash2 className="w-3 h-3" />
                      Gizle / Sil
                    </button>
                    {cardOverrides[currentCard.id] && (
                      <button
                        type="button"
                        disabled={busyModAction}
                        onClick={() => void handleRestoreOverride(currentCard.id)}
                        className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <RotateCcw className="w-3 h-3" />
                        Sıfırla
                      </button>
                    )}
                  </>
                )}

                {categoryOverridesList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHiddenPanel((v) => !v)}
                    className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: showHiddenPanel ? 'var(--accent)' : 'var(--bg-subtle)',
                      borderColor: showHiddenPanel ? 'var(--accent)' : 'var(--border-hairline)',
                      color: showHiddenPanel ? 'var(--accent-contrast)' : 'var(--text-primary)',
                    }}
                  >
                    {showHiddenPanel ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    Kayıtlar ({hiddenCountInCategory} gizli / {categoryOverridesList.length} toplam)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Inline Confirm Hide/Delete Bar (no window.confirm) */}
          {canModerate && confirmHideCard && (
            <div
              className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--danger)',
              }}
            >
              <span>
                <strong>“{confirmHideCard.title}”</strong> kartını tüm siteden gizlemek / silmek istediğine emin misin?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyModAction}
                  onClick={() => void handleConfirmHideCard(confirmHideCard)}
                  className="h-8 px-3 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--danger)' }}
                >
                  {busyModAction ? 'Siliniyor...' : 'Evet, Gizle'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmHideCard(null)}
                  className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Vazgeç
                </button>
              </div>
            </div>
          )}

          {/* Hidden / Edited Records Restore Drawer */}
          {canModerate && showHiddenPanel && categoryOverridesList.length > 0 && (
            <div
              className="rounded-xl border p-3.5 space-y-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between">
                <p className="font-bold">Bu Kategorideki Düzenleme & Gizleme Kayıtları</p>
                <button
                  type="button"
                  onClick={() => setShowHiddenPanel(false)}
                  className="cursor-pointer p-1"
                  aria-label="Listeyi kapat"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto bosluk-scroll pr-1">
                {categoryOverridesList.map((ov) => (
                  <div
                    key={ov.cardId}
                    className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {ov.hidden ? '[Gizli] ' : '[Düzenlendi] '}
                        {ov.title || ov.cardId}
                      </p>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {ov.subCategory || category} · {ov.updatedByName}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyModAction}
                      onClick={() => void handleRestoreOverride(ov.cardId)}
                      className="h-7 px-2.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      <RotateCcw className="w-3 h-3" />
                      Geri Al
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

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

      {/* Global Card Editor Modal (Moderators & Admins) */}
      {canModerate && editCardTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setEditCardTarget(null)}
        >
          <form
            onSubmit={handleSaveCardEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto bosluk-scroll"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  Global Kart Düzenleme · {category}
                </p>
                <h3 className="font-display text-lg font-bold leading-snug">
                  Değişiklik tüm kullanıcılara anında yansır
                </h3>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setEditCardTarget(null)}
                className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Başlık</span>
              <input
                type="text"
                required
                maxLength={CARD_OVERRIDE_LIMITS.TITLE_MAX}
                value={editDraft.title}
                onChange={(e) => setEditDraft((p) => ({ ...p, title: e.target.value }))}
                className="w-full min-h-[40px] px-3 rounded-xl border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold">Alt Kategori</span>
                <select
                  value={editDraft.subCategory}
                  onChange={(e) => setEditDraft((p) => ({ ...p, subCategory: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {catDef.subCategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold">Süre</span>
                <select
                  value={editDraft.duration}
                  onChange={(e) => setEditDraft((p) => ({ ...p, duration: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {DURATION_OPTIONS.filter((d) => d !== 'Fark Etmez').map((dur) => (
                    <option key={dur} value={dur}>
                      {dur}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Kısa Özet (Ön Yüz)</span>
              <textarea
                rows={2}
                maxLength={CARD_OVERRIDE_LIMITS.SUMMARY_MAX}
                value={editDraft.summary}
                onChange={(e) => setEditDraft((p) => ({ ...p, summary: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Detaylı Açıklama (Arka Yüz)</span>
              <textarea
                rows={4}
                maxLength={CARD_OVERRIDE_LIMITS.BACK_SUMMARY_MAX}
                value={editDraft.backSummary}
                onChange={(e) => setEditDraft((p) => ({ ...p, backSummary: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold">Alt Not (Opsiyonel)</span>
                <input
                  type="text"
                  maxLength={CARD_OVERRIDE_LIMITS.META_NOTE_MAX}
                  value={editDraft.metaNote}
                  onChange={(e) => setEditDraft((p) => ({ ...p, metaNote: e.target.value }))}
                  className="w-full min-h-[38px] px-3 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold">Görsel URL (HTTPS, opsiyonel)</span>
                <input
                  type="url"
                  maxLength={CARD_OVERRIDE_LIMITS.POSTER_MAX}
                  placeholder="https://..."
                  value={editDraft.poster}
                  onChange={(e) => setEditDraft((p) => ({ ...p, poster: e.target.value }))}
                  className="w-full min-h-[38px] px-3 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                onClick={() => setEditCardTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingCardEdit}
                className="min-h-[40px] px-5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
              >
                <Check className="w-4 h-4" />
                {savingCardEdit ? 'Kaydediliyor...' : 'Global Kaydet'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
