import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  BellRing,
  Bookmark,
  Check,
  Compass,
  Dice5,
  Edit3,
  Globe,
  Grid3X3,
  Home,
  Info,
  LogOut,
  Mail,
  Megaphone,
  PlusCircle,
  RefreshCw,
  Shuffle,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, db, googleProvider } from './firebase';
import { completeFirestoreCard } from './services/cardCompletion';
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
  ensureFirestoreUserProfile,
  hasCustomThemePref,
  isValidThemeName,
  loadFirestoreSavedCards,
  loadGuestProfile,
  loadGuestSavedCards,
  loadSavedTheme,
  saveCustomThemePref,
  saveGuestProfile,
  saveGuestSavedCards,
  saveSavedTheme,
  toggleFirestoreFavorite,
  updateFirestoreProfileDetails,
  updateFirestoreTheme,
} from './services/userStore';
import {
  submissionToActivityCard,
  subscribeApprovedSubmissions,
  subscribeModerationSubmissions,
} from './services/contentSubmissions';
import {
  applyCardOverride,
  canModerateRole,
  getEffectiveRole,
  getRoleLabel,
  saveGlobalSiteConfig,
  subscribeCardOverrides,
  subscribeGlobalSiteConfig,
  subscribeMyStaffRole,
} from './services/staffAndConfig';
import {
  BADGE_DEFINITIONS,
  DEFAULT_SITE_CONFIG,
  DURATION_OPTIONS,
  SITE_CONFIG_LIMITS,
  THEME_OPTIONS,
  getBadgeProgress,
  type ActivityCard,
  type BadgeDefinition,
  type CardOverrideRecord,
  type CategoryName,
  type ContentSubmissionRecord,
  type DurationFilter,
  type SavedCardRecord,
  type SiteConfigData,
  type StaffRoleType,
  type ThemeName,
  type UserProfileData,
} from './types/bosluk';
import { getTodayIso } from './utils/date';
import { applyCardCompletionProgress } from './utils/progress';
import { AboutView } from './components/AboutView';
import { BadgeUnlockModal } from './components/BadgeUnlockModal';
import { BadgesView } from './components/BadgesView';
import { CategoryBubbleVisual } from './components/CategoryBubbleVisual';
import { CategoryExplorer } from './components/CategoryExplorer';
import { CommunityChatWidget } from './components/CommunityChatWidget';
import { DailyReminderModal } from './components/DailyReminderPanel';
import { FlipCard } from './components/FlipCard';
import { JournalMonogram } from './components/JournalMonogram';
import { JournalView } from './components/JournalView';
import { ProfileView } from './components/ProfileView';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { SubmissionsView } from './components/SubmissionsView';
import { WordleView } from './components/WordleView';

