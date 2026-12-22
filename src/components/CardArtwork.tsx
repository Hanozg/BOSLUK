import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChefHat,
  Crown,
  Dumbbell,
  Film,
  Grid3X3,
  Music,
  Scissors,
  Sparkles,
  Star,
  Tv,
} from 'lucide-react';
import {
  fetchOpenLibraryRating,
  getCachedBookRating,
  getSyncedPoster,
  resolvePosterForCard,
} from '../services/apiServices';
import type { ActivityCard, CategoryName } from '../types/bosluk';

const CATEGORY_GRADIENTS: Record<CategoryName, [string, string, string]> = {
  Kitap: ['#2E1F47', '#4C2A85', '#A78BFA'],
  Film: ['#3B1830', '#702459', '#F472B6'],
  Dizi: ['#0F2942', '#1D4E89', '#38BDF8'],
  Yemek: ['#3D1E10', '#9A3412', '#FB923C'],
  Satranç: ['#2B2111', '#78350F', '#FBBF24'],
  Spor: ['#0C2D22', '#065F46', '#34D399'],
  Sudoku: ['#1B1F4A', '#3730A3', '#818CF8'],
  Örgü: ['#3F161E', '#9F1239', '#FB7185'],
  'Anime & Manga': ['#2D1B3D', '#6B2B5C', '#E879A9'],
  Müzik: ['#102A2E', '#0F4C5C', '#2DD4BF'],
};

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
}: {
  category: CategoryName;
  className?: string;
}) {
  switch (category) {
    case 'Kitap':
      return <BookOpen className={className} />;
    case 'Film':
      return <Film className={className} />;
    case 'Dizi':
      return <Tv className={className} />;
    case 'Yemek':
      return <ChefHat className={className} />;
    case 'Satranç':
      return <Crown className={className} />;
    case 'Spor':
      return <Dumbbell className={className} />;
    case 'Sudoku':
      return <Grid3X3 className={className} />;
    case 'Örgü':
      return <Scissors className={className} />;
    case 'Anime & Manga':
      return <Sparkles className={className} />;
    case 'Müzik':
      return <Music className={className} />;
  }
}

interface CardArtworkProps {
  card: ActivityCard;
  compact?: boolean;
  onPosterResolved?: (cardId: string, posterUrl: string) => void;
}

