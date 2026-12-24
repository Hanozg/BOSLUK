import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Flame,
  LogIn,
  LogOut,
  MapPin,
  Save,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CATEGORIES } from '../data/staticCatalog';
import {
  BADGE_DEFINITIONS,
  BLUEPRINT_LIMITS,
  getBadgeProgress,
  type ActivityCard,
  type GroveTreeData,
  type RadioSettingsData,
  type RadioTrackRecord,
  type SavedCardRecord,
  type ThemeName,
  type UserProfileData,
} from '../types/bosluk';
import type { DailyReminderPrefs } from '../services/dailyNotifications';
import { BadgeArtwork } from './BadgeArtwork';
import { CollectionView } from './CollectionView';
import { SettingsView } from './SettingsView';

interface ProfileViewProps {
  authUser: User | null;
  profile: UserProfileData;
  activeTheme: ThemeName;
  savedCards: Record<string, SavedCardRecord>;
  groveTree?: GroveTreeData | null;
  weeklyBonusCount?: number;
  reminderPrefs: DailyReminderPrefs;
  onUpdateReminderPrefs: (next: DailyReminderPrefs) => void;
  addedTodayCount?: number;
  onOpenTab?: (tab: 'wordle' | 'explore') => void;
  initialSubTab?: 'overview' | 'collection' | 'settings';
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (username: string, location: string) => Promise<void>;
  onSelectTheme: (theme: ThemeName) => Promise<void>;
  onResetToDefaultTheme: () => Promise<void>;
  defaultTheme: ThemeName;
  hasCustomTheme: boolean;
  isAdmin: boolean;
  onSaveDefaultTheme: (theme: ThemeName) => Promise<void>;
  onToggleFavorite: (card: ActivityCard) => Promise<void>;
  onCompleteCard: (card: ActivityCard) => Promise<void>;
  onExploreStart: () => void;
  onOpenBadges: () => void;
  busyAction?: boolean;
  authBusy?: boolean;
  radioSettings: RadioSettingsData;
  radioTracks: RadioTrackRecord[];
  onToggleRadioEnabled: (enabled: boolean) => Promise<void>;
  onSelectActiveRadioTrack: (trackId: string) => Promise<void>;
  onAddRadioTrack: (payload: {
    title: string;
    audioUrl: string;
    storagePath: string;
  }) => Promise<void>;
  onReorderRadioTracks: (orderedTracks: RadioTrackRecord[]) => Promise<void>;
  onDeleteRadioTrack: (trackId: string, storagePath?: string) => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  authUser,
  profile,
  activeTheme,
  savedCards,
  groveTree = null,
  weeklyBonusCount = 0,
  reminderPrefs,
  onUpdateReminderPrefs,
  addedTodayCount = 0,
  onOpenTab,
  initialSubTab = 'overview',
  onSignIn,
  onSignOut,
  onSaveProfile,
  onSelectTheme,
  onResetToDefaultTheme,
  defaultTheme,
  hasCustomTheme,
  isAdmin,
  onSaveDefaultTheme,
  onToggleFavorite,
  onCompleteCard,
  onExploreStart,
  onOpenBadges,
  busyAction = false,
  authBusy = false,
  radioSettings,
  radioTracks,
  onToggleRadioEnabled,
  onSelectActiveRadioTrack,
  onAddRadioTrack,
  onReorderRadioTracks,
  onDeleteRadioTrack,
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'collection' | 'settings'>(initialSubTab);
  const [username, setUsername] = useState(profile.username);
  const [location, setLocation] = useState(profile.location);
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setUsername(profile.username);
    setLocation(profile.location);
  }, [profile.username, profile.location]);

  const xpPercent = Math.min(100, Math.round((profile.xp / Math.max(1, profile.maxXp)) * 100));
  const unlockedCount = BADGE_DEFINITIONS.filter(
    (b) => getBadgeProgress(b, profile, savedCards, groveTree, weeklyBonusCount).unlocked
  ).length;
  const savedTotalCount = Object.keys(savedCards).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) return;
    setSaving(true);
    setSavedFeedback('');
    try {
      await onSaveProfile(trimmed, location.trim());
      setSavedFeedback('Profil bilgileri güncellendi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">Profil & Koleksiyon</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Hesap bilgilerin, kaydettiğin kartlar ve tema tercihlerin.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setSubTab('overview')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: subTab === 'overview' ? 'var(--accent)' : 'transparent',
                color: subTab === 'overview' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              Profilim
            </button>
            <button
              type="button"
              onClick={() => setSubTab('collection')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: subTab === 'collection' ? 'var(--accent)' : 'transparent',
                color: subTab === 'collection' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              Koleksiyon ({savedTotalCount})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('settings')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: subTab === 'settings' ? 'var(--accent)' : 'transparent',
                color: subTab === 'settings' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              Tema & Ayarlar
            </button>
          </div>
        </div>

        {authUser ? (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void onSignOut()}
            className="min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </button>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void onSignIn()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <LogIn className="w-4 h-4" />
            Google ile Giriş Yap
          </button>
        )}
      </div>

      {subTab === 'settings' ? (
        <SettingsView
          activeTheme={activeTheme}
          defaultTheme={defaultTheme}
          hasCustomTheme={hasCustomTheme}
          isAdmin={isAdmin}
          onSelectTheme={onSelectTheme}
          onResetToDefaultTheme={onResetToDefaultTheme}
          onSaveDefaultTheme={onSaveDefaultTheme}
          reminderPrefs={reminderPrefs}
          onUpdateReminderPrefs={onUpdateReminderPrefs}
          addedTodayCount={addedTodayCount}
          onOpenTab={onOpenTab}
          radioSettings={radioSettings}
          radioTracks={radioTracks}
          onToggleRadioEnabled={onToggleRadioEnabled}
          onSelectActiveRadioTrack={onSelectActiveRadioTrack}
          onAddRadioTrack={onAddRadioTrack}
          onReorderRadioTracks={onReorderRadioTracks}
          onDeleteRadioTrack={onDeleteRadioTrack}
        />
      ) : subTab === 'collection' ? (
        <CollectionView
          savedCards={savedCards}
          onToggleFavorite={onToggleFavorite}
          onCompleteCard={onCompleteCard}
          onExploreStart={onExploreStart}
          busyAction={busyAction}
        />
      ) : (
        <>
          {/* Top Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Mevcut Seviye
              </p>
              <p className="font-mono-num text-2xl font-bold mt-1.5">Seviye {profile.level}</p>
              <div className="mt-3">
                <div
                  className="h-2 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${xpPercent}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
                <p className="font-mono-num text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                  {profile.xp} / {profile.maxXp} XP
                </p>
              </div>
            </div>

            <div
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Tamamlanan Kart
              </p>
              <p className="font-mono-num text-2xl font-bold mt-1.5">{profile.completedCount}</p>
              <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                Her kart +25 XP kazandırır
              </p>
            </div>

            <div
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Aktif Seri
              </p>
              <p className="font-mono-num text-2xl font-bold mt-1.5 inline-flex items-center gap-2">
                <Flame className="w-5 h-5" style={{ color: 'var(--warning)' }} />
                {profile.streakDays} gün
              </p>
              <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                Son aktivite: {profile.lastActiveDate}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenBadges}
              className="text-left rounded-2xl border p-5 cursor-pointer transition-transform hover:-translate-y-0.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Kazanılan Rozet
                </p>
                <ArrowRight className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              </div>
              <p className="font-mono-num text-2xl font-bold mt-1.5 inline-flex items-center gap-2">
                <Award className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                {unlockedCount} / {BADGE_DEFINITIONS.length}
              </p>
              <p className="text-xs mt-2" style={{ color: 'var(--accent)' }}>
                Tüm rozet ve koşulları incele
              </p>
            </button>
          </div>

          {/* 2-Column Split: Editable Profile + Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div
                className="flex items-center gap-3 pb-3 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <UserIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-bold text-base truncate">@{profile.username}</p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {profile.email || 'Misafir kullanıcı (giriş yaparak senkronize et)'}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Kullanıcı Adı
                </label>
                <input
                  id="profile-username"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.USERNAME_MAX}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="profile-location"
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Şehir / Konum
                </label>
                <div className="relative">
                  <MapPin
                    className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    id="profile-location"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Örn: İstanbul, Türkiye"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Kaydediliyor...' : 'Bilgileri Kaydet'}
                </button>

                {savedFeedback && (
                  <span className="text-xs font-medium" style={{ color: 'var(--success)' }}>
                    {savedFeedback}
                  </span>
                )}
              </div>
            </form>

            {/* Category Progress Overview */}
            <div
              className="lg:col-span-7 rounded-2xl border p-6"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h2 className="font-display text-lg font-bold mb-4">Kategori İlerlemesi</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {CATEGORIES.map((cat) => {
                  const count = profile.categoryCounts[cat.name] || 0;
                  const barPct = Math.min(100, Math.round((count / 5) * 100));
                  return (
                    <div key={cat.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{cat.name}</span>
                        <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {count} kart
                        </span>
                      </div>
                      <div
                        className="h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${barPct}%`,
                            backgroundColor: cat.accentTint,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Steam-Style Achievement Showcase Strip */}
          <div
            className="rounded-2xl border p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Başarım Vitrini</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {unlockedCount} / {BADGE_DEFINITIONS.length} başarım açıldı · Kazanılan rozetler
                  renkli ve parıltılı görünür
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenBadges}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--accent)',
                }}
              >
                Tüm Başarımları Gör
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
              {BADGE_DEFINITIONS.slice(0, 8).map((badge) => {
                const progress = getBadgeProgress(badge, profile, savedCards, groveTree, weeklyBonusCount);
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={onOpenBadges}
                    title={`${badge.name} — ${badge.conditionText}`}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer text-center"
                  >
                    <BadgeArtwork
                      badgeId={badge.id}
                      name={badge.name}
                      tier={badge.tier}
                      unlocked={progress.unlocked}
                      size="sm"
                    />
                    <span
                      className="text-[11px] font-medium leading-tight line-clamp-1 w-full"
                      style={{
                        color: progress.unlocked ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {badge.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
