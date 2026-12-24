import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Info,
  Lock,
  Target,
  X,
} from 'lucide-react';
import {
  BADGE_DEFINITIONS,
  getBadgeProgress,
  type BadgeDefinition,
  type BadgeTier,
  type CategoryName,
  type GroveTreeData,
  type SavedCardRecord,
  type UserProfileData,
} from '../types/bosluk';
import { BadgeArtwork, TIER_METAL_STYLES } from './BadgeArtwork';

interface BadgesViewProps {
  profile: UserProfileData;
  savedCards: Record<string, SavedCardRecord>;
  groveTree?: GroveTreeData | null;
  weeklyBonusCount?: number;
  onJumpToCategory: (category: CategoryName) => void;
}

type StatusFilter = 'all' | 'unlocked' | 'locked';
const TIER_FILTERS: ('Tümü' | BadgeTier)[] = [
  'Tümü',
  'Başlangıç',
  'Kategori',
  'Keşif',
  'Ustalık',
];

export const BadgesView: React.FC<BadgesViewProps> = ({
  profile,
  savedCards,
  groveTree = null,
  weeklyBonusCount = 0,
  onJumpToCategory,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tierFilter, setTierFilter] = useState<'Tümü' | BadgeTier>('Tümü');

  // Hover dwell (~300ms pause) tooltip state
  const [hoveredBadgeId, setHoveredBadgeId] = useState<string | null>(null);
  const dwellTimerRef = useRef<number | null>(null);

  // Clicked / pinned detail modal state
  const [selectedBadge, setSelectedBadge] = useState<BadgeDefinition | null>(null);

  useEffect(() => {
    return () => {
      if (dwellTimerRef.current) window.clearTimeout(dwellTimerRef.current);
    };
  }, []);

  const handleMouseEnter = (badgeId: string) => {
    if (dwellTimerRef.current) window.clearTimeout(dwellTimerRef.current);
    dwellTimerRef.current = window.setTimeout(() => {
      setHoveredBadgeId(badgeId);
    }, 300);
  };

  const handleMouseLeave = () => {
    if (dwellTimerRef.current) {
      window.clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    setHoveredBadgeId(null);
  };

  const enriched = useMemo(
    () =>
      BADGE_DEFINITIONS.map((badge) => ({
        badge,
        progress: getBadgeProgress(badge, profile, savedCards, groveTree, weeklyBonusCount),
      })),
    [profile, savedCards, groveTree, weeklyBonusCount]
  );

  const unlockedTotal = enriched.filter((item) => item.progress.unlocked).length;
  const completionPct = Math.round((unlockedTotal / BADGE_DEFINITIONS.length) * 100);

  const filtered = useMemo(() => {
    return enriched.filter(({ badge, progress }) => {
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'unlocked' && progress.unlocked) ||
        (statusFilter === 'locked' && !progress.unlocked);
      const tierOk = tierFilter === 'Tümü' || badge.tier === tierFilter;
      return statusOk && tierOk;
    });
  }, [enriched, statusFilter, tierFilter]);

  const selectedProgress = selectedBadge
    ? getBadgeProgress(selectedBadge, profile, savedCards, groveTree, weeklyBonusCount)
    : null;

  return (
    <div className="space-y-8">
      {/* Header & Steam-Style Achievement Completion Vault Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Başarım Rozetleri</h1>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Kilitli başarımlar açıldığında tam rengine ve metalik parıltısına kavuşur. Kazanma
            koşulunu görmek için herhangi bir rozetin üzerinde kısa bir an bekle veya tıkla.
          </p>
        </div>

        <div
          className="rounded-2xl border px-5 py-3.5 min-w-[248px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span style={{ color: 'var(--text-muted)' }}>Başarım Vitrini</span>
            <span className="font-mono-num font-semibold" style={{ color: 'var(--accent)' }}>
              {unlockedTotal} / {BADGE_DEFINITIONS.length} ({completionPct}%)
            </span>
          </div>
          <div
            className="h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${completionPct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {(
            [
              { id: 'all', label: `Tümü (${BADGE_DEFINITIONS.length})` },
              { id: 'unlocked', label: `Kazanılan (${unlockedTotal})` },
              { id: 'locked', label: `Kilitli (${BADGE_DEFINITIONS.length - unlockedTotal})` },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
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

        <div className="flex flex-wrap items-center gap-2">
          {TIER_FILTERS.map((tier) => {
            const active = tierFilter === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {tier}
              </button>
            );
          })}
        </div>
      </div>

      {/* Steam-Style Achievement Cards Grid */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border p-10 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h2 className="font-display text-lg font-bold">Bu filtrede rozet yok</h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Tüm başarımları görmek için filtreleri sıfırlayabilirsin.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setTierFilter('Tümü');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            Tüm Rozetleri Göster
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(({ badge, progress }) => {
            const { current, target, unlocked } = progress;
            const pct = Math.min(100, Math.round((current / target) * 100));
            const remaining = Math.max(0, target - current);
            const isTooltipVisible = hoveredBadgeId === badge.id;
            const metal = TIER_METAL_STYLES[badge.tier];

            return (
              <div
                key={badge.id}
                className="relative"
                onMouseEnter={() => handleMouseEnter(badge.id)}
                onMouseLeave={handleMouseLeave}
              >
                <button
                  type="button"
                  onClick={() => {
                    setHoveredBadgeId(null);
                    setSelectedBadge(badge);
                  }}
                  onFocus={() => handleMouseEnter(badge.id)}
                  onBlur={handleMouseLeave}
                  aria-describedby={`badge-tip-${badge.id}`}
                  className="group w-full h-full text-left rounded-2xl border p-4 sm:p-5 flex items-start gap-4 cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: unlocked ? metal.accentHex : 'var(--border-hairline)',
                    boxShadow: unlocked
                      ? `0 12px 30px -18px ${metal.glowColor}`
                      : 'none',
                    outlineColor: 'var(--accent)',
                  }}
                >
                  {/* Steam Collectible Square Framed Emblem */}
                  <BadgeArtwork
                    badgeId={badge.id}
                    name={badge.name}
                    tier={badge.tier}
                    unlocked={unlocked}
                    size="md"
                  />

                  {/* Achievement Metadata & Progress */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span
                          className="text-[11px] font-medium truncate"
                          style={{ color: unlocked ? metal.accentHex : 'var(--text-muted)' }}
                        >
                          {metal.rarityLabel} · {badge.tier}
                        </span>
                        {unlocked ? (
                          <span
                            className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                            style={{ color: 'var(--success)' }}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Açıldı
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-xs shrink-0"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Lock className="w-3 h-3" />
                            Kilitli
                          </span>
                        )}
                      </div>

                      <h3 className="font-display font-bold text-base sm:text-lg leading-snug">
                        {badge.name}
                      </h3>
                      <p
                        className="text-xs leading-relaxed mt-1 line-clamp-2"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {badge.description}
                      </p>
                    </div>

                    <div className="mt-3.5 pt-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                          <Info className="w-3.5 h-3.5" />
                          Koşulu incele
                        </span>
                        <span className="font-mono-num font-medium" style={{ color: 'var(--text-muted)' }}>
                          {Math.min(current, target)} / {target} ({pct}%)
                        </span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: unlocked ? 'var(--success)' : metal.accentHex,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </button>

                {/* Hover Dwell Floating Popover Tooltip */}
                {isTooltipVisible && (
                  <div
                    id={`badge-tip-${badge.id}`}
                    role="tooltip"
                    className="pointer-events-none absolute left-0 right-0 bottom-full mb-2.5 z-30 rounded-xl border p-4 shadow-2xl"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: unlocked ? metal.accentHex : 'var(--accent)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="font-display font-bold text-sm"
                        style={{ color: unlocked ? metal.accentHex : 'var(--accent)' }}
                      >
                        Kazanma Koşulu · {metal.rarityLabel}
                      </span>
                      <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                        {Math.min(current, target)} / {target}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed mb-2" style={{ color: 'var(--text-primary)' }}>
                      {badge.conditionText}
                    </p>
                    <p className="text-[11px]" style={{ color: unlocked ? 'var(--success)' : 'var(--text-muted)' }}>
                      {unlocked
                        ? 'Bu başarımı başarıyla kazandın ve vitrinine eklendi!'
                        : `Kilidi açmak için ${remaining} adım daha gerekiyor · Detay için tıkla`}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Click / Tap Collector Trophy Detail Modal */}
      {selectedBadge && selectedProgress && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setSelectedBadge(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: selectedProgress.unlocked
                ? TIER_METAL_STYLES[selectedBadge.tier].accentHex
                : 'var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <BadgeArtwork
                  badgeId={selectedBadge.id}
                  name={selectedBadge.name}
                  tier={selectedBadge.tier}
                  unlocked={selectedProgress.unlocked}
                  size="lg"
                />
                <div className="space-y-1">
                  <p
                    className="text-xs font-semibold"
                    style={{
                      color: selectedProgress.unlocked
                        ? TIER_METAL_STYLES[selectedBadge.tier].accentHex
                        : 'var(--text-muted)',
                    }}
                  >
                    {TIER_METAL_STYLES[selectedBadge.tier].rarityLabel} ·{' '}
                    {selectedProgress.unlocked ? 'Kazanıldı' : 'Kilitli'}
                  </p>
                  <h2 className="font-display text-2xl font-bold">{selectedBadge.name}</h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {selectedBadge.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setSelectedBadge(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="rounded-xl border p-4 space-y-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                <Target className="w-4 h-4" />
                Kazanma Koşulu
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {selectedBadge.conditionText}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Mevcut İlerlemen</span>
                <span className="font-mono-num font-semibold">
                  {Math.min(selectedProgress.current, selectedProgress.target)} /{' '}
                  {selectedProgress.target}
                </span>
              </div>
              <div
                className="h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((selectedProgress.current / selectedProgress.target) * 100)
                    )}%`,
                    backgroundColor: selectedProgress.unlocked
                      ? 'var(--success)'
                      : TIER_METAL_STYLES[selectedBadge.tier].accentHex,
                  }}
                />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {selectedBadge.tip}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {selectedBadge.targetCategory && !selectedProgress.unlocked && (
                <button
                  type="button"
                  onClick={() => {
                    const targetCat = selectedBadge.targetCategory!;
                    setSelectedBadge(null);
                    onJumpToCategory(targetCat);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {selectedBadge.targetCategory} Destesine Git
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