export const CardArtwork: React.FC<CardArtworkProps> = ({
  card,
  compact = false,
  onPosterResolved,
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(
    () => card.poster || getSyncedPoster(card.id)
  );
  const [imgFailed, setImgFailed] = useState(false);
  const [syncingWebPhoto, setSyncingWebPhoto] = useState(false);
  const [triedFallbackSync, setTriedFallbackSync] = useState(false);
  const [liveBookRating, setLiveBookRating] = useState<number | undefined>(() =>
    card.rating ?? getCachedBookRating(card.id)
  );

  // Reset and auto-resolve whenever the displayed card changes
  useEffect(() => {
    let active = true;
    const initial = card.poster || getSyncedPoster(card.id);
    setResolvedUrl(initial);
    setImgFailed(false);
    setTriedFallbackSync(false);

    if (!initial) {
      setSyncingWebPhoto(true);
      void resolvePosterForCard(card).then((url) => {
        if (!active) return;
        setSyncingWebPhoto(false);
        setTriedFallbackSync(true);
        if (url) {
          setResolvedUrl(url);
          onPosterResolved?.(card.id, url);
        }
      });
    } else {
      setSyncingWebPhoto(false);
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, card.poster, card.title, card.category]);

  // Lazily enrich live OpenLibrary book cards with real reader rating when absent
  useEffect(() => {
    let active = true;
    const preset = card.rating ?? getCachedBookRating(card.id);
    setLiveBookRating(preset);

    if (preset === undefined && card.source === 'openlibrary') {
      void fetchOpenLibraryRating(card.id).then((avg) => {
        if (!active || avg === null) return;
        setLiveBookRating(avg);
      });
    }

    return () => {
      active = false;
    };
  }, [card.id, card.rating, card.source]);

  const handleImageBroken = () => {
    if (!triedFallbackSync) {
      setTriedFallbackSync(true);
      setSyncingWebPhoto(true);
      void resolvePosterForCard(card, true).then((url) => {
        setSyncingWebPhoto(false);
        if (url && url !== resolvedUrl) {
          setResolvedUrl(url);
          setImgFailed(false);
          onPosterResolved?.(card.id, url);
        } else {
          setImgFailed(true);
        }
      });
    } else {
      setImgFailed(true);
    }
  };

  const [fromColor, toColor, accentColor] = CATEGORY_GRADIENTS[card.category];
  const showImage = Boolean(resolvedUrl) && !imgFailed;
  const isPortraitPoster =
    card.posterFit === 'poster' ||
    card.category === 'Kitap' ||
    card.category === 'Film' ||
    card.category === 'Dizi' ||
    card.category === 'Anime & Manga' ||
    card.category === 'Müzik';

  const effectiveRating = card.rating ?? liveBookRating;
  const effectiveScale = card.rating !== undefined ? card.ratingScale || 10 : liveBookRating !== undefined ? 5 : undefined;
  const effectiveSource = card.ratingSource || (liveBookRating !== undefined ? 'Okur' : undefined);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl select-none ${
        compact ? 'h-36' : 'h-52 sm:h-56'
      }`}
      style={{
        background: `linear-gradient(135deg, ${fromColor} 0%, ${toColor} 100%)`,
      }}
    >
      {/* Top-right Rating / Chart Rank Badge */}
      {effectiveRating !== undefined && effectiveScale ? (
        <div
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white backdrop-blur-md shadow-sm ring-1 ring-white/15"
          style={{ backgroundColor: 'rgba(12, 12, 16, 0.72)' }}
          title={`${effectiveSource || 'Puan'}: ${effectiveRating.toFixed(1)} / ${effectiveScale}`}
        >
          <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
          <span className="font-mono-num">{effectiveRating.toFixed(1)}</span>
          {effectiveSource && (
            <span className="text-white/75 font-medium">{effectiveSource}</span>
          )}
        </div>
      ) : card.chartRank !== undefined ? (
        <div
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white backdrop-blur-md shadow-sm ring-1 ring-white/15"
          style={{ backgroundColor: 'rgba(12, 12, 16, 0.72)' }}
          title={`Apple Film Listesi #${card.chartRank}`}
        >
          <span className="font-mono-num text-amber-300">Top #{card.chartRank}</span>
        </div>
      ) : null}
      {showImage ? (
        isPortraitPoster ? (
          /* Editorial Book / Movie / TV Cover Showcase: soft atmospheric backdrop + uncropped crisp cover */
          <>
            <img
              src={resolvedUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/20" />
            <div className="relative w-full h-full flex items-center justify-center p-3 pb-8">
              <img
                src={resolvedUrl}
                alt={card.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={handleImageBroken}
                onLoad={(e) => {
                  // Catch OpenLibrary 1x1 blank placeholder images automatically
                  if (e.currentTarget.naturalWidth < 25 || e.currentTarget.naturalHeight < 25) {
                    handleImageBroken();
                  }
                }}
                className="h-full max-w-[68%] object-contain rounded-lg shadow-xl ring-1 ring-white/15"
              />
            </div>
            <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-xs text-white/90">
              <span className="truncate font-medium">
                {card.webSourceLabel || card.subCategory}
              </span>
              <span className="font-mono-num shrink-0 ml-2">{card.duration}</span>
            </div>
          </>
        ) : (
          /* Landscape Photography Showcase (Yemek, Satranç, Spor, Sudoku, Örgü) */
          <>
            <img
              src={resolvedUrl}
              alt={card.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={handleImageBroken}
              onLoad={(e) => {
                if (e.currentTarget.naturalWidth < 25 || e.currentTarget.naturalHeight < 25) {
                  handleImageBroken();
                }
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-xs text-white/90">
              <span className="truncate font-medium">
                {card.webSourceLabel || card.subCategory}
              </span>
              <span className="font-mono-num shrink-0 ml-2">{card.duration}</span>
            </div>
          </>
        )
      ) : (
        <div className="relative w-full h-full flex flex-col justify-between p-4 sm:p-5 text-white">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 200"
            className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
          >
            <g stroke={accentColor} fill="none" strokeWidth="1.5">
              <circle cx="330" cy="50" r="88" opacity="0.5" />
              <circle cx="330" cy="50" r="132" opacity="0.25" />
              <line x1="24" y1="154" x2="180" y2="154" opacity="0.45" />
            </g>
          </svg>

          <div className="relative flex items-center justify-between pr-20">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF' }}
            >
              <CategoryIcon category={card.category} className="w-5 h-5" />
            </div>
            {effectiveRating === undefined && card.chartRank === undefined && (
              <span className="font-mono-num text-xs text-white/85">
                {syncingWebPhoto ? 'Görsel eşitleniyor...' : card.duration}
              </span>
            )}
          </div>

          <div className="relative flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-white/75 mb-1">
                {card.category} · {card.subCategory}
              </p>
              <p className="font-display font-bold text-base sm:text-lg leading-snug line-clamp-2 text-white">
                {card.title}
              </p>
            </div>
            {(effectiveRating !== undefined || card.chartRank !== undefined) && (
              <span className="font-mono-num text-xs text-white/85 shrink-0">
                {syncingWebPhoto ? 'Görsel...' : card.duration}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
