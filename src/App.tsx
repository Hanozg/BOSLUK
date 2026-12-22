import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  BellRing,
  Compass,
  Dice5,
  Globe,
  Grid3X3,
  Info,
  RefreshCw,
  Shuffle,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { CATEGORIES } from './data/staticCatalog';
import { fetchDeckCards, fetchRawDeckForSync, pickSurpriseCard } from './services/apiServices';
import {
  loadDailySyncMeta,
  runDailyLibrarySync,
  shouldRunDailySync,
  type DailyLibraryProgress,
  type DailySyncMeta,
} from './services/dailyLibrarySync';
import {
  buildDailyReminderMessage,
  getWordleTodayStatus,
  loadReminderPrefs,
  registerNotificationServiceWorker,
  saveReminderPrefs,
  sendBrowserNotification,
  shouldFireScheduledNotification,
  type DailyReminderPrefs,
} from './services/dailyNotifications';
import {
  applyCardCompletionProgress,
  ensureFirestoreUserProfile,
  getTodayIso,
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
  BADGE_DEFINITIONS,
  DURATION_OPTIONS,
  THEME_OPTIONS,
  getBadgeProgress,
  type ActivityCard,
  type BadgeDefinition,
  type CategoryName,
  type DurationFilter,
  type SavedCardRecord,
  type ThemeName,
  type UserProfileData,
} from './types/bosluk';
import { AboutView } from './components/AboutView';
import { BadgeUnlockModal } from './components/BadgeUnlockModal';
import { BadgesView } from './components/BadgesView';
import { CategoryBubbleVisual } from './components/CategoryBubbleVisual';
import { CategoryExplorer } from './components/CategoryExplorer';
import { CommunityChatWidget } from './components/CommunityChatWidget';
import { DailyReminderModal } from './components/DailyReminderPanel';
import { FlipCard } from './components/FlipCard';
import { ProfileView } from './components/ProfileView';
import { WordleView } from './components/WordleView';

