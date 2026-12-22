import React, { useEffect, useState } from 'react';
import { Award, ChevronRight, Sparkles, X } from 'lucide-react';
import type { BadgeDefinition } from '../types/bosluk';
import { BadgeArtwork, TIER_METAL_STYLES } from './BadgeArtwork';

interface BadgeUnlockModalProps {
  badges: BadgeDefinition[];
  onClose: () => void;
  onViewAllBadges: () => void;
}

export const BadgeUnlockModal: React.FC<BadgeUnlockModalProps> = ({
  badges,
  onClose,
  onViewAllBadges,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [badges]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (badges.length === 0) return null;

  const badge = badges[Math.min(activeIndex, badges.length - 1)];
  const metal = TIER_METAL_STYLES[badge.tier];
  const hasMore = activeIndex < badges.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-unlock-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border-2 p-6 sm:p-7 text-center overflow-hidden badge-pop-in"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: metal.accentHex,
          boxShadow: `0 28px 70px -16px ${metal.glowColor}, 0 12px 36px rgba(0,0,0,0.45)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle radiant achievement aura behind badge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-3xl opacity-30"
          style={{ background: metal.accentHex }}
        />

        {/* Close button */}
        <button
          type="button"
          aria-label="Kapat"
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[36px] min-w-[36px] rounded-xl border inline-flex items-center justify-center cursor-pointer z-10"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10 space-y-4">
          {/* Header eyebrow */}
          <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase" style={{ color: metal.accentHex }}>
            <Sparkles className="w-4 h-4" />
            <span>Başarım Açıldı!</span>
            <Sparkles className="w-4 h-4" />
          </div>

          {/* Large Glowing Steam-Style Badge Emblem */}
          <div className="flex justify-center pt-1 pb-1">
            <div className="group relative badge-shine-ring rounded-2xl p-1">
              <BadgeArtwork
                badgeId={badge.id}
                name={badge.name}
                tier={badge.tier}
                unlocked={true}
                size="lg"
              />
            </div>
          </div>

          {/* Rarity + Badge Name + Description */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              {metal.rarityLabel}
              {badges.length > 1 ? ` · ${activeIndex + 1} / ${badges.length}` : ''}
            </p>
            <h2
              id="badge-unlock-title"
              className="font-display text-2xl sm:text-3xl font-bold leading-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {badge.name}
            </h2>
            <p className="text-sm leading-relaxed max-w-xs mx-auto" style={{ color: 'var(--text-secondary)' }}>
              {badge.description}
            </p>
          </div>

          {/* Achieved condition recap */}
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <strong style={{ color: 'var(--success)' }}>Tamamlandı:</strong> {badge.conditionText}
          </div>

          {/* Multi-badge pagination dots */}
          {badges.length > 1 && (
            <div className="flex items-center justify-center gap-1.5">
              {badges.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`${b.name} rozetini göster`}
                  onClick={() => setActiveIndex(i)}
                  className="h-2 rounded-full transition-all cursor-pointer"
                  style={{
                    width: i === activeIndex ? '20px' : '8px',
                    backgroundColor: i === activeIndex ? metal.accentHex : 'var(--border-strong)',
                  }}
                />
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewAllBadges();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Award className="w-4 h-4" />
              Rozetlerime Git
            </button>

            {hasMore ? (
              <button
                type="button"
                onClick={() => setActiveIndex((i) => i + 1)}
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                Sonraki Rozet
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-6 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                Harika!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
