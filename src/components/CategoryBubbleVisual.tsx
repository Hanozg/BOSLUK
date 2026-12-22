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
          alt={`${category} cozy lo-fi illüstrasyon kapağı`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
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

      {/* Subtle warm matte vignette for cohesive Steam cozy lo-fi framing */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10"
      />
    </div>
  );
}
