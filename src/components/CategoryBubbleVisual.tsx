import { useState } from 'react';
import { CATEGORY_BUBBLE_IMAGES } from '../data/staticCatalog';
import type { CategoryName } from '../types/bosluk';
import { CategoryIcon } from './CardArtwork';

interface CategoryBubbleVisualProps {
  category: CategoryName;
  accentTint: string;
}

export function CategoryBubbleVisual({ category, accentTint }: CategoryBubbleVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const imageUrl = CATEGORY_BUBBLE_IMAGES[category];

  return (
    <div
      className="relative w-full aspect-[4/3] overflow-hidden select-none"
      style={{
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      {imageUrl && !imgFailed ? (
        <img
          src={imageUrl}
          alt={`${category} temalı kapak illüstrasyonu`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          style={{ filter: 'var(--cat-img-filter, none)' }}
          className="w-full h-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.045]"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ color: accentTint }}
        >
          <CategoryIcon category={category} className="w-12 h-12" />
        </div>
      )}

      {/* Theme-driven atmosphere overlay & subtle texture/scanlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-all duration-500"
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