type AppTab = 'explore' | 'wordle' | 'badges' | 'profile' | 'about';

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Always launch in Orijinal Krem; users can switch themes anytime in settings
  const [activeTheme, setActiveTheme] = useState<ThemeName>('Orijinal Krem');

  const [profile, setProfile] = useState<UserProfileData>(() => loadGuestProfile());
  const [savedCards, setSavedCards] = useState<Record<string, SavedCardRecord>>(() =>
    loadGuestSavedCards()
  );

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param === 'wordle' || param === 'badges' || param === 'profile' || param === 'about') {
        return param;
      }
    }
    return 'explore';
  });
  const [profileSubTab, setProfileSubTab] = useState<'overview' | 'collection' | 'settings'>('overview');
  const [selectedCategory, setSelectedCategory] = useState<CategoryName | null>(null);
  const [quickDuration, setQuickDuration] = useState<DurationFilter>('Fark Etmez');

  const [surpriseCard, setSurpriseCard] = useState<ActivityCard | null>(null);
  const [surpriseFlipped, setSurpriseFlipped] = useState(false);

  const [busyAction, setBusyAction] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [unlockedBadges, setUnlockedBadges] = useState<BadgeDefinition[]>([]);
  const [syncMeta, setSyncMeta] = useState<DailySyncMeta>(() => loadDailySyncMeta());
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncProgress, setSyncProgress] = useState<DailyLibraryProgress | null>(null);
  const [reminderPrefs, setReminderPrefs] = useState<DailyReminderPrefs>(() => loadReminderPrefs());
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [wordleToday, setWordleToday] = useState(() => getWordleTodayStatus());

  const handleUpdateReminderPrefs = (next: DailyReminderPrefs) => {
    setReminderPrefs(next);
    saveReminderPrefs(next);
  };

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Apply active theme to <html> cleanly (always boots as Orijinal Krem)
  useEffect(() => {
    const themeMeta = THEME_OPTIONS.find((t) => t.name === activeTheme) || THEME_OPTIONS[0];
    document.documentElement.setAttribute('data-theme', themeMeta.name);
    if (themeMeta.isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [activeTheme]);

  // Pre-warm live web cover pools silently in background & run daily growing library sync once per day
  useEffect(() => {
    void fetchDeckCards('Film', 'Animasyon', 0, false);
    void fetchDeckCards('Anime & Manga', 'Manhwa', 0, false);
    void fetchDeckCards('Kitap', 'Roman', 0, false);
    void fetchDeckCards('Film', 'Aksiyon', 0, false);
    void fetchDeckCards('Dizi', 'Dram', 0, false);

    if (shouldRunDailySync()) {
      setSyncRunning(true);
      void runDailyLibrarySync(fetchRawDeckForSync, {
        onProgress: (p) => setSyncProgress(p),
      })
        .then((nextMeta) => {
          setSyncMeta(nextMeta);
          if (nextMeta.addedToday > 0) {
            showToast(
              `Günlük web taraması tamamlandı: kütüphaneye ${nextMeta.addedToday} yeni içerik eklendi.`
            );
          }
        })
        .finally(() => {
          setSyncRunning(false);
          setSyncProgress(null);
        });
    }
  }, []);

  // Register notification Service Worker and listen for notification clicks routing back into a tab
  useEffect(() => {
    void registerNotificationServiceWorker();

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; tab?: string } | null;
      if (data?.type === 'BOSLUK_OPEN_TAB' && (data.tab === 'wordle' || data.tab === 'explore')) {
        setActiveTab(data.tab);
        setSelectedCategory(null);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, []);

  // Refresh today's Wordle completion status whenever returning to Keşfet
  useEffect(() => {
    if (activeTab === 'explore') {
      setWordleToday(getWordleTodayStatus());
    }
  }, [activeTab]);

  // Scheduled daily notification checker (fires once per day after chosen hour while app tab is open)
  useEffect(() => {
    if (!reminderPrefs.enabled) return;

    const checkAndNotify = () => {
      const latest = loadReminderPrefs();
      if (!shouldFireScheduledNotification(latest)) return;
      const msg = buildDailyReminderMessage(latest, syncMeta.addedToday);
      void sendBrowserNotification({
        title: msg.title,
        body: msg.body,
        tab: msg.tab,
        onOpenTab: (tab) => {
          setActiveTab(tab);
          setSelectedCategory(null);
        },
      }).then((res) => {
        if (res.delivered) {
          const updated: DailyReminderPrefs = {
            ...latest,
            lastNotifiedDate: getTodayIso(),
          };
          setReminderPrefs(updated);
          saveReminderPrefs(updated);
        }
      });
    };

    checkAndNotify();
    const timer = window.setInterval(checkAndNotify, 60_000);
    return () => window.clearInterval(timer);
  }, [reminderPrefs.enabled, reminderPrefs.hour, reminderPrefs.minute, syncMeta.addedToday]);

  const handleManualDailySync = async () => {
    if (syncRunning) return;
    setSyncRunning(true);
    try {
      const prevTotal = syncMeta.totalDiscovered;
      const nextMeta = await runDailyLibrarySync(fetchRawDeckForSync, {
        force: true,
        onProgress: (p) => setSyncProgress(p),
      });
      setSyncMeta(nextMeta);
      const gained = Math.max(0, nextMeta.totalDiscovered - prevTotal);
      showToast(
        gained > 0
          ? `Web taraması bitti: ${gained} yeni içerik kütüphaneye eklendi (Toplam ${nextMeta.totalCatalogSize} kart).`
          : `Kütüphane güncel (${nextMeta.totalCatalogSize} kart). Yarın tekrar otomatik taranacak.`
      );
    } finally {
      setSyncRunning(false);
      setSyncProgress(null);
    }
  };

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
    setActiveTheme(theme);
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
      const prevUnlocked = new Set(
        BADGE_DEFINITIONS.filter((b) => getBadgeProgress(b, profile, savedCards).unlocked).map(
          (b) => b.id
        )
      );

      let nextMap: Record<string, SavedCardRecord>;
      let addedFav = false;

      if (authUser) {
        const result = await toggleFirestoreFavorite(authUser.uid, card, existing);
        nextMap = { ...savedCards };
        if (!result) {
          delete nextMap[card.id];
        } else {
          nextMap[card.id] = result;
        }
        addedFav = Boolean(result?.isFavorite);
        setSavedCards(nextMap);
      } else {
        nextMap = { ...savedCards };
        if (!existing) {
          nextMap[card.id] = {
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
          addedFav = true;
        } else {
          const nextFav = !existing.isFavorite;
          if (!nextFav && !existing.isCompleted) {
            delete nextMap[card.id];
          } else {
            nextMap[card.id] = { ...existing, isFavorite: nextFav };
          }
          addedFav = nextFav;
        }
        setSavedCards(nextMap);
        saveGuestSavedCards(nextMap);
      }

      const newlyEarned = BADGE_DEFINITIONS.filter(
        (b) => !prevUnlocked.has(b.id) && getBadgeProgress(b, profile, nextMap).unlocked
      );

      if (newlyEarned.length > 0) {
        setUnlockedBadges((prev) => [...prev, ...newlyEarned]);
        showToast(`Yeni rozet açıldı: ${newlyEarned.map((b) => b.name).join(', ')}`);
      } else {
        showToast(addedFav ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.');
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
      const outcome = applyCardCompletionProgress(profile, card.category, 25, savedCards);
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
        setUnlockedBadges((prev) => [...prev, ...outcome.newlyUnlockedBadges]);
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

  const navigateTab = (
    tab: AppTab,
    subTab: 'overview' | 'collection' | 'settings' = 'overview'
  ) => {
    setActiveTab(tab);
    if (tab === 'profile') {
      setProfileSubTab(subTab);
    }
    if (tab !== 'explore') {
      setSelectedCategory(null);
    }
  };

  const jumpToCategory = (category: CategoryName) => {
    setActiveTab('explore');
    setSelectedCategory(category);
  };

  const xpPercent = Math.min(100, Math.round((profile.xp / Math.max(1, profile.maxXp)) * 100));
  const activeThemeMeta = THEME_OPTIONS.find((t) => t.name === activeTheme) || THEME_OPTIONS[0];

  return (
    <div
      className="relative min-h-screen flex flex-col pb-20 md:pb-0"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Full-Site Ambient Theme Backdrop Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {activeThemeMeta.backdropImage && (
          <img
            src={activeThemeMeta.backdropImage}
            alt=""
            className="w-full h-full object-cover transition-opacity duration-500"
            style={{ opacity: 'var(--site-backdrop-opacity)' as unknown as number }}
          />
        )}
        <div
          className="absolute inset-0 transition-all duration-500"
          style={{ background: 'var(--site-scrim)' }}
        />
      </div>

      {/* Top Bar Contract: Exactly 3 Zones (Brand — 5 Single-Line Nav Links — 1 Primary Action) */}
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

          {/* Zone 2: 5 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'explore', label: 'Keşfet' },
                { id: 'wordle', label: 'Kelime' },
                { id: 'badges', label: 'Rozetler' },
                { id: 'profile', label: 'Profil' },
                { id: 'about', label: 'Hakkında' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id, 'overview')}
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
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        {activeTab === 'explore' && !selectedCategory && (
          <div className="space-y-10">
            {/* Smart Daily Wordle In-App Notification Banner (shows until played or dismissed today) */}
            {!wordleToday.playedToday && reminderPrefs.lastInAppDismissedDate !== getTodayIso() && (
              <section
                className="rounded-2xl border px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-tight">
                      {wordleToday.currentStreak > 0
                        ? `Günün kelimesi geldi! ${wordleToday.currentStreak} günlük serini koru`
                        : 'Günün 5 harfli kelimesi geldi!'}
                    </p>
                    <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      6 denemede bugünkü Türkçe kelimeyi bul ve sıralamadaki yerini al.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateTab('wordle')}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: '#538d4e',
                      color: '#ffffff',
                    }}
                  >
                    Hemen Oyna
                  </button>
                  <button
                    type="button"
                    onClick={() => setReminderModalOpen(true)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Bildirim Kur
                  </button>
                  <button
                    type="button"
                    aria-label="Bugün için gizle"
                    onClick={() =>
                      handleUpdateReminderPrefs({
                        ...reminderPrefs,
                        lastInAppDismissedDate: getTodayIso(),
                      })
                    }
                    className="min-h-[36px] min-w-[36px] rounded-xl inline-flex items-center justify-center cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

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
                  Dokuz kategorinin tamamı webden canlı kapaklar, film/dizi/anime afişleri,
                  görsel tarifler ve rehberlerle otomatik güncellenir. Süreni seç, kartı çevir ve başla.
                </p>
              </div>

              {/* Quick Surprise & Duration Panel */}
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

            {/* 9 Category Discovery Grid (3x3 Balanced) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl sm:text-2xl font-bold">Canlı Keşif Desteleri</h2>
                <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                  {CATEGORIES.length} kategori · Otomatik Web Güncellemesi
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {CATEGORIES.map((cat) => {
                  const doneInCat = profile.categoryCounts[cat.name] || 0;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(cat.name)}
                      className="group text-left rounded-2xl border overflow-hidden flex flex-col cursor-pointer transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        boxShadow: 'var(--card-shadow)',
                        outlineColor: 'var(--accent)',
                      }}
                    >
                      <CategoryBubbleVisual
                        category={cat.name}
                        accentTint={cat.accentTint}
                        theme={activeTheme}
                      />

                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-lg font-bold tracking-tight">
                              {cat.name}
                            </h3>
                            <ArrowRight
                              className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                              style={{ color: 'var(--text-muted)' }}
                            />
                          </div>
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
                          <span className="truncate">{cat.webSourceName}</span>
                          <span className="shrink-0 ml-2">{doneInCat} tamamlandı</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
            {/* Daily 5-Letter Wordle Quick-Launch Banner */}
            <section
              className="rounded-3xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div className="flex items-center gap-4">
                <div className="grid grid-cols-5 gap-1 shrink-0" aria-hidden="true">
                  {(['K', 'E', 'L', 'İ', 'M'] as const).map((ch, idx) => (
                    <span
                      key={idx}
                      className="w-8 h-8 rounded-md font-display font-bold text-xs flex items-center justify-center text-white"
                      style={{
                        backgroundColor:
                          idx === 0 || idx === 3
                            ? '#538d4e'
                            : idx === 1
                            ? '#b59f3b'
                            : '#52525b',
                      }}
                    >
                      {ch}
                    </span>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    Günlük Seri · Arkadaş & Global Yarış
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-bold">
                    Günün 5 Harfli Kelimesini Bul
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Her gün Türkçe sözlükten otomatik seçilen kelimeyle serini büyüt ve sıralamaya gir.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigateTab('wordle')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: '#538d4e',
                  color: '#ffffff',
                }}
              >
                <Grid3X3 className="w-4 h-4" />
                Kelime Oyununu Aç
              </button>
            </section>

            {/* Compact Daily Web Discovery & Growing Library Bar */}
            <section
              className="rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Globe className={`w-4 h-4 ${syncRunning ? 'animate-spin' : ''}`} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <h3 className="font-display text-sm font-bold">
                      Büyüyen Kütüphane
                    </h3>
                    <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                      {syncMeta.totalCatalogSize} kart
                    </span>
                    {syncMeta.addedToday > 0 && (
                      <span className="font-mono-num text-xs" style={{ color: 'var(--success)' }}>
                        +{syncMeta.addedToday} bugün eklendi
                      </span>
                    )}
                  </div>
                  <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {syncRunning && syncProgress
                      ? `Taranıyor (${syncProgress.done}/${syncProgress.total}): ${syncProgress.currentLabel}...`
                      : syncMeta.lastSyncDate
                      ? `Son otomatik web taraması: ${syncMeta.lastSyncDate} · Her gün açılışta yeni içerikler eklenir`
                      : '9 kategori her gün webden otomatik taranır ve eksik yeni içerikler kütüphaneye eklenir.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={syncRunning}
                onClick={() => void handleManualDailySync()}
                className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncRunning ? 'animate-spin' : ''}`} />
                {syncRunning ? 'Taranıyor...' : "Şimdi Web'de Tara"}
              </button>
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

        {activeTab === 'wordle' && (
          <WordleView
            authUser={authUser}
            profile={profile}
            onSignIn={handleSignIn}
            authBusy={authBusy}
            onOpenReminders={() => setReminderModalOpen(true)}
            remindersEnabled={reminderPrefs.enabled}
          />
        )}

        {activeTab === 'badges' && (
          <BadgesView
            profile={profile}
            savedCards={savedCards}
            onJumpToCategory={jumpToCategory}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            authUser={authUser}
            profile={profile}
            activeTheme={activeTheme}
            savedCards={savedCards}
            reminderPrefs={reminderPrefs}
            onUpdateReminderPrefs={handleUpdateReminderPrefs}
            addedTodayCount={syncMeta.addedToday}
            onOpenTab={(tab) => navigateTab(tab)}
            initialSubTab={profileSubTab}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSaveProfile={handleSaveProfileDetails}
            onSelectTheme={handleSelectTheme}
            onToggleFavorite={handleToggleFavorite}
            onCompleteCard={handleCompleteCard}
            onExploreStart={() => {
              setActiveTab('explore');
              setSelectedCategory(null);
            }}
            onOpenBadges={() => navigateTab('badges')}
            busyAction={busyAction}
            authBusy={authBusy}
          />
        )}

        {activeTab === 'about' && (
          <AboutView
            authUser={authUser}
            profileUsername={profile.username}
            onSignIn={handleSignIn}
            authBusy={authBusy}
          />
        )}
      </main>

      {/* Quiet Editorial Footer (Desktop) */}
      <footer
        className="relative z-10 hidden md:block border-t mt-8"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="max-w-7xl mx-auto px-6 lg:px-8 py-5 flex items-center justify-between text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>BOŞLUK · Yüksel Kaya (dev.)</span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTab('profile', 'collection')}
              className="hover:underline cursor-pointer"
            >
              Koleksiyon
            </button>
            <button
              type="button"
              onClick={() => navigateTab('profile', 'settings')}
              className="hover:underline cursor-pointer"
            >
              Tema & Ayarlar
            </button>
            <button
              type="button"
              onClick={() => navigateTab('badges')}
              className="hover:underline cursor-pointer"
            >
              Rozetler
            </button>
            <button
              type="button"
              onClick={() => navigateTab('about')}
              className="hover:underline cursor-pointer"
            >
              Hakkında & Kahve Desteği
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (5 Thumb-Friendly Tabs) */}
      <nav
        aria-label="Mobil Gezinme"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="grid grid-cols-5 h-15">
          {(
            [
              { id: 'explore', label: 'Keşfet', Icon: Compass },
              { id: 'wordle', label: 'Kelime', Icon: Grid3X3 },
              { id: 'badges', label: 'Rozetler', Icon: Award },
              { id: 'profile', label: 'Profil', Icon: UserIcon },
              { id: 'about', label: 'Hakkında', Icon: Info },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTab(id, 'overview')}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{label}</span>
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

      {/* Steam-Style Badge Unlock Celebration Popup */}
      {unlockedBadges.length > 0 && (
        <BadgeUnlockModal
          badges={unlockedBadges}
          onClose={() => setUnlockedBadges([])}
          onViewAllBadges={() => navigateTab('badges')}
        />
      )}

      {/* Daily Notifications & Reminder Settings Modal */}
      {reminderModalOpen && (
        <DailyReminderModal
          prefs={reminderPrefs}
          onUpdatePrefs={handleUpdateReminderPrefs}
          addedTodayCount={syncMeta.addedToday}
          onOpenTab={(tab) => navigateTab(tab)}
          onFeedback={showToast}
          onClose={() => setReminderModalOpen(false)}
        />
      )}

      {/* Global Community Recommendation Chat Widget (Bottom-Right) */}
      <CommunityChatWidget
        authUser={authUser}
        profile={profile}
        onSignIn={handleSignIn}
        authBusy={authBusy}
      />

      {/* Subtle Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-36 md:bottom-20 right-4 sm:right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg"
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
