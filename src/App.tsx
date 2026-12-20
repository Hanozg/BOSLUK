import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  Bookmark,
  Compass,
  Dice5,
  Settings,
  Shuffle,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { CATEGORIES } from './data/staticCatalog';
import { pickSurpriseCard } from './services/apiServices';
import {
  applyCardCompletionProgress,
  ensureFirestoreUserProfile,
  loadFirestoreSavedCards,
  loadGuestProfile,
  loadGuestSavedCards,
  markFirestoreCardCompleted,
  saveGuestProfile,
  saveGuestSavedCards,
  toggleFirestoreFavorite,
  updateFirestoreGamification,
  updateFirestoreProfileDetails,
  updateFirestoreTheme,
} from './services/userStore';
import {
  DURATION_OPTIONS,
  THEME_OPTIONS,
  type ActivityCard,
  type CategoryName,
  type DurationFilter,
  type SavedCardRecord,
  type ThemeName,
  type UserProfileData,
} from './types/bosluk';
import { CategoryIcon } from './components/CardArtwork';
import { CategoryExplorer } from './components/CategoryExplorer';
import { CollectionView } from './components/CollectionView';
import { FlipCard } from './components/FlipCard';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';

type AppTab = 'explore' | 'collection' | 'profile' | 'settings';

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [profile, setProfile] = useState<UserProfileData>(() => loadGuestProfile());
  const [savedCards, setSavedCards] = useState<Record<string, SavedCardRecord>>(() =>
    loadGuestSavedCards()
  );

  const [activeTab, setActiveTab] = useState<AppTab>('explore');
  const [selectedCategory, setSelectedCategory] = useState<CategoryName | null>(null);
  const [quickDuration, setQuickDuration] = useState<DurationFilter>('Fark Etmez');

  const [surpriseCard, setSurpriseCard] = useState<ActivityCard | null>(null);
  const [surpriseFlipped, setSurpriseFlipped] = useState(false);

  const [busyAction, setBusyAction] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Apply active theme to <html> cleanly (zero split-brain contrast bugs)
  useEffect(() => {
    const themeMeta = THEME_OPTIONS.find((t) => t.name === profile.theme) || THEME_OPTIONS[0];
    document.documentElement.setAttribute('data-theme', themeMeta.name);
    if (themeMeta.isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [profile.theme]);

  // Firebase Auth Readiness Gate + Firestore Hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);

      if (user) {
        void (async () => {
          try {
            const loadedProfile = await ensureFirestoreUserProfile(user, profile.theme);
            const loadedCards = await loadFirestoreSavedCards(user.uid);
            setProfile(loadedProfile);
            setSavedCards(loadedCards);
          } catch (err) {
            console.error('Firestore profil yükleme hatası:', err);
          }
        })();
      } else {
        setProfile(loadGuestProfile());
        setSavedCards(loadGuestSavedCards());
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Google hesabınla giriş yapıldı; ilerlemen bulutta saklanıyor.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Giriş iptal edildi.';
      if (!message.includes('popup-closed-by-user')) {
        showToast('Giriş yapılamadı. Lütfen açılır pencere iznini kontrol et.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      showToast('Çıkış yapıldı. Yerel misafir oturumuna geçildi.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSelectTheme = async (theme: ThemeName) => {
    const updated: UserProfileData = { ...profile, theme };
    setProfile(updated);
    if (authUser) {
      await updateFirestoreTheme(authUser.uid, theme);
    } else {
      saveGuestProfile(updated);
    }
    showToast(`${theme} teması uygulandı.`);
  };

  const handleSaveProfileDetails = async (username: string, location: string) => {
    const updated: UserProfileData = { ...profile, username, location };
    setProfile(updated);
    if (authUser) {
      await updateFirestoreProfileDetails(authUser.uid, username, location);
    } else {
      saveGuestProfile(updated);
    }
  };

  const handleToggleFavorite = async (card: ActivityCard) => {
    setBusyAction(true);
    try {
      const existing = savedCards[card.id];
      if (authUser) {
        const result = await toggleFirestoreFavorite(authUser.uid, card, existing);
        setSavedCards((prev) => {
          const next = { ...prev };
          if (!result) {
            delete next[card.id];
          } else {
            next[card.id] = result;
          }
          return next;
        });
        showToast(result?.isFavorite ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.');
      } else {
        setSavedCards((prev) => {
          const next = { ...prev };
          if (!existing) {
            next[card.id] = {
              ownerId: profile.uid,
              cardId: card.id,
              category: card.category,
              subCategory: card.subCategory,
              title: card.title,
              duration: card.duration,
              summary: card.summary,
              backSummary: card.backSummary,
              poster: card.poster || '',
              isFavorite: true,
              isCompleted: false,
              completedAt: '',
            };
            showToast('Favorilere eklendi.');
          } else {
            const nextFav = !existing.isFavorite;
            if (!nextFav && !existing.isCompleted) {
              delete next[card.id];
            } else {
              next[card.id] = { ...existing, isFavorite: nextFav };
            }
            showToast(nextFav ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.');
          }
          saveGuestSavedCards(next);
          return next;
        });
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleCompleteCard = async (card: ActivityCard) => {
    const existing = savedCards[card.id];
    if (existing?.isCompleted) return;

    setBusyAction(true);
    try {
      const outcome = applyCardCompletionProgress(profile, card.category, 25);
      setProfile(outcome.nextProfile);

      if (authUser) {
        const record = await markFirestoreCardCompleted(authUser.uid, card, existing);
        await updateFirestoreGamification(authUser.uid, outcome.nextProfile);
        setSavedCards((prev) => ({ ...prev, [card.id]: record }));
      } else {
        const nowIso = new Date().toISOString();
        const record: SavedCardRecord = existing
          ? { ...existing, isCompleted: true, completedAt: nowIso }
          : {
              ownerId: profile.uid,
              cardId: card.id,
              category: card.category,
              subCategory: card.subCategory,
              title: card.title,
              duration: card.duration,
              summary: card.summary,
              backSummary: card.backSummary,
              poster: card.poster || '',
              isFavorite: false,
              isCompleted: true,
              completedAt: nowIso,
            };
        const nextMap = { ...savedCards, [card.id]: record };
        setSavedCards(nextMap);
        saveGuestSavedCards(nextMap);
        saveGuestProfile(outcome.nextProfile);
      }

      if (outcome.newlyUnlockedBadges.length > 0) {
        const badgeNames = outcome.newlyUnlockedBadges.map((b) => b.name).join(', ');
        showToast(`+${outcome.xpEarned} XP · Yeni rozet açıldı: ${badgeNames}`);
      } else if (outcome.leveledUp) {
        showToast(`+${outcome.xpEarned} XP · Tebrikler, Seviye ${outcome.nextProfile.level} oldun!`);
      } else {
        showToast(`+${outcome.xpEarned} XP kazandın · ${card.title} tamamlandı.`);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const openSurprise = (durationOverride?: DurationFilter) => {
    const pick = pickSurpriseCard(durationOverride ?? quickDuration);
    setSurpriseCard(pick);
    setSurpriseFlipped(false);
  };

  const navigateTab = (tab: AppTab) => {
    setActiveTab(tab);
    if (tab !== 'explore') {
      setSelectedCategory(null);
    }
  };

  const xpPercent = Math.min(100, Math.round((profile.xp / Math.max(1, profile.maxXp)) * 100));

  return (
    <div
      className="min-h-screen flex flex-col pb-20 md:pb-0"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top Bar Contract: Exactly 3 Zones separated by gap-8 */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 88%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('explore');
              setSelectedCategory(null);
            }}
            className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            BOŞLUK
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'explore', label: 'Keşfet' },
                { id: 'collection', label: 'Koleksiyon' },
                { id: 'profile', label: 'Profil' },
                { id: 'settings', label: 'Ayarlar' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className="py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    borderColor: active ? 'var(--accent)' : 'transparent',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openSurprise()}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Dice5 className="w-4 h-4" />
              Beni Şaşırt
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        {activeTab === 'explore' && !selectedCategory && (
          <div className="space-y-10">
            {/* Editorial Intro + Personal Progress Summary */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  @{profile.username} · Seviye {profile.level} · {profile.xp}/{profile.maxXp} XP ·{' '}
                  {profile.completedCount} tamamlanan kart
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.1] tracking-tight max-w-2xl">
                  Boş zamanını rastgele değil, keyifli bir kartla doldur.
                </h1>
                <p
                  className="text-sm sm:text-base leading-relaxed max-w-xl"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Sekiz farklı kategoriden bir deste seç, ayırabileceğin süreye göre filtrele ve
                  kartı çevirip tariflerden egzersiz sayaçlarına kadar anında harekete geç.
                </p>
              </div>

              {/* Compact Quick Surprise & XP Panel */}
              <div
                className="lg:col-span-5 rounded-2xl border p-5 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Ne kadar vaktin var?</span>
                  <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    Seviye {profile.level} ({xpPercent}%)
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {DURATION_OPTIONS.map((dur) => {
                    const active = quickDuration === dur;
                    return (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setQuickDuration(dur)}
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

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => openSurprise(quickDuration)}
                    className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Shuffle className="w-4 h-4" />
                    Rastgele Kart Çek
                  </button>

                  {authReady && !authUser && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleSignIn()}
                      className="min-h-[42px] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      style={{ color: 'var(--accent)' }}
                    >
                      Google ile Senkronize Et
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* 8 Category Discovery Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl sm:text-2xl font-bold">Keşif Desteleri</h2>
                <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                  {CATEGORIES.length} kategori
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {CATEGORIES.map((cat) => {
                  const doneInCat = profile.categoryCounts[cat.name] || 0;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(cat.name)}
                      className="group text-left rounded-2xl border p-5 flex flex-col justify-between min-h-[178px] cursor-pointer transition-all hover:-translate-y-0.5 focus-visible:outline-2"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        outlineColor: 'var(--accent)',
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center"
                            style={{
                              backgroundColor: `${cat.accentTint}22`,
                              color: cat.accentTint,
                            }}
                          >
                            <CategoryIcon category={cat.name} className="w-5 h-5" />
                          </div>
                          <ArrowRight
                            className="w-4 h-4 transition-transform group-hover:translate-x-1"
                            style={{ color: 'var(--text-muted)' }}
                          />
                        </div>

                        <h3 className="font-display text-lg font-bold">{cat.name}</h3>
                        <p
                          className="text-xs leading-relaxed mt-1.5 line-clamp-2"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {cat.tagline}
                        </p>
                      </div>

                      <div
                        className="pt-3 mt-4 border-t flex items-center justify-between text-xs font-mono-num"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>
                          {cat.subCategories.length} alt tür
                          {cat.sourceType !== 'statik' ? ' · Canlı API' : ''}
                        </span>
                        <span>{doneInCat} tamamlandı</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'explore' && selectedCategory && (
          <CategoryExplorer
            category={selectedCategory}
            onBack={() => setSelectedCategory(null)}
            savedCards={savedCards}
            onToggleFavorite={handleToggleFavorite}
            onCompleteCard={handleCompleteCard}
            busyAction={busyAction}
          />
        )}

        {activeTab === 'collection' && (
          <CollectionView
            savedCards={savedCards}
            onToggleFavorite={handleToggleFavorite}
            onCompleteCard={handleCompleteCard}
            onExploreStart={() => {
              setActiveTab('explore');
              setSelectedCategory(null);
            }}
            busyAction={busyAction}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            authUser={authUser}
            profile={profile}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSaveProfile={handleSaveProfileDetails}
            authBusy={authBusy}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView activeTheme={profile.theme} onSelectTheme={handleSelectTheme} />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Natural Thumb Zone, >= 44px targets) */}
      <nav
        aria-label="Mobil Gezinme"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="grid grid-cols-4 h-15">
          {(
            [
              { id: 'explore', label: 'Keşfet', Icon: Compass },
              { id: 'collection', label: 'Koleksiyon', Icon: Bookmark },
              { id: 'profile', label: 'Profil', Icon: UserIcon },
              { id: 'settings', label: 'Ayarlar', Icon: Settings },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTab(id)}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* "Beni Şaşırt" Surprise Activity Modal */}
      {surpriseCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setSurpriseCard(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border p-5 sm:p-6 max-h-[92vh] overflow-y-auto bosluk-scroll"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold">Sürpriz Aktivite Kartı</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Karar veremediğin anlar için seçildi · {quickDuration}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSurprise(quickDuration)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Başka Çek
                </button>
                <button
                  type="button"
                  aria-label="Kapat"
                  onClick={() => setSurpriseCard(null)}
                  className="min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <FlipCard
              card={surpriseCard}
              isFlipped={surpriseFlipped}
              onToggleFlip={() => setSurpriseFlipped((f) => !f)}
              savedRecord={savedCards[surpriseCard.id]}
              onToggleFavorite={handleToggleFavorite}
              onCompleteCard={handleCompleteCard}
              busyAction={busyAction}
            />
          </div>
        </div>
      )}

      {/* Subtle Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
