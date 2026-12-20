import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  Flame,
  Lock,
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
  type UserProfileData,
} from '../types/bosluk';

interface ProfileViewProps {
  authUser: User | null;
  profile: UserProfileData;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (username: string, location: string) => Promise<void>;
  authBusy?: boolean;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  authUser,
  profile,
  onSignIn,
  onSignOut,
  onSaveProfile,
  authBusy = false,
}) => {
  const [username, setUsername] = useState(profile.username);
  const [location, setLocation] = useState(profile.location);
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState('');

  useEffect(() => {
    setUsername(profile.username);
    setLocation(profile.location);
  }, [profile.username, profile.location]);

  const xpPercent = Math.min(100, Math.round((profile.xp / Math.max(1, profile.maxXp)) * 100));
  const unlockedCount = BADGE_DEFINITIONS.filter(
    (b) => getBadgeProgress(b, profile).unlocked
  ).length;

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
      {/* Header & Account Sync Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Profil & Rozetler</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Seviye ilerlemen, seri günlerin ve kategorilere göre dinamik rozetlerin.
          </p>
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
            Google ile Giriş Yap ve Buluta Kaydet
          </button>
        )}
      </div>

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

        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Kazanılan Rozet
          </p>
          <p className="font-mono-num text-2xl font-bold mt-1.5">
            {unlockedCount} / {BADGE_DEFINITIONS.length}
          </p>
          <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
            {authUser ? 'Bulut senkronizasyonu aktif' : 'Yerel misafir oturumu'}
          </p>
        </div>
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
          <div className="flex items-center gap-3 pb-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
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

      {/* Dynamic Badges Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Dinamik Rozetler</h2>
          <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
            {unlockedCount} / {BADGE_DEFINITIONS.length} açık
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BADGE_DEFINITIONS.map((badge) => {
            const { current, target, unlocked } = getBadgeProgress(badge, profile);
            const pct = Math.min(100, Math.round((current / target) * 100));
            return (
              <div
                key={badge.id}
                className="rounded-2xl border p-5 flex flex-col justify-between"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: unlocked ? 'var(--accent)' : 'var(--border-hairline)',
                  opacity: unlocked ? 1 : 0.85,
                }}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: unlocked ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                        color: unlocked ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      <Award className="w-5 h-5" />
                    </div>
                    {unlocked ? (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-semibold"
                        style={{ color: 'var(--success)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Kazanıldı
                      </span>
                    ) : (
                      <Lock className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                    )}
                  </div>
                  <h3 className="font-display font-bold text-base">{badge.name}</h3>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {badge.description}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between font-mono-num text-xs mb-1">
                    <span style={{ color: 'var(--text-muted)' }}>İlerleme</span>
                    <span>
                      {Math.min(current, target)}/{target}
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
                        backgroundColor: unlocked ? 'var(--success)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