type AppTab = 'explore' | 'journal' | 'wordle' | 'badges' | 'requests' | 'profile' | 'about';

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Restore user's custom theme if explicitly saved; otherwise follow the global defaultTheme
  const [activeTheme, setActiveTheme] = useState<ThemeName>(() =>
    hasCustomThemePref() ? loadSavedTheme() : DEFAULT_SITE_CONFIG.defaultTheme
  );
  const [guestHasCustomTheme, setGuestHasCustomTheme] = useState<boolean>(() =>
    hasCustomThemePref()
  );
  const siteConfigRef = useRef<SiteConfigData>({ ...DEFAULT_SITE_CONFIG });
  const profileHydratedRef = useRef(false);
  const cardActionRef = useRef(false);
  const authGenerationRef = useRef(0);

  const [profile, setProfile] = useState<UserProfileData>(() => loadGuestProfile());
  const [savedCards, setSavedCards] = useState<Record<string, SavedCardRecord>>(() =>
    loadGuestSavedCards()
  );

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param === 'journal' || param === 'wordle' || param === 'badges' || param === 'profile' || param === 'about') {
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
  const [chatOpen, setChatOpen] = useState(false);
  const [chatBadgeCount, setChatBadgeCount] = useState(0);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Community Submissions, RBAC Roles & Forum-Style Live Global Category Config
  const [delegatedRole, setDelegatedRole] = useState<StaffRoleType | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteConfigData>(() => ({ ...DEFAULT_SITE_CONFIG }));
  const [cardOverrides, setCardOverrides] = useState<Record<string, CardOverrideRecord>>({});
  const [approvedSubmissions, setApprovedSubmissions] = useState<ContentSubmissionRecord[]>([]);
  const [pendingModCount, setPendingModCount] = useState(0);
  const [requestsInitCategory, setRequestsInitCategory] = useState<CategoryName>('Kitap');
  const [requestsInitView, setRequestsInitView] = useState<'feed' | 'submit' | 'moderate' | 'roles'>('feed');

  // Inline Forum-Style Global Edit State (visible strictly to mod / admin / owner)
  const [editMode, setEditMode] = useState(false);
  const [savingSiteConfig, setSavingSiteConfig] = useState(false);
  const [configDraft, setConfigDraft] = useState<SiteConfigData>(() => ({ ...DEFAULT_SITE_CONFIG }));

  const effectiveRole = getEffectiveRole(authUser, delegatedRole);
  const canMod = canModerateRole(effectiveRole);
  const isSiteAdmin = effectiveRole === 'owner' || effectiveRole === 'admin';

  const handleUpdateReminderPrefs = (next: DailyReminderPrefs) => {
    setReminderPrefs(next);
    saveReminderPrefs(next);
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Apply active theme to <html> without marking untouched visitors as custom-theme users
  useEffect(() => {
    const themeMeta = THEME_OPTIONS.find((t) => t.name === activeTheme) || THEME_OPTIONS[0];
    document.documentElement.setAttribute('data-theme', themeMeta.name);
    if (themeMeta.isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [activeTheme]);

  // Live public subscriptions: category config, card moderation overrides & approved member submissions
  useEffect(() => {
    const unsubConfig = subscribeGlobalSiteConfig((cfg) => {
      siteConfigRef.current = cfg;
      setSiteConfig(cfg);
      setConfigDraft((cur) => (editMode ? cur : cfg));
    });
    const unsubApproved = subscribeApprovedSubmissions(setApprovedSubmissions);
    const unsubOverrides = subscribeCardOverrides(setCardOverrides);
    return () => {
      unsubConfig();
      unsubApproved();
      unsubOverrides();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync guests and users who have NOT saved a custom theme whenever global defaultTheme updates
  useEffect(() => {
    if (!authUser) {
      if (!guestHasCustomTheme) {
        setActiveTheme(siteConfig.defaultTheme);
        setProfile((prev) =>
          prev.theme === siteConfig.defaultTheme && !prev.hasCustomTheme
            ? prev
            : { ...prev, theme: siteConfig.defaultTheme, hasCustomTheme: false }
        );
      }
      return;
    }
    if (!profileHydratedRef.current) return;
    if (profile.hasCustomTheme !== true) {
      setActiveTheme(siteConfig.defaultTheme);
      setProfile((prev) =>
        prev.theme === siteConfig.defaultTheme
          ? prev
          : { ...prev, theme: siteConfig.defaultTheme }
      );
    }
  }, [siteConfig.defaultTheme, authUser, guestHasCustomTheme, profile.hasCustomTheme]);

  // Subscribe to delegated staff role for the signed-in user
  useEffect(() => {
    if (!authUser) {
      setDelegatedRole(null);
      setEditMode(false);
      return;
    }
    return subscribeMyStaffRole(authUser.uid, setDelegatedRole);
  }, [authUser]);

  // Track live pending submissions count for moderators / admins
  useEffect(() => {
    if (!authUser || !canMod) {
      setPendingModCount(0);
      return;
    }
    return subscribeModerationSubmissions((items) => {
      setPendingModCount(items.filter((i) => i.status === 'pending').length);
    });
  }, [authUser, canMod]);

  const handleEnterEditMode = () => {
    setConfigDraft({ ...siteConfig, categoryTaglines: { ...siteConfig.categoryTaglines } });
    setEditMode(true);
    setActiveTab('explore');
    setSelectedCategory(null);
  };

  const handleSaveSiteConfig = async () => {
    if (!authUser || !canMod || savingSiteConfig) return;
    setSavingSiteConfig(true);
    try {
      await saveGlobalSiteConfig({
        siteTitle: siteConfig.siteTitle,
        heroTitle: siteConfig.heroTitle,
        heroSubtitle: siteConfig.heroSubtitle,
        announcementText: configDraft.announcementText,
        announcementEnabled: configDraft.announcementEnabled,
        categoryTaglines: configDraft.categoryTaglines,
        footerText: siteConfig.footerText,
        chatClearMinutes: siteConfig.chatClearMinutes,
        defaultTheme: isSiteAdmin ? configDraft.defaultTheme : siteConfig.defaultTheme,
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
      });
      setEditMode(false);
      showToast('Global ayarlar ve duyuru tüm kullanıcılara yansıtıldı.');
    } catch {
      showToast('Global düzenleme kaydedilemedi. Yetkini kontrol et.');
    } finally {
      setSavingSiteConfig(false);
    }
  };

  const handleSaveCategoryTagline = async (cat: CategoryName, tagline: string) => {
    if (!authUser || !canMod) return;
    const nextTaglines = { ...siteConfig.categoryTaglines };
    if (tagline.trim()) {
      nextTaglines[cat] = tagline.trim();
    } else {
      delete nextTaglines[cat];
    }
    await saveGlobalSiteConfig({
      siteTitle: siteConfig.siteTitle,
      heroTitle: siteConfig.heroTitle,
      heroSubtitle: siteConfig.heroSubtitle,
      announcementText: siteConfig.announcementText,
      announcementEnabled: siteConfig.announcementEnabled,
      categoryTaglines: nextTaglines,
      footerText: siteConfig.footerText,
      chatClearMinutes: siteConfig.chatClearMinutes,
      defaultTheme: siteConfig.defaultTheme,
      actorUid: authUser.uid,
      actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
    });
  };

  const handleSaveChatClearMinutes = async (minutes: number) => {
    if (!authUser || !canMod) return;
    await saveGlobalSiteConfig({
      siteTitle: siteConfig.siteTitle,
      heroTitle: siteConfig.heroTitle,
      heroSubtitle: siteConfig.heroSubtitle,
      announcementText: siteConfig.announcementText,
      announcementEnabled: siteConfig.announcementEnabled,
      categoryTaglines: siteConfig.categoryTaglines,
      footerText: siteConfig.footerText,
      chatClearMinutes: minutes,
      defaultTheme: siteConfig.defaultTheme,
      actorUid: authUser.uid,
      actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
    });
  };

  const handleSaveDefaultTheme = async (theme: ThemeName) => {
    if (!authUser || !isSiteAdmin) {
      showToast('Başlangıç temasını yalnızca adminler değiştirebilir.');
      return;
    }
    try {
      await saveGlobalSiteConfig({
        siteTitle: siteConfig.siteTitle,
        heroTitle: siteConfig.heroTitle,
        heroSubtitle: siteConfig.heroSubtitle,
        announcementText: siteConfig.announcementText,
        announcementEnabled: siteConfig.announcementEnabled,
        categoryTaglines: siteConfig.categoryTaglines,
        footerText: siteConfig.footerText,
        chatClearMinutes: siteConfig.chatClearMinutes,
        defaultTheme: theme,
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
      });
      showToast(
        `Başlangıç teması "${theme}" olarak güncellendi. Kendi temasını kaydeden kullanıcıların tercihi korunur.`
      );
    } catch {
      showToast('Başlangıç teması güncellenemedi. Yetkini kontrol et.');
    }
  };

  const communityActivityCards = approvedSubmissions.map(submissionToActivityCard);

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
      const generation = ++authGenerationRef.current;
      setAuthUser(user);
      setAuthReady(true);

      if (user) {
        profileHydratedRef.current = false;
        void (async () => {
          try {
            const guestCustom = hasCustomThemePref();
            const currentDefault = siteConfigRef.current.defaultTheme;
            const preferredTheme = guestCustom
              ? loadSavedTheme(currentDefault)
              : currentDefault;
            const loadedProfile = await ensureFirestoreUserProfile(
              user,
              preferredTheme,
              guestCustom
            );
            const loadedCards = await loadFirestoreSavedCards(user.uid);
            if (generation !== authGenerationRef.current ||
                auth.currentUser?.uid !== user.uid) return;
            const userHasCustom = Boolean(loadedProfile.hasCustomTheme);
            const resolvedTheme: ThemeName =
              userHasCustom && isValidThemeName(loadedProfile.theme)
                ? loadedProfile.theme
                : siteConfigRef.current.defaultTheme;
            profileHydratedRef.current = true;
            setProfile({ ...loadedProfile, theme: resolvedTheme, hasCustomTheme: userHasCustom });
            setActiveTheme(resolvedTheme);
            if (userHasCustom) {
              saveSavedTheme(resolvedTheme);
              saveCustomThemePref(true);
              setGuestHasCustomTheme(true);
            }
            setSavedCards(loadedCards);
          } catch (err) {
            console.error('Firestore profil yükleme hatası:', err);
          }
        })();
      } else {
        profileHydratedRef.current = false;
        const guest = loadGuestProfile();
        const isCustom = hasCustomThemePref();
        setGuestHasCustomTheme(isCustom);
        const resolvedGuestTheme = isCustom
          ? loadSavedTheme(siteConfigRef.current.defaultTheme)
          : siteConfigRef.current.defaultTheme;
        setProfile({ ...guest, theme: resolvedGuestTheme, hasCustomTheme: isCustom });
        setActiveTheme(resolvedGuestTheme);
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
    saveSavedTheme(theme);
    saveCustomThemePref(true);
    setGuestHasCustomTheme(true);
    const updated: UserProfileData = { ...profile, theme, hasCustomTheme: true };
    setProfile(updated);
    saveGuestProfile({ ...loadGuestProfile(), theme, hasCustomTheme: true });
    if (authUser) {
      try {
        await updateFirestoreTheme(authUser.uid, theme, true);
      } catch (err) {
        console.error('Tema buluta kaydedilemedi:', err);
      }
    }
    showToast(`${theme} teması kişisel tercihin olarak kaydedildi.`);
  };

  const handleResetToDefaultTheme = async () => {
    const def = siteConfig.defaultTheme;
    setActiveTheme(def);
    saveCustomThemePref(false);
    saveSavedTheme(def);
    setGuestHasCustomTheme(false);
    const updated: UserProfileData = { ...profile, theme: def, hasCustomTheme: false };
    setProfile(updated);
    saveGuestProfile({ ...loadGuestProfile(), theme: def, hasCustomTheme: false });
    if (authUser) {
      try {
        await updateFirestoreTheme(authUser.uid, def, false);
      } catch (err) {
        console.error('Varsayılan tema tercihi güncellenemedi:', err);
      }
    }
    showToast(`Site varsayılan temasına (${def}) dönüldü.`);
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
    if (cardActionRef.current) return;
    if (!authReady || auth.currentUser?.uid !== authUser?.uid) return;
    if (authUser && !profileHydratedRef.current) return;

    const generation = authGenerationRef.current;
    cardActionRef.current = true;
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
        if (generation !== authGenerationRef.current ||
            auth.currentUser?.uid !== authUser.uid) return;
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
      cardActionRef.current = false;
      setBusyAction(false);
    }
  };

  const handleCompleteCard = async (card: ActivityCard) => {
    const existing = savedCards[card.id];
    if (existing?.isCompleted || cardActionRef.current) return;
    if (!authReady || auth.currentUser?.uid !== authUser?.uid) return;
    if (authUser && !profileHydratedRef.current) return;

    const generation = authGenerationRef.current;
    cardActionRef.current = true;
    setBusyAction(true);

    try {
      let outcome: ReturnType<typeof applyCardCompletionProgress>;

      if (authUser) {
        const result = await completeFirestoreCard(
          db, authUser.uid, card, savedCards
        );

        if (generation !== authGenerationRef.current ||
            auth.currentUser?.uid !== authUser.uid) return;

        const next = result.profile;

        setProfile((prev) => ({
          ...prev,
          xp: next.xp,
          maxXp: next.maxXp,
          level: next.level,
          completedCount: next.completedCount,
          categoryCounts: next.categoryCounts,
          streakDays: next.streakDays,
          lastActiveDate: next.lastActiveDate,
        }));

        setSavedCards((prev) => ({
          ...prev,
          [card.id]: result.record,
        }));

        if (!result.outcome) return;
        outcome = result.outcome;
      } else {
        outcome = applyCardCompletionProgress(profile, card.category, 25, savedCards);
        setProfile(outcome.nextProfile);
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
    } catch {
      if (generation === authGenerationRef.current &&
          auth.currentUser?.uid === authUser?.uid) {
        showToast('Kart tamamlanamadı. Lütfen tekrar dene.');
      }
    } finally {
      cardActionRef.current = false;
      setBusyAction(false);
    }
  };

  const openSurprise = (durationOverride?: DurationFilter) => {
    const dur = durationOverride ?? quickDuration;
    const pool = communityActivityCards
      .filter((c) => !cardOverrides[c.id]?.hidden)
      .map((c) => applyCardOverride(c, cardOverrides[c.id]))
      .filter((c) => dur === 'Fark Etmez' || c.duration === dur);
    if (pool.length > 0 && Math.random() < 0.25) {
      setSurpriseCard(pool[Math.floor(Math.random() * pool.length)]);
      setSurpriseFlipped(false);
      return;
    }
    let pick = pickSurpriseCard(dur);
    for (let attempt = 0; attempt < 6 && cardOverrides[pick.id]?.hidden; attempt++) {
      pick = pickSurpriseCard(dur);
    }
    setSurpriseCard(applyCardOverride(pick, cardOverrides[pick.id]));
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

      {/* Gentle Snowfall Overlay strictly for Yılbaşı theme */}
      {activeTheme === 'Yılbaşı' && <SnowfallOverlay />}

      {/* Mobile X-Style Top Header: Avatar — Brand — Bell */}
      <header
        className="md:hidden sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="px-4 h-13 flex items-center justify-between">
          <button
            type="button"
            aria-label="Hesap ve menüyü aç"
            onClick={() => setMobileDrawerOpen(true)}
            className="w-8 h-8 rounded-full font-display text-xs font-bold flex items-center justify-center shrink-0 cursor-pointer border"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {(profile.username || 'B').slice(0, 1).toLocaleUpperCase('tr-TR')}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('explore');
              setSelectedCategory(null);
              setChatOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            BOŞLUK
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label="Günlük ve Ajanda defterini aç"
              onClick={() => {
                setChatOpen(false);
                navigateTab('journal', 'overview');
              }}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: activeTab === 'journal' && !chatOpen ? 'var(--accent-soft)' : 'transparent',
                color: 'var(--accent)',
              }}
            >
              <JournalMonogram className="w-[22px] h-[22px]" color="currentColor" ornate />
            </button>
            <button
              type="button"
              aria-label="Günlük bildirimler"
              onClick={() => setReminderModalOpen(true)}
              className="relative w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <BellRing className="w-5 h-5" />
              {reminderPrefs.enabled && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* X-Style Responsive Shell: Mobile 1-col | Tablet 2-col | Desktop 3-col */}
      <div className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto flex">
        {/* Desktop Left Sticky Navigation Rail */}
        <aside
          aria-label="Ana Menü"
          className="hidden md:flex md:w-[76px] xl:w-[244px] shrink-0 flex-col justify-between sticky top-0 h-screen py-4 px-2.5 xl:px-4 border-r backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-4">
            {/* Brand Mark */}
            <button
              type="button"
              onClick={() => {
                setChatOpen(false);
                setActiveTab('explore');
                setSelectedCategory(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full h-11 px-2 xl:px-3 rounded-full flex items-center justify-center xl:justify-start cursor-pointer transition-opacity hover:opacity-85"
              style={{ color: 'var(--accent)' }}
            >
              <span className="xl:hidden font-display text-2xl font-bold leading-none">
                {(siteConfig.siteTitle || 'B').slice(0, 1).toLocaleUpperCase('tr-TR')}
              </span>
              <span className="hidden xl:inline font-display text-2xl font-bold tracking-tight truncate">
                {siteConfig.siteTitle || 'BOŞLUK'}
              </span>
            </button>

            {/* Primary Vertical X-Style Nav Stack */}
            <nav className="flex flex-col gap-1">
              {(
                [
                  {
                    id: 'explore',
                    label: 'Keşfet',
                    Icon: Home,
                    active: activeTab === 'explore' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('explore', 'overview');
                    },
                  },
                  {
                    id: 'journal',
                    label: 'Günlük',
                    Icon: ({ className, style: iconStyle }: { className?: string; strokeWidth?: number; style?: React.CSSProperties }) => (
                      <span className={className} style={iconStyle}>
                        <JournalMonogram className="w-full h-full" color="currentColor" ornate />
                      </span>
                    ),
                    active: activeTab === 'journal' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('journal', 'overview');
                    },
                  },
                  {
                    id: 'wordle',
                    label: 'Kelime',
                    Icon: Grid3X3,
                    active: activeTab === 'wordle' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('wordle', 'overview');
                    },
                  },
                  {
                    id: 'badges',
                    label: 'Rozetler',
                    Icon: Award,
                    active: activeTab === 'badges' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('badges', 'overview');
                    },
                  },
                  {
                    id: 'chat',
                    label: 'Mesajlar',
                    Icon: Mail,
                    active: chatOpen,
                    badge: chatBadgeCount,
                    onClick: () => setChatOpen((prev) => !prev),
                  },
                  {
                    id: 'collection',
                    label: 'Koleksiyon',
                    Icon: Bookmark,
                    active: activeTab === 'profile' && profileSubTab === 'collection' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('profile', 'collection');
                    },
                  },
                  {
                    id: 'profile',
                    label: 'Profil',
                    Icon: UserIcon,
                    active: activeTab === 'profile' && profileSubTab === 'overview' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('profile', 'overview');
                    },
                  },
                  {
                    id: 'requests',
                    label: canMod ? 'İstek & Yönetim' : 'İstek & Eser',
                    Icon: PlusCircle,
                    active: activeTab === 'requests' && !chatOpen,
                    badge: canMod ? pendingModCount : 0,
                    onClick: () => {
                      setChatOpen(false);
                      setRequestsInitView(canMod && pendingModCount > 0 ? 'moderate' : 'feed');
                      navigateTab('requests', 'overview');
                    },
                  },
                  {
                    id: 'reminders',
                    label: 'Bildirimler',
                    Icon: BellRing,
                    active: reminderModalOpen,
                    badge: 0,
                    onClick: () => setReminderModalOpen(true),
                  },
                  {
                    id: 'about',
                    label: 'Hakkında',
                    Icon: Info,
                    active: activeTab === 'about' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('about', 'overview');
                    },
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={item.onClick}
                  className="group w-full h-11 px-2 xl:px-3.5 rounded-full flex items-center justify-center xl:justify-start gap-3.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: item.active ? 'var(--accent-soft)' : 'transparent',
                    color: item.active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="relative inline-flex items-center justify-center shrink-0">
                    <item.Icon
                      className="w-[22px] h-[22px]"
                      strokeWidth={item.active ? 2.4 : 1.9}
                      style={{ color: item.active ? 'var(--accent)' : 'currentColor' }}
                    />
                    {item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold font-mono-num flex items-center justify-center">
                        {item.badge}
                      </span>
                    )}
                    {item.id === 'reminders' && reminderPrefs.enabled && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full"
                        style={{ backgroundColor: 'var(--accent)' }}
                      />
                    )}
                  </span>
                  <span
                    className={`hidden xl:inline text-[15px] whitespace-nowrap truncate ${
                      item.active ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </nav>

            {/* Primary X-Style Action Button */}
            <button
              type="button"
              onClick={() => openSurprise()}
              title="Beni Şaşırt"
              className="w-full h-11 xl:h-12 rounded-full font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0 shadow-md"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                boxShadow: 'var(--chat-btn-shadow, 0 8px 22px -10px rgba(0,0,0,0.35))',
              }}
            >
              <Dice5 className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline whitespace-nowrap">Beni Şaşırt</span>
            </button>
          </div>

          {/* Bottom Pinned Account Card (X-Style) */}
          <div
            className="pt-3 border-t flex items-center justify-center xl:justify-between gap-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={() => navigateTab('profile', 'overview')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
              title={`${profile.username} · Seviye ${profile.level}`}
            >
              <div
                className="w-9 h-9 rounded-full font-display text-sm font-bold flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {(profile.username || 'B').slice(0, 1).toLocaleUpperCase('tr-TR')}
              </div>
              <div className="hidden xl:block min-w-0">
                <p className="text-xs font-bold truncate">{profile.username}</p>
                <p className="text-[11px] font-mono-num truncate" style={{ color: 'var(--text-muted)' }}>
                  Sv.{profile.level} · {profile.xp}/{profile.maxXp} XP
                </p>
              </div>
            </button>

            {authUser ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignOut()}
                title="Çıkış Yap"
                className="hidden xl:inline-flex w-8 h-8 rounded-full items-center justify-center cursor-pointer shrink-0 border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignIn()}
                title="Google ile Giriş Yap"
                className="hidden xl:inline-flex px-2.5 py-1.5 rounded-full text-[10px] font-bold cursor-pointer shrink-0 border whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                Giriş
              </button>
            )}
          </div>
        </aside>

        {/* Center Timeline Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Desktop Sticky Timeline Header Bar */}
          <div
            className="hidden md:flex sticky top-0 z-20 h-14 px-6 border-b backdrop-blur-md items-center justify-between gap-4"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 84%, transparent)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <h2 className="font-display text-lg font-bold tracking-tight truncate">
                {activeTab === 'explore'
                  ? selectedCategory || 'Keşfet'
                  : activeTab === 'journal'
                  ? 'Günlük & Ajanda'
                  : activeTab === 'wordle'
                  ? 'Günlük Kelime'
                  : activeTab === 'badges'
                  ? 'Rozetler'
                  : activeTab === 'requests'
                  ? canMod
                    ? 'İstekler & Yönetim'
                    : 'Topluluk İstekleri'
                  : activeTab === 'profile'
                  ? profileSubTab === 'collection'
                    ? 'Koleksiyon & Favoriler'
                    : profileSubTab === 'settings'
                    ? 'Tema & Ayarlar'
                    : 'Profilim'
                  : 'Hakkında'}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canMod && activeTab === 'explore' && !selectedCategory && (
                editMode ? (
                  <>
                    <button
                      type="button"
                      disabled={savingSiteConfig}
                      onClick={() => void handleSaveSiteConfig()}
                      className="h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                      style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {savingSiteConfig ? 'Kaydediliyor...' : 'Global Kaydet'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="h-8 px-3 rounded-full border text-xs font-semibold cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Vazgeç
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnterEditMode}
                    className="h-8 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Düzenle
                  </button>
                )
              )}
              {selectedCategory && activeTab === 'explore' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="h-8 px-3 rounded-full border text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Tüm Kategoriler
                </button>
              )}
              <button
                type="button"
                onClick={() => setChatOpen((prev) => !prev)}
                className="h-8 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: chatOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: chatOpen ? 'var(--accent)' : 'var(--border-hairline)',
                  color: chatOpen ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Sohbet & PM</span>
                {chatBadgeCount > 0 && (
                  <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold font-mono-num flex items-center justify-center">
                    {chatBadgeCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Main Content Container */}
          <main className="flex-1 w-full px-4 sm:px-6 py-6 sm:py-8">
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

            {/* Category & Announcement Moderation Bar (Shown Only While Editing) */}
            {editMode && canMod && (
              <section
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--accent)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    <Edit3 className="w-4 h-4" />
                    <span>Kategori Düzenleme Modu ({getRoleLabel(effectiveRole)}) — Aşağıdaki kategori açıklamalarını güncelleyebilirsin</span>
                  </div>
                  {siteConfig.updatedByName && (
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Son düzenleyen: {siteConfig.updatedByName}
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Tekil kartları düzenlemek veya hatalı/alakasız bir içeriği tüm siteden gizlemek için ilgili kategoriye girip üstteki <strong>Kartı Düzenle</strong> veya <strong>Gizle / Sil</strong> butonlarını kullanabilirsin.
                </p>

                <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft.announcementEnabled}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          announcementEnabled: e.target.checked,
                        }))
                      }
                    />
                    <span>Ana sayfada global duyuru bandını göster</span>
                  </label>
                  <input
                    type="text"
                    maxLength={SITE_CONFIG_LIMITS.ANNOUNCEMENT_MAX}
                    value={configDraft.announcementText}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, announcementText: e.target.value }))
                    }
                    placeholder="Örn: Spor kategorisine çizimli antrenman rehberleri eklendi!"
                    className="w-full min-h-[38px] px-3 rounded-lg border text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>

                {isSiteAdmin && (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">Ana Sayfa Başlangıç Teması (Admin)</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Misafirler ve kendi temasını kaydetmemiş kullanıcılar bu temayı görür.
                      </p>
                    </div>
                    <select
                      aria-label="Ana sayfa başlangıç teması"
                      value={configDraft.defaultTheme}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({
                          ...prev,
                          defaultTheme: e.target.value as ThemeName,
                        }))
                      }
                      className="min-h-[38px] px-3 rounded-lg border text-xs font-semibold outline-none cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {THEME_OPTIONS.map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </section>
            )}

            {/* Global Live Announcement Banner (Synced to ALL visitors) */}
            {!editMode && siteConfig.announcementEnabled && siteConfig.announcementText && (
              <section
                className="rounded-2xl border px-4 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--accent)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Megaphone className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <p className="text-xs sm:text-sm font-medium">{siteConfig.announcementText}</p>
                </div>
                {canMod && (
                  <button
                    type="button"
                    onClick={handleEnterEditMode}
                    className="text-xs font-semibold cursor-pointer shrink-0 hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Düzenle
                  </button>
                )}
              </section>
            )}

            {/* Editorial Intro + Personal Progress Summary */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  @{profile.username} · Seviye {profile.level} · {profile.xp}/{profile.maxXp} XP ·{' '}
                  {profile.completedCount} tamamlanan kart
                </p>
                {editMode ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      maxLength={SITE_CONFIG_LIMITS.HERO_TITLE_MAX}
                      value={configDraft.heroTitle}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({ ...prev, heroTitle: e.target.value }))
                      }
                      aria-label="Ana başlık"
                      className="w-full px-3 py-2 rounded-xl border font-display text-2xl font-bold outline-none"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent)' }}
                    />
                    <textarea
                      rows={3}
                      maxLength={SITE_CONFIG_LIMITS.HERO_SUBTITLE_MAX}
                      value={configDraft.heroSubtitle}
                      onChange={(e) =>
                        setConfigDraft((prev) => ({ ...prev, heroSubtitle: e.target.value }))
                      }
                      aria-label="Alt açıklama"
                      className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
                    />
                  </div>
                ) : (
                  <>
                    <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.1] tracking-tight max-w-2xl">
                      {siteConfig.heroTitle}
                    </h1>
                    <p
                      className="text-sm sm:text-base leading-relaxed max-w-xl"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {siteConfig.heroSubtitle}
                    </p>
                  </>
                )}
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
                  const taglineText =
                    siteConfig.categoryTaglines[cat.name] || cat.tagline;
                  if (editMode) {
                    return (
                      <div
                        key={cat.name}
                        className="rounded-2xl border overflow-hidden flex flex-col"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--accent)',
                        }}
                      >
                        <CategoryBubbleVisual
                          category={cat.name}
                          accentTint={cat.accentTint}
                          theme={activeTheme}
                        />
                        <div className="p-4 space-y-2">
                          <h3 className="font-display text-base font-bold">{cat.name}</h3>
                          <textarea
                            rows={2}
                            maxLength={SITE_CONFIG_LIMITS.TAGLINE_MAX}
                            value={
                              configDraft.categoryTaglines[cat.name] ?? cat.tagline
                            }
                            onChange={(e) =>
                              setConfigDraft((prev) => ({
                                ...prev,
                                categoryTaglines: {
                                  ...prev.categoryTaglines,
                                  [cat.name]: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  }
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
                            {taglineText}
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
            communityCards={communityActivityCards}
            categoryTaglineOverride={siteConfig.categoryTaglines[selectedCategory]}
            cardOverrides={cardOverrides}
            canModerate={canMod}
            authUser={authUser}
            actorName={profile.username || authUser?.displayName || getRoleLabel(effectiveRole)}
            onSaveCategoryTagline={handleSaveCategoryTagline}
            onNotify={(msg) => showToast(msg)}
            onOpenSubmit={(cat) => {
              setRequestsInitCategory(cat);
              setRequestsInitView('submit');
              navigateTab('requests', 'overview');
            }}
            onToggleFavorite={handleToggleFavorite}
            onCompleteCard={handleCompleteCard}
            busyAction={busyAction}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            authUser={authUser}
            activeTheme={activeTheme}
            onSignIn={handleSignIn}
            authBusy={authBusy}
            onNotify={showToast}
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

        {activeTab === 'requests' && (
          <SubmissionsView
            authUser={authUser}
            profile={profile}
            effectiveRole={effectiveRole}
            approvedSubmissions={approvedSubmissions}
            savedCards={savedCards}
            initialCategory={requestsInitCategory}
            initialView={requestsInitView}
            onSignIn={handleSignIn}
            authBusy={authBusy}
            onToggleFavorite={handleToggleFavorite}
            onCompleteCard={handleCompleteCard}
            onNotify={showToast}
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
            onResetToDefaultTheme={handleResetToDefaultTheme}
            defaultTheme={siteConfig.defaultTheme}
            hasCustomTheme={authUser ? Boolean(profile.hasCustomTheme) : guestHasCustomTheme}
            isAdmin={isSiteAdmin}
            onSaveDefaultTheme={handleSaveDefaultTheme}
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

      {/* Quiet Editorial Footer (Center Column Desktop) */}
      <footer
        className="hidden md:block border-t mt-4"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="px-6 py-4 flex items-center justify-between text-xs gap-4"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>BOŞLUK · Yüksel Kaya · Oğuz Han Özgür · Atakan Avsever</span>
          <div className="flex items-center gap-5">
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
              onClick={() => navigateTab('about')}
              className="hover:underline cursor-pointer"
            >
              Hakkında & Kahve Desteği
            </button>
          </div>
        </div>
      </footer>
        </div>

        {/* Desktop Right Sticky Highlights Rail (X-Style) */}
        <aside
          aria-label="Öne Çıkanlar"
          className="hidden lg:flex w-[276px] xl:w-[300px] shrink-0 flex-col gap-4 sticky top-0 h-screen overflow-y-auto bosluk-scroll py-4 px-4 border-l backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 76%, transparent)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {/* Progress & XP Summary Card */}
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold">Seviye {profile.level}</span>
              <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {profile.xp}/{profile.maxXp} XP
              </span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${xpPercent}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 text-center">
              <div
                className="rounded-xl p-2"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <p className="font-mono-num text-sm font-bold">{profile.completedCount}</p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Tamamlanan
                </p>
              </div>
              <div
                className="rounded-xl p-2"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <p className="font-mono-num text-sm font-bold">{profile.streakDays} gün</p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Aktif Seri
                </p>
              </div>
            </div>
          </div>

          {/* Daily Wordle Quick Card */}
          <div
            className="rounded-2xl border p-4 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Günün Kelimesi</h3>
              <span className="text-[10px] font-mono-num" style={{ color: 'var(--accent)' }}>
                5 harf
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {wordleToday.playedToday
                ? 'Bugünkü kelimeyi oynadın! Yarın yeni kelimeyle devam et.'
                : 'Türkçe günlük kelime bulmacasını 6 denemede çöz ve serini koru.'}
            </p>
            <button
              type="button"
              onClick={() => navigateTab('wordle')}
              className="w-full min-h-[36px] rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: wordleToday.playedToday ? 'var(--bg-subtle)' : '#538d4e',
                color: wordleToday.playedToday ? 'var(--text-primary)' : '#ffffff',
              }}
            >
              {wordleToday.playedToday ? 'Sıralamayı Gör' : 'Hemen Oyna'}
            </button>
          </div>

          {/* Compact Journal / Ajanda Quick Card */}
          <div
            className="rounded-2xl border p-4 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <JournalMonogram className="w-7 h-7 shrink-0" color="var(--accent)" ornate />
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold leading-tight">Günlük & Ajanda</h3>
                <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  Temana özel dolma kalem defterin
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setChatOpen(false);
                navigateTab('journal', 'overview');
              }}
              className="w-full min-h-[36px] rounded-full text-xs font-semibold cursor-pointer border transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
              }}
            >
              Defterini Aç
            </button>
          </div>

          {/* Growing Library Compact Status */}
          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold">Büyüyen Kütüphane</span>
              <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                {syncMeta.totalCatalogSize} kart
              </span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {syncRunning && syncProgress
                ? `Taranıyor (${syncProgress.done}/${syncProgress.total})...`
                : '10 kategori her gün webden yeni içeriklerle otomatik güncellenir.'}
            </p>
            <button
              type="button"
              disabled={syncRunning}
              onClick={() => void handleManualDailySync()}
              className="w-full min-h-[34px] rounded-full border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className={`w-3 h-3 ${syncRunning ? 'animate-spin' : ''}`} />
              {syncRunning ? 'Taranıyor...' : "Web'de Tara"}
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile X-Style Slide-In Account Drawer */}
      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex bg-black/55 backdrop-blur-[2px]"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            aria-label="Hesap Menüsü"
            className="w-[78%] max-w-[300px] h-full border-r flex flex-col justify-between p-5 shadow-2xl overflow-y-auto bosluk-scroll"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              {/* Profile Header */}
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div
                    className="w-11 h-11 rounded-full font-display text-base font-bold flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {(profile.username || 'B').slice(0, 1).toLocaleUpperCase('tr-TR')}
                  </div>
                  <button
                    type="button"
                    aria-label="Menüyü kapat"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div>
                  <p className="font-display text-base font-bold leading-tight">
                    {profile.username}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    @{profile.username.toLowerCase().replace(/\s+/g, '')} · Seviye {profile.level}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <span>
                    <strong className="font-mono-num">{profile.completedCount}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>Tamamlanan</span>
                  </span>
                  <span>
                    <strong className="font-mono-num">{profile.streakDays}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>Gün Seri</span>
                  </span>
                </div>
              </div>

              <div className="border-t" style={{ borderColor: 'var(--border-hairline)' }} />

              {/* X-Style Drawer Navigation Links */}
              <div className="space-y-1">
                {(
                  [
                    {
                      label: 'Günlük & Ajanda',
                      Icon: ({ className }: { className?: string }) => (
                        <JournalMonogram className={className} color="var(--accent)" ornate />
                      ),
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('journal', 'overview');
                      },
                    },
                    {
                      label: 'Profilim',
                      Icon: UserIcon,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('profile', 'overview');
                      },
                    },
                    {
                      label: 'Koleksiyon & Favoriler',
                      Icon: Bookmark,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('profile', 'collection');
                      },
                    },
                    {
                      label: 'Rozetler',
                      Icon: Award,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('badges');
                      },
                    },
                    {
                      label: canMod ? 'İstekler & Yönetim' : 'Eser / İstek Gönder',
                      meta: canMod && pendingModCount > 0 ? `${pendingModCount} bekleyen` : undefined,
                      Icon: PlusCircle,
                      onClick: () => {
                        setChatOpen(false);
                        setRequestsInitView(canMod && pendingModCount > 0 ? 'moderate' : 'feed');
                        navigateTab('requests', 'overview');
                      },
                    },
                    {
                      label: 'Günlük Bildirimler',
                      Icon: BellRing,
                      onClick: () => setReminderModalOpen(true),
                    },
                    {
                      label: 'Hakkında & Destek',
                      Icon: Info,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('about');
                      },
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      item.onClick();
                    }}
                    className="w-full min-h-[44px] px-2.5 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold cursor-pointer transition-colors"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <span className="flex items-center gap-3.5">
                      <item.Icon className="w-5 h-5 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {'meta' in item && item.meta && (
                      <span className="text-[11px] font-medium truncate max-w-[92px]" style={{ color: 'var(--text-muted)' }}>
                        {item.meta}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom Auth Action */}
            <div className="pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              {authUser ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    void handleSignOut();
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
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
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    void handleSignIn();
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Compass className="w-4 h-4" />
                  Google ile Giriş Yap
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Mobile X-Style Floating Action Button ("Beni Şaşırt") */}
      {!chatOpen && (
        <button
          type="button"
          aria-label="Beni Şaşırt - Rastgele kart çek"
          onClick={() => openSurprise()}
          className="md:hidden fixed bottom-[4.75rem] right-4 z-30 w-13 h-13 rounded-full shadow-xl flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
            boxShadow: 'var(--chat-btn-shadow, 0 10px 26px -6px rgba(0,0,0,0.4))',
          }}
        >
          <Dice5 className="w-6 h-6" />
        </button>
      )}

      {/* Mobile X-Style Fixed Bottom Navigation Bar (5 Clean Familiar Icons) */}
      <nav
        aria-label="Mobil Gezinme"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 94%, transparent)',
          borderColor: 'var(--border-hairline)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="grid grid-cols-5 h-14">
          {(
            [
              {
                id: 'explore',
                label: 'Keşfet',
                Icon: Home,
                active: activeTab === 'explore' && !chatOpen,
                onClick: () => {
                  setChatOpen(false);
                  navigateTab('explore', 'overview');
                },
              },
              {
                id: 'wordle',
                label: 'Kelime',
                Icon: Grid3X3,
                active: activeTab === 'wordle' && !chatOpen,
                onClick: () => {
                  setChatOpen(false);
                  navigateTab('wordle', 'overview');
                },
              },
              {
                id: 'badges',
                label: 'Rozetler',
                Icon: Award,
                active: activeTab === 'badges' && !chatOpen,
                onClick: () => {
                  setChatOpen(false);
                  navigateTab('badges', 'overview');
                },
              },
              {
                id: 'chat',
                label: 'Mesajlar',
                Icon: Mail,
                active: chatOpen,
                badge: chatBadgeCount,
                onClick: () => setChatOpen((prev) => !prev),
              },
              {
                id: 'profile',
                label: 'Profil',
                Icon: UserIcon,
                active: activeTab === 'profile' && !chatOpen,
                onClick: () => {
                  setChatOpen(false);
                  navigateTab('profile', 'overview');
                },
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-current={item.active ? 'page' : undefined}
              onClick={item.onClick}
              className="relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              style={{ color: item.active ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              <span className="relative inline-flex items-center justify-center">
                <item.Icon
                  className="w-[22px] h-[22px]"
                  strokeWidth={item.active ? 2.4 : 1.85}
                />
                {'badge' in item && item.badge > 0 && !item.active && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold font-mono-num flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="sr-only">{item.label}</span>
              {item.active && (
                <span
                  aria-hidden="true"
                  className="w-1 h-1 rounded-full mt-0.5"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
            </button>
          ))}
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

      {/* Global Community & Private PM Chat Widget (Desktop Bottom-Right / Mobile Bottom Bar) */}
      <CommunityChatWidget
        authUser={authUser}
        profile={profile}
        onSignIn={handleSignIn}
        authBusy={authBusy}
        isOpen={chatOpen}
        onOpenChange={setChatOpen}
        onNotificationCountChange={setChatBadgeCount}
        canModerate={canMod}
        chatClearMinutes={siteConfig.chatClearMinutes}
        onSaveChatClearMinutes={handleSaveChatClearMinutes}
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
