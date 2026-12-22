import { useEffect, useState } from 'react';
import { CATEGORY_BUBBLE_IMAGES, THEME_CATEGORY_IMAGES } from '../data/staticCatalog';
import type { CategoryName, ThemeName } from '../types/bosluk';
import { CategoryIcon } from './CardArtwork';

interface CategoryBubbleVisualProps {
  category: CategoryName;
  accentTint: string;
  theme?: ThemeName;
}

export function CategoryBubbleVisual({
  category,
  accentTint,
  theme = 'Orijinal Krem',
}: CategoryBubbleVisualProps) {
  const imageUrl = THEME_CATEGORY_IMAGES[theme]?.[category] || CATEGORY_BUBBLE_IMAGES[category];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  return (
    <div
      className="relative w-full aspect-[4/3] overflow-hidden select-none"
      style={{
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      {imageUrl && !imgFailed ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt={`${category} - ${theme} temalı kapak illüstrasyonu`}
          referrerPolicy="no-referrer"
          loading="eager"
          onError={() => setImgFailed(true)}
          style={{ filter: 'var(--cat-img-filter, none)' }}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ color: accentTint }}
        >
          <CategoryIcon category={category} className="w-12 h-12" />
        </div>
      )}

      {/* Subtle theme-matched edge vignette & inner border ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-all duration-300"
        style={{ background: 'var(--cat-overlay)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: 'var(--cat-scanlines)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: 'inset 0 0 0 1px var(--cat-ring)' }}
      />
    </div>
  );
}
