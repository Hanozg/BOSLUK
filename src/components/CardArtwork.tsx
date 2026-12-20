import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChefHat,
  Crown,
  Dumbbell,
  Film,
  Grid3X3,
  Scissors,
  Tv,
} from 'lucide-react';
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
  }
}

interface CardArtworkProps {
  card: ActivityCard;
  compact?: boolean;
}

export const CardArtwork: React.FC<CardArtworkProps> = ({ card, compact = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [card.poster, card.id]);

  const [fromColor, toColor, accentColor] = CATEGORY_GRADIENTS[card.category];
  const showImage = Boolean(card.poster) && !imgFailed;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl select-none ${
        compact ? 'h-32' : 'h-48 sm:h-52'
      }`}
      style={{
        background: `linear-gradient(135deg, ${fromColor} 0%, ${toColor} 100%)`,
      }}
    >
      {showImage ? (
        <>
          <img
            src={card.poster}
            alt={card.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white/90">
            <span className="truncate font-medium">{card.subCategory}</span>
            <span className="font-mono-num shrink-0 ml-2">{card.duration}</span>
          </div>
        </>
      ) : (
        <div className="relative w-full h-full flex flex-col justify-between p-4 sm:p-5 text-white">
          {/* Bespoke geometric motif unique to each category */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 200"
            className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
          >
            {card.category === 'Satranç' && (
              <g fill={accentColor}>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((col) =>
                  [0, 1, 2, 3].map((row) =>
                    (col + row) % 2 === 0 ? (
                      <rect
                        key={`${col}-${row}`}
                        x={col * 50}
                        y={row * 50}
                        width="50"
                        height="50"
                        opacity="0.35"
                      />
                    ) : null
                  )
                )}
              </g>
            )}
            {card.category === 'Sudoku' && (
              <g stroke={accentColor} fill="none">
                <rect x="210" y="20" width="150" height="150" strokeWidth="2.5" opacity="0.8" />
                <line x1="260" y1="20" x2="260" y2="170" strokeWidth="1.5" />
                <line x1="310" y1="20" x2="310" y2="170" strokeWidth="1.5" />
                <line x1="210" y1="70" x2="360" y2="70" strokeWidth="1.5" />
                <line x1="210" y1="120" x2="360" y2="120" strokeWidth="1.5" />
              </g>
            )}
            {(card.category === 'Film' || card.category === 'Dizi') && (
              <g stroke={accentColor} fill="none" strokeWidth="1.5">
                <circle cx="320" cy="100" r="85" opacity="0.55" />
                <circle cx="320" cy="100" r="52" opacity="0.4" />
                <circle cx="320" cy="100" r="18" opacity="0.8" />
                <line x1="0" y1="168" x2="400" y2="168" strokeDasharray="10 10" opacity="0.5" />
              </g>
            )}
            {(card.category === 'Spor' || card.category === 'Örgü') && (
              <g stroke={accentColor} fill="none" strokeWidth="2">
                <path d="M0 140 Q 75 60 150 140 T 300 140 T 450 140" opacity="0.7" />
                <path d="M0 105 Q 75 25 150 105 T 300 105 T 450 105" opacity="0.45" />
                <path d="M0 175 Q 75 95 150 175 T 300 175 T 450 175" opacity="0.3" />
              </g>
            )}
            {(card.category === 'Kitap' || card.category === 'Yemek') && (
              <g stroke={accentColor} fill="none" strokeWidth="1.5">
                <circle cx="340" cy="40" r="90" opacity="0.45" />
                <circle cx="340" cy="40" r="135" opacity="0.25" />
                <line x1="28" y1="150" x2="180" y2="150" opacity="0.45" />
                <line x1="28" y1="166" x2="135" y2="166" opacity="0.3" />
              </g>
            )}
          </svg>

          <div className="relative flex items-center justify-between">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF' }}
            >
              <CategoryIcon category={card.category} className="w-5 h-5" />
            </div>
            <span className="font-mono-num text-xs text-white/85">{card.duration}</span>
          </div>

          <div className="relative">
            <p className="text-xs text-white/75 mb-1">
              {card.category} · {card.subCategory}
            </p>
            <p className="font-display font-bold text-base sm:text-lg leading-snug line-clamp-2 text-white">
              {card.title}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
