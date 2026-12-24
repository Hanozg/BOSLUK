import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  BellRing,
  Bookmark,
  Check,
  Coffee,
  Compass,
  Dice5,
  Droplets,
  Edit3,
  Globe,
  Grid3X3,
  Home,
  Info,
  LogOut,
  Mail,
  Megaphone,
  MessageSquareText,
  PlusCircle,
  RefreshCw,
  Shuffle,
  Sprout,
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
  addRadioTrack,
  deleteRadioTrack,
  reorderRadioTracks,
  saveRadioSettings,
  subscribeRadioSettings,
  subscribeRadioTracks,
} from './services/radioService';
import {
  GROVE_SPECIES_MAP,
  GROVE_WATER_BASE_XP,
  getGroveProgressPercent,
  getTreeXpMultiplier,
} from './data/groveCatalog';
import {
  adminUpdateTemaClaimStatus,
  computeNextGroveState,
  loadGuestGroveTree,
  persistGroveProgress,
  plantGroveTree,
  requestTemaSaplingClaim,
  saveGuestGroveTree,
  subscribeMyGroveTree,
  subscribePublicGrove,
  updateGroveNickname,
} from './services/groveService';
import {
  addGratitudeJarNote,
  addGuestGratitudeJarNote,
  awardProfileBonusXp,
  createEmptyWeeklyChallenge,
  deleteGratitudeJarNote,
  deleteGuestGratitudeJarNote,
  loadGuestCampfireAnswers,
  loadGuestDailyGuessResult,
  loadGuestFocusSessions,
  loadGuestGratitudeJar,
  loadGuestWeeklyChallenges,
  recordFocusSession,
  saveDailyGuessResult,
  saveGuestCampfireAnswer,
  saveGuestDailyGuessResult,
  saveGuestFocusSession,
  saveGuestWeeklyChallenge,
  submitCampfireAnswer,
  subscribeCampfireAnswers,
  subscribeCampfireQuestions,
  subscribeDailyGuessQuestions,
  subscribeDailyGuessResult,
  subscribeFocusSessions,
  subscribeGratitudeJar,
  subscribeWeeklyChallenges,
  toggleCampfireReaction,
  upsertWeeklyChallenge,
} from './services/ritualsService';
import {
  BADGE_DEFINITIONS,
  DEFAULT_RADIO_SETTINGS,
  DEFAULT_SITE_CONFIG,
  DURATION_OPTIONS,
  SITE_CONFIG_LIMITS,
  THEME_OPTIONS,
  getBadgeProgress,
  type ActivityCard,
  type BadgeDefinition,
  type CampfireAnswerRecord,
  type CampfireQuestionRecord,
  type CampfireReactionType,
  type CardOverrideRecord,
  type CategoryName,
  type ContentSubmissionRecord,
  type DailyGuessQuestionRecord,
  type DailyGuessResultRecord,
  type DurationFilter,
  type FocusModeType,
  type FocusSessionRecord,
  type GratitudeJarNoteRecord,
  type GrovePublicRecord,
  type GroveSpeciesId,
  type GroveTreeData,
  type GroveXpSource,
  type RadioSettingsData,
  type RadioTrackRecord,
  type SavedCardRecord,
  type SiteConfigData,
  type StaffRoleType,
  type ThemeName,
  type UserProfileData,
  type WeeklyChallengeRecord,
} from './types/bosluk';
import { getIsoWeekKey, getTodayIso } from './utils/date';
import { applyBonusXpProgress, applyCardCompletionProgress } from './utils/progress';
import { AboutView } from './components/AboutView';
import { BadgeUnlockModal } from './components/BadgeUnlockModal';
import { BadgesView } from './components/BadgesView';
import { CampfireCard } from './components/CampfireCard';
import { CategoryBubbleVisual } from './components/CategoryBubbleVisual';
import { CategoryExplorer } from './components/CategoryExplorer';
import { CommunityChatWidget } from './components/CommunityChatWidget';
import { DailyReminderModal } from './components/DailyReminderPanel';
import { FlipCard } from './components/FlipCard';
import { FloatingFocusBrewBadge, useFocusBrewController } from './components/FocusBrewView';
import { ForumView } from './components/ForumView';
import { GamesHubView, type GameSubTab } from './components/GamesHubView';
import { GroveTreeArtwork } from './components/GroveTreeArtwork';
import { GroveView } from './components/GroveView';
import { JournalMonogram } from './components/JournalMonogram';
import { JournalView } from './components/JournalView';
import { LoFiRadioBar, useLoFiRadioController } from './components/LoFiRadioPlayer';
import { ProfileView } from './components/ProfileView';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { SubmissionsView } from './components/SubmissionsView';

type AppTab = 'explore' | 'games' | 'grove' | 'journal' | 'forum' | 'badges' | 'requests' | 'profile' | 'about';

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
      if (param === 'wordle') return 'games';
      if (param === 'games' || param === 'grove' || param === 'journal' || param === 'forum' || param === 'badges' || param === 'profile' || param === 'about') {
        return param;
      }
    }
    return 'explore';
  });
  const [gamesSubTab, setGamesSubTab] = useState<GameSubTab>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param === 'wordle') return 'wordle';
    }
    return 'focus';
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
  const [requestsInitView, setRequestsInitView] = useState<'feed' | 'submit' | 'moderate' | 'roles' | 'radio' | 'tema' | 'rituals'>('feed');

  // Global Site-Wide Audio-Only MP3 Lo-Fi Radio State (synced live via onSnapshot)
  const [radioSettings, setRadioSettings] = useState<RadioSettingsData>(() => ({
    ...DEFAULT_RADIO_SETTINGS,
  }));
  const [radioTracks, setRadioTracks] = useState<RadioTrackRecord[]>([]);

  // Boşluk Korusu (1-Year Personal Tree Mini-Game) State
  const [groveTree, setGroveTree] = useState<GroveTreeData | null>(() => loadGuestGroveTree());
  const [publicGrove, setPublicGrove] = useState<GrovePublicRecord[]>([]);
  const [groveBusy, setGroveBusy] = useState(false);
  const groveTreeRef = useRef<GroveTreeData | null>(groveTree);
  groveTreeRef.current = groveTree;
  const journalAwardedDatesRef = useRef<Set<string>>(new Set());

  // 6 Mini-Games & Daily Rituals State
  const todayIsoKey = getTodayIso();
  const currentWeekKey = getIsoWeekKey();
  const [focusSessions, setFocusSessions] = useState<FocusSessionRecord[]>(() => loadGuestFocusSessions());
  const [dailyGuessQuestions, setDailyGuessQuestions] = useState<DailyGuessQuestionRecord[]>([]);
  const [todayGuessResult, setTodayGuessResult] = useState<DailyGuessResultRecord | null>(() =>
    loadGuestDailyGuessResult(todayIsoKey)
  );
  const [jarNotes, setJarNotes] = useState<GratitudeJarNoteRecord[]>(() => loadGuestGratitudeJar());
  const [weeklyChallengesMap, setWeeklyChallengesMap] = useState<Record<string, WeeklyChallengeRecord>>(() =>
    loadGuestWeeklyChallenges()
  );
  const [campfireQuestions, setCampfireQuestions] = useState<CampfireQuestionRecord[]>([]);
  const [campfireAnswers, setCampfireAnswers] = useState<CampfireAnswerRecord[]>(() =>
    loadGuestCampfireAnswers(todayIsoKey)
  );
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const weeklyChallengesRef = useRef(weeklyChallengesMap);
  weeklyChallengesRef.current = weeklyChallengesMap;
  const currentWeeklyChallenge =
    weeklyChallengesMap[currentWeekKey] || createEmptyWeeklyChallenge(currentWeekKey);
  const weeklyBonusCount = Object.values(weeklyChallengesMap).filter((w) => w.bonusClaimed).length;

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

  // Single root HTML5 <audio> engine shared across desktop rail and mobile floating bar
  const radio = useLoFiRadioController(radioSettings, radioTracks, showToast);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Public daily prompt & 3-clue question listeners (safe for guests & members)
  useEffect(() => {
    const unsubCampQ = subscribeCampfireQuestions(setCampfireQuestions);
    const unsubGuessQ = subscribeDailyGuessQuestions(setDailyGuessQuestions);
    const unsubCampA = subscribeCampfireAnswers(todayIsoKey, (remote) => {
      setCampfireAnswers(remote);
    });
    return () => {
      unsubCampQ();
      unsubGuessQ();
      unsubCampA();
    };
  }, [todayIsoKey]);

  // Per-user ritual listeners (Firestore for signed-in users, localStorage for guests)
  useEffect(() => {
    if (!authUser) {
      setFocusSessions(loadGuestFocusSessions());
      setTodayGuessResult(loadGuestDailyGuessResult(todayIsoKey));
      setJarNotes(loadGuestGratitudeJar());
      setWeeklyChallengesMap(loadGuestWeeklyChallenges());
      return;
    }
    const uid = authUser.uid;
    const unsubFocus = subscribeFocusSessions(uid, setFocusSessions);
    const unsubGuess = subscribeDailyGuessResult(uid, todayIsoKey, setTodayGuessResult);
    const unsubJar = subscribeGratitudeJar(uid, setJarNotes);
    const unsubWeekly = subscribeWeeklyChallenges(uid, setWeeklyChallengesMap);
    return () => {
      unsubFocus();
      unsubGuess();
      unsubJar();
      unsubWeekly();
    };
  }, [authUser, todayIsoKey]);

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
    const unsubRadioSettings = subscribeRadioSettings(setRadioSettings);
    const unsubRadioTracks = subscribeRadioTracks(setRadioTracks);
    const unsubPublicGrove = subscribePublicGrove(setPublicGrove);
    return () => {
      unsubConfig();
      unsubApproved();
      unsubOverrides();
      unsubRadioSettings();
      unsubRadioTracks();
      unsubPublicGrove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to signed-in user's private Boşluk Korusu tree (or guest localStorage tree)
  useEffect(() => {
    if (!authUser) {
      setGroveTree(loadGuestGroveTree());
      return;
    }
    return subscribeMyGroveTree(authUser.uid, setGroveTree);
  }, [authUser]);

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

  const handleToggleRadioEnabled = async (enabled: boolean) => {
    if (!authUser || !isSiteAdmin) {
      showToast('Radyo ayarlarını yalnızca adminler değiştirebilir.');
      return;
    }
    try {
      await saveRadioSettings({
        enabled,
        activeTrackId: radioSettings.activeTrackId || radioTracks[0]?.trackId || '',
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
      });
      showToast(enabled ? 'Lo-Fi Radyo tüm site için açıldı.' : 'Lo-Fi Radyo kapatıldı.');
    } catch {
      showToast('Radyo durumu kaydedilemedi. Yetkini kontrol et.');
    }
  };

  const handleSelectActiveRadioTrack = async (trackId: string) => {
    if (!authUser || !isSiteAdmin) {
      showToast('Aktif parçayı yalnızca adminler seçebilir.');
      return;
    }
    try {
      await saveRadioSettings({
        enabled: radioSettings.enabled,
        activeTrackId: trackId,
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
      });
      showToast('Aktif Lo-Fi radyo parçası güncellendi.');
    } catch {
      showToast('Aktif parça kaydedilemedi. Yetkini kontrol et.');
    }
  };

  const handleAddRadioTrack = async (payload: {
    title: string;
    audioUrl: string;
    storagePath: string;
  }) => {
    if (!authUser || !isSiteAdmin) {
      showToast('Parça ekleme yetkisi yalnızca adminlere aittir.');
      return;
    }
    const maxOrder = radioTracks.reduce((max, t) => Math.max(max, t.order), -1);
    const actorName = profile.username || authUser.displayName || getRoleLabel(effectiveRole);
    const newId = await addRadioTrack({
      title: payload.title,
      audioUrl: payload.audioUrl,
      storagePath: payload.storagePath,
      order: maxOrder + 1,
      actorUid: authUser.uid,
      actorName,
    });
    if (!radioSettings.activeTrackId || radioTracks.length === 0) {
      await saveRadioSettings({
        enabled: radioSettings.enabled,
        activeTrackId: newId,
        actorUid: authUser.uid,
        actorName,
      });
    }
    showToast(`"${payload.title}" radyo listesine eklendi.`);
  };

  const handleReorderRadioTracks = async (orderedTracks: RadioTrackRecord[]) => {
    if (!authUser || !isSiteAdmin) {
      showToast('Sıralama yetkisi yalnızca adminlere aittir.');
      return;
    }
    try {
      await reorderRadioTracks({
        orderedTracks,
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
      });
      showToast('Çalma listesi sıralaması güncellendi.');
    } catch {
      showToast('Sıralama kaydedilemedi. Yetkini kontrol et.');
    }
  };

  const handleDeleteRadioTrack = async (trackId: string, storagePath?: string) => {
    if (!authUser || !isSiteAdmin) {
      showToast('Parça silme yetkisi yalnızca adminlere aittir.');
      return;
    }
    try {
      await deleteRadioTrack(trackId, storagePath);
      if (radioSettings.activeTrackId === trackId) {
        const nextTrack = radioTracks.find((t) => t.trackId !== trackId);
        await saveRadioSettings({
          enabled: radioSettings.enabled,
          activeTrackId: nextTrack?.trackId || '',
          actorUid: authUser.uid,
          actorName: profile.username || authUser.displayName || getRoleLabel(effectiveRole),
        });
      }
      showToast('Parça radyo listesinden silindi.');
    } catch {
      showToast('Parça silinemedi. Yetkini kontrol et.');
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
        if (data.tab === 'wordle') {
          setGamesSubTab('wordle');
          setActiveTab('games');
        } else {
          setActiveTab('explore');
        }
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
          if (tab === 'wordle') {
            setGamesSubTab('wordle');
            setActiveTab('games');
          } else {
            setActiveTab('explore');
          }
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

      // Feed Boşluk Korusu tree with matching category XP multiplier
      const treeSource: GroveXpSource = card.duration === 'Tüm Gün!' ? 'calm' : card.category;
      void grantTreeXp(treeSource, 10, `${card.category} kartı tamamlandı`);

      // Track weekly challenge goal for Kitap or Dizi card completion
      if (card.category === 'Kitap' || card.category === 'Dizi') {
        void bumpWeeklyGoal('cardsDone');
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

  // Central Boşluk Korusu XP & badge checker
  const grantTreeXp = useCallback(
    async (source: GroveXpSource, baseXp: number, label: string, silentIfMissing = true) => {
      const current = groveTreeRef.current;
      if (!current) {
        if (!silentIfMissing) {
          showToast('Önce Koruluk sekmesinden ilk tohumunu ek.');
        }
        return;
      }

      const prevUnlocked = new Set(
        BADGE_DEFINITIONS.filter((b) => getBadgeProgress(b, profile, savedCards, current).unlocked).map(
          (b) => b.id
        )
      );

      const res = computeNextGroveState({ current, source, baseXp, label });
      if (res.alreadyWateredToday) {
        showToast('Ağacın bugün zaten sulandı.');
        return;
      }

      setGroveTree(res.next);
      groveTreeRef.current = res.next;

      try {
        if (authUser) {
          await persistGroveProgress({
            uid: authUser.uid,
            ownerName: profile.username || authUser.displayName || 'Koruluk Dostu',
            next: res.next,
          });
        } else {
          saveGuestGroveTree(res.next);
        }

        const spName = GROVE_SPECIES_MAP[res.next.speciesId].name;
        const treeLabel = res.next.nickname || `${spName}'n`;
        const multText = res.multiplier > 1 ? ` (${res.multiplier}×)` : '';
        const newBadges = BADGE_DEFINITIONS.filter(
          (b) => !prevUnlocked.has(b.id) && getBadgeProgress(b, profile, savedCards, res.next).unlocked
        );
        if (newBadges.length > 0) {
          setUnlockedBadges((prev) => [...prev, ...newBadges]);
          showToast(
            `${label} · ${treeLabel} +${res.xpEarned} XP büyüdü${multText}! Yeni rozet: ${newBadges.map((b) => b.name).join(', ')}`
          );
        } else if (source === 'water') {
          showToast(`${treeLabel} sulandı · +${res.xpEarned} XP büyüdü${multText}!`);
        } else {
          showToast(`${label} · ${treeLabel} +${res.xpEarned} XP büyüdü${multText}!`);
        }
      } catch {
        setGroveTree(current);
        groveTreeRef.current = current;
        showToast('Ağaç ilerlemesi kaydedilemedi. Lütfen tekrar dene.');
      }
    },
    [authUser, profile, savedCards, showToast]
  );

  const handlePlantTree = async (speciesId: GroveSpeciesId, nickname: string) => {
    setGroveBusy(true);
    try {
      if (authUser) {
        const planted = await plantGroveTree({
          uid: authUser.uid,
          ownerName: profile.username || authUser.displayName || 'Koruluk Dostu',
          speciesId,
          nickname,
        });
        setGroveTree(planted);
        groveTreeRef.current = planted;
      } else {
        const planted: GroveTreeData = {
          speciesId,
          nickname: nickname.trim(),
          plantedAtMs: Date.now(),
          totalXp: 0,
          stage: 1,
          lastWateredDate: '',
          streakDays: 0,
          bonusTaskCount: 0,
          status: 'active',
          temaEligible: false,
          temaClaimStatus: 'none',
          logs: [
            {
              date: getTodayIso(),
              source: 'plant',
              xp: 0,
              message: nickname.trim()
                ? `"${nickname.trim()}" toprağa emanet edildi.`
                : 'İlk tohum toprağa emanet edildi.',
            },
          ],
          updatedAtMs: Date.now(),
        };
        saveGuestGroveTree(planted);
        setGroveTree(planted);
        groveTreeRef.current = planted;
      }
      showToast(`${GROVE_SPECIES_MAP[speciesId].name} tohumun toprağa emanet edildi!`);
    } catch {
      showToast('Tohum ekilemedi. Lütfen tekrar dene.');
    } finally {
      setGroveBusy(false);
    }
  };

  const handleWaterTree = async () => {
    if (groveBusy) return;
    setGroveBusy(true);
    try {
      await grantTreeXp('water', GROVE_WATER_BASE_XP, 'Günlük sulama', false);
    } finally {
      setGroveBusy(false);
    }
  };

  const handleRenameTree = async (nickname: string) => {
    const current = groveTreeRef.current;
    if (!current) return;
    setGroveBusy(true);
    try {
      const next = { ...current, nickname, updatedAtMs: Date.now() };
      setGroveTree(next);
      groveTreeRef.current = next;
      if (authUser) {
        await updateGroveNickname({
          uid: authUser.uid,
          ownerName: profile.username || authUser.displayName || 'Koruluk Dostu',
          nickname,
        });
      } else {
        saveGuestGroveTree(next);
      }
      showToast('Ağacının ismi güncellendi.');
    } catch {
      setGroveTree(current);
      groveTreeRef.current = current;
      showToast('İsim güncellenemedi.');
    } finally {
      setGroveBusy(false);
    }
  };

  const handleRequestTemaClaim = async () => {
    const current = groveTreeRef.current;
    if (!current || !authUser) return;
    setGroveBusy(true);
    try {
      await requestTemaSaplingClaim({ uid: authUser.uid, current });
      setGroveTree({ ...current, temaEligible: true, temaClaimStatus: 'pending' });
      showToast('TEMA fidan bağışı talebin oluşturuldu! Ekibimiz en kısa sürede inceleyecek.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fidan talebi oluşturulamadı.');
    } finally {
      setGroveBusy(false);
    }
  };

  const handleAdminUpdateTemaClaim = async (params: {
    targetUid: string;
    status: 'pending' | 'donated';
    note: string;
  }) => {
    await adminUpdateTemaClaimStatus(params);
  };

  const handleJournalSavedForGrove = useCallback(
    (dateKey: string) => {
      const today = getTodayIso();
      if (journalAwardedDatesRef.current.has(`${today}:${dateKey}`)) return;
      const alreadyLoggedToday = groveTreeRef.current?.logs.some(
        (log) => log.date === today && log.source === 'journal'
      );
      if (alreadyLoggedToday) {
        journalAwardedDatesRef.current.add(`${today}:${dateKey}`);
        return;
      }
      journalAwardedDatesRef.current.add(`${today}:${dateKey}`);
      void grantTreeXp('journal', 10, 'Günlük sayfası yazıldı');
    },
    [grantTreeXp]
  );

  const handleWordleFinishedForGrove = useCallback(
    (won: boolean) => {
      void grantTreeXp('wordle', won ? 10 : 6, won ? 'Günün Kelimesi çözüldü' : 'Günün Kelimesi oynandı');
    },
    [grantTreeXp]
  );

  // ==========================================
  // Central Bonus XP & Weekly Challenge Helpers (6 Mini-Games & Rituals)
  // ==========================================
  const bumpWeeklyGoal = useCallback(
    async (field: 'cardsDone' | 'jarDays' | 'focusDone') => {
      const existing = weeklyChallengesRef.current[currentWeekKey] || createEmptyWeeklyChallenge(currentWeekKey);
      const maxVal = field === 'jarDays' ? 7 : 100;
      const next: WeeklyChallengeRecord = {
        ...existing,
        weekKey: currentWeekKey,
        [field]: Math.min(maxVal, (existing[field] || 0) + 1),
        updatedAtMs: Date.now(),
      };
      setWeeklyChallengesMap((prev) => ({ ...prev, [currentWeekKey]: next }));
      if (authUser) {
        try {
          await upsertWeeklyChallenge(authUser.uid, next);
        } catch {
          saveGuestWeeklyChallenge(next);
        }
      } else {
        saveGuestWeeklyChallenge(next);
      }
    },
    [authUser, currentWeekKey]
  );

  const awardBonusXp = useCallback(
    async (xpEarned: number, label: string, groveSource: GroveXpSource = 'calm', groveBaseXp = 8) => {
      if (xpEarned <= 0) return;
      const outcome = applyBonusXpProgress(profileRef.current, xpEarned);
      setProfile(outcome.nextProfile);

      if (authUser) {
        try {
          await awardProfileBonusXp(authUser.uid, outcome.nextProfile);
        } catch {
          saveGuestProfile(outcome.nextProfile);
        }
      } else {
        saveGuestProfile(outcome.nextProfile);
      }

      if (outcome.leveledUp) {
        showToast(`+${outcome.xpEarned} XP · ${label} · Seviye ${outcome.nextProfile.level} oldun!`);
      } else {
        showToast(`+${outcome.xpEarned} XP · ${label}`);
      }

      if (groveBaseXp > 0) {
        void grantTreeXp(groveSource, groveBaseXp, label);
      }
    },
    [authUser, grantTreeXp, showToast]
  );

  const handleCompleteFocusSession = useCallback(
    async (params: { mode: FocusModeType; durationMinutes: number; xpEarned: number }) => {
      if (authUser) {
        try {
          await recordFocusSession(authUser.uid, { ...params, dateKey: todayIsoKey });
        } catch {
          const fallback: FocusSessionRecord = {
            sessionId: `foc_${Date.now()}`,
            dateKey: todayIsoKey,
            ...params,
            createdAtMs: Date.now(),
          };
          setFocusSessions(saveGuestFocusSession(fallback));
        }
      } else {
        const guestRec: FocusSessionRecord = {
          sessionId: `foc_${Date.now()}`,
          dateKey: todayIsoKey,
          ...params,
          createdAtMs: Date.now(),
        };
        setFocusSessions(saveGuestFocusSession(guestRec));
      }
      await awardBonusXp(params.xpEarned, 'Odak Modu tamamlandı', 'calm', 12);
      await bumpWeeklyGoal('focusDone');
    },
    [authUser, todayIsoKey, awardBonusXp, bumpWeeklyGoal]
  );

  // Root-level persistent Focus Brew timer controller (countdown + nostalgic tick across all tabs)
  const focusBrew = useFocusBrewController(handleCompleteFocusSession);

  const handleMemoryRoundComplete = useCallback(
    async (params: { xpEarned: number; label: string }) => {
      await awardBonusXp(params.xpEarned, params.label, 'calm', params.xpEarned >= 20 ? 10 : 5);
    },
    [awardBonusXp]
  );

  const handleFinishGuessDay = useCallback(
    async (result: Omit<DailyGuessResultRecord, 'createdAtMs'>) => {
      const full: DailyGuessResultRecord = { ...result, createdAtMs: Date.now() };
      setTodayGuessResult(full);
      if (authUser) {
        try {
          await saveDailyGuessResult(authUser.uid, result);
        } catch {
          saveGuestDailyGuessResult(full);
        }
      } else {
        saveGuestDailyGuessResult(full);
      }
      if (result.won && result.xpEarned > 0) {
        await awardBonusXp(result.xpEarned, '3 İpucunda Bil doğru tahmin', 'calm', 10);
      } else {
        showToast('Bugünkü deneme kaydedildi. Yarın yeni bir eser seni bekliyor.');
      }
    },
    [authUser, awardBonusXp, showToast]
  );

  const handleAddJarNote = useCallback(
    async (text: string) => {
      const firstToday = !jarNotes.some((n) => n.dateKey === todayIsoKey);
      if (authUser) {
        try {
          await addGratitudeJarNote(authUser.uid, text, todayIsoKey);
        } catch {
          const res = addGuestGratitudeJarNote(text, todayIsoKey);
          setJarNotes(res.notes);
        }
      } else {
        const res = addGuestGratitudeJarNote(text, todayIsoKey);
        setJarNotes(res.notes);
      }
      if (firstToday) {
        await awardBonusXp(10, 'Mutluluk Kavanozu günlük notu', 'calm', 8);
        await bumpWeeklyGoal('jarDays');
      } else {
        showToast('Notun Mutluluk Kavanozu’na eklendi.');
      }
    },
    [authUser, jarNotes, todayIsoKey, awardBonusXp, bumpWeeklyGoal, showToast]
  );

  const handleDeleteJarNote = useCallback(
    async (noteId: string) => {
      if (authUser) {
        try {
          await deleteGratitudeJarNote(authUser.uid, noteId);
        } catch {
          setJarNotes(deleteGuestGratitudeJarNote(noteId));
        }
      } else {
        setJarNotes(deleteGuestGratitudeJarNote(noteId));
      }
    },
    [authUser]
  );

  const handleSubmitCampfireAnswer = useCallback(
    async (text: string) => {
      const uid = authUser?.uid || 'guest_local';
      const authorName = profileRef.current.username || authUser?.displayName || 'Gezgin';
      const optimistic: CampfireAnswerRecord = {
        uid,
        authorName,
        dateKey: todayIsoKey,
        text,
        reactions: { tea: 0, leaf: 0, fire: 0 },
        createdAtMs: Date.now(),
      };
      if (authUser) {
        try {
          await submitCampfireAnswer(authUser.uid, authorName, todayIsoKey, text);
        } catch {
          setCampfireAnswers(saveGuestCampfireAnswer(todayIsoKey, optimistic));
        }
      } else {
        setCampfireAnswers(saveGuestCampfireAnswer(todayIsoKey, optimistic));
      }
      await awardBonusXp(10, 'Gece Lambası günlük cevabı', 'calm', 8);
    },
    [authUser, todayIsoKey, awardBonusXp]
  );

  const handleCampfireReact = useCallback(
    async (targetUid: string, reaction: CampfireReactionType, delta: 1 | -1) => {
      setCampfireAnswers((prev) =>
        prev.map((a) =>
          a.uid === targetUid
            ? {
                ...a,
                reactions: {
                  ...a.reactions,
                  [reaction]: Math.max(0, (a.reactions[reaction] || 0) + delta),
                },
              }
            : a
        )
      );
      if (authUser) {
        try {
          await toggleCampfireReaction(todayIsoKey, targetUid, reaction, delta);
        } catch {
          // keep graceful optimistic state
        }
      }
    },
    [authUser, todayIsoKey]
  );

  const handleClaimWeeklyBonus = useCallback(async () => {
    const existing = weeklyChallengesRef.current[currentWeekKey] || createEmptyWeeklyChallenge(currentWeekKey);
    if (existing.bonusClaimed) return;
    if (existing.cardsDone < 1 || existing.jarDays < 2 || existing.focusDone < 1) return;

    const prevBadge = BADGE_DEFINITIONS.find((b) => b.id === 'haftanin_ritmi');
    const wasUnlocked = prevBadge
      ? getBadgeProgress(prevBadge, profileRef.current, savedCards, groveTreeRef.current, weeklyBonusCount).unlocked
      : false;

    const next: WeeklyChallengeRecord = {
      ...existing,
      bonusClaimed: true,
      updatedAtMs: Date.now(),
    };
    setWeeklyChallengesMap((prev) => ({ ...prev, [currentWeekKey]: next }));
    if (authUser) {
      try {
        await upsertWeeklyChallenge(authUser.uid, next);
      } catch {
        saveGuestWeeklyChallenge(next);
      }
    } else {
      saveGuestWeeklyChallenge(next);
    }

    await awardBonusXp(50, 'Haftalık Mini Meydan Okuma tamamlandı', 'calm', 25);

    if (prevBadge && !wasUnlocked) {
      setUnlockedBadges((prev) => [...prev, prevBadge]);
    }
  }, [authUser, currentWeekKey, savedCards, weeklyBonusCount, awardBonusXp]);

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
    tab: AppTab | 'wordle',
    subTab: 'overview' | 'collection' | 'settings' = 'overview'
  ) => {
    if (tab === 'wordle') {
      setGamesSubTab('wordle');
      setActiveTab('games');
      setSelectedCategory(null);
      return;
    }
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
      className="relative min-h-screen flex flex-col pb-32 md:pb-0"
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
                    id: 'games',
                    label: 'Oyunlar',
                    Icon: Coffee,
                    active: activeTab === 'games' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('games', 'overview');
                    },
                  },
                  {
                    id: 'grove',
                    label: 'Koruluk',
                    Icon: Sprout,
                    active: activeTab === 'grove' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('grove', 'overview');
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
                    id: 'forum',
                    label: 'Forum',
                    Icon: MessageSquareText,
                    active: activeTab === 'forum' && !chatOpen,
                    badge: 0,
                    onClick: () => {
                      setChatOpen(false);
                      navigateTab('forum', 'overview');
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

            {/* Primary X-Style Action Button (Always ignores duration filter for true surprise) */}
            <button
              type="button"
              onClick={() => openSurprise('Fark Etmez')}
              title="Beni Şaşırt — süreden bağımsız rastgele aktivite"
              aria-label="Beni Şaşırt - süreden bağımsız tamamen sürpriz aktivite öner"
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

            {/* Left-Rail ODAK Mini Brewing Indicator (anchored below Beni Şaşırt — zero card overlap) */}
            {!(activeTab === 'games' && gamesSubTab === 'focus') && (
              <FloatingFocusBrewBadge
                controller={focusBrew}
                variant="rail"
                onOpenFocusTab={() => {
                  setChatOpen(false);
                  setGamesSubTab('focus');
                  setActiveTab('games');
                  setSelectedCategory(null);
                }}
              />
            )}
          </div>

          {/* Bottom Pinned Account Card (Spacious Layout Without Truncated XP) */}
          <div
            className="pt-3 border-t flex items-center justify-center xl:justify-between gap-2"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={() => navigateTab('profile', 'overview')}
              className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer text-left"
              title={`${profile.username} · Seviye ${profile.level} · ${profile.xp} XP`}
            >
              <div
                className="w-8 h-8 rounded-full font-display text-xs font-bold flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {(profile.username || 'B').slice(0, 1).toLocaleUpperCase('tr-TR')}
              </div>
              <div className="hidden xl:block min-w-0 flex-1">
                <p className="text-xs font-bold leading-tight truncate">{profile.username}</p>
                <p className="text-[11px] font-mono-num leading-tight mt-0.5 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  Seviye {profile.level} · {profile.xp} XP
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
                  : activeTab === 'games'
                  ? gamesSubTab === 'wordle'
                    ? 'Dinlenme & Oyun · Kelime'
                    : 'Dinlenme & Oyun'
                  : activeTab === 'grove'
                  ? 'Boşluk Korusu'
                  : activeTab === 'journal'
                  ? 'Günlük & Ajanda'
                  : activeTab === 'forum'
                  ? 'Forum'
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
              {activeTab === 'explore' && !selectedCategory && (
                <button
                  type="button"
                  disabled={syncRunning}
                  onClick={() => void handleManualDailySync()}
                  title={
                    syncRunning && syncProgress
                      ? `Taranıyor (${syncProgress.done}/${syncProgress.total})...`
                      : `${syncMeta.totalCatalogSize} kart · Web'de yeni içerik tara`
                  }
                  className="h-8 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncRunning ? 'animate-spin' : ''}`} />
                  {syncRunning ? 'Taranıyor...' : "Web'de Tara"}
                </button>
              )}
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
          <main className="flex-1 w-full px-4 sm:px-6 py-4 sm:py-5">
        {activeTab === 'explore' && !selectedCategory && (
          <div className="space-y-5 sm:space-y-6">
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

            {/* Editorial Intro + Duration Quick Picker */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end pt-1">
              <div className="lg:col-span-7 space-y-2">
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Hoş geldin, @{profile.username}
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
                    <h1 className="font-display text-3xl sm:text-4xl xl:text-5xl font-bold leading-[1.1] tracking-tight max-w-2xl">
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

              {/* Duration-Filtered Card Picker Panel (distinct from sidebar 'Beni Şaşırt') */}
              <div
                className="lg:col-span-5 rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Ne kadar vaktin var?</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {quickDuration === 'Fark Etmez' ? 'Tüm süreler' : quickDuration}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DURATION_OPTIONS.map((dur) => {
                    const active = quickDuration === dur;
                    return (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setQuickDuration(dur)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors"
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

                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => openSurprise(quickDuration)}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Shuffle className="w-4 h-4" />
                    {quickDuration === 'Fark Etmez'
                      ? 'Sürene Göre Kart Çek'
                      : `${quickDuration} Öner`}
                  </button>

                  {authReady && !authUser && (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleSignIn()}
                      className="min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      style={{ color: 'var(--accent)' }}
                    >
                      Google ile Senkronize Et
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* 10 Category Discovery Grid */}
            <section className="space-y-3.5 pt-1">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl sm:text-2xl font-bold">Keşif Desteleri</h2>
                <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                  {CATEGORIES.length} kategori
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
                          className="pt-3 mt-4 border-t flex items-center gap-3 text-xs font-mono-num"
                          style={{
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <div
                            className="h-1.5 flex-1 rounded-full overflow-hidden"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                            aria-hidden="true"
                          >
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${doneInCat > 0 ? Math.min(100, Math.max(8, (doneInCat / 15) * 100)) : 0}%`,
                                backgroundColor: 'var(--accent)',
                              }}
                            />
                          </div>
                          <span className="shrink-0 whitespace-nowrap">{doneInCat} tamamlandı</span>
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

            {/* Gece Lambası / Kamp Ateşi (Günün Sorusu) */}
            <CampfireCard
              dateKey={todayIsoKey}
              currentUid={authUser?.uid ?? null}
              adminQuestions={campfireQuestions}
              answers={campfireAnswers}
              onSubmitAnswer={handleSubmitCampfireAnswer}
              onReact={handleCampfireReact}
            />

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

        {activeTab === 'games' && (
          <GamesHubView
            dateKey={todayIsoKey}
            activeSubTab={gamesSubTab}
            onChangeSubTab={setGamesSubTab}
            focusBrew={focusBrew}
            recentFocusSessions={focusSessions}
            onMemoryRoundComplete={handleMemoryRoundComplete}
            adminGuessQuestions={dailyGuessQuestions}
            todayGuessResult={todayGuessResult}
            onFinishGuessDay={handleFinishGuessDay}
            weeklyChallenge={currentWeeklyChallenge}
            totalCompletedWeeks={weeklyBonusCount}
            onClaimWeeklyBonus={handleClaimWeeklyBonus}
            wordleAuthUser={authUser}
            wordleProfile={profile}
            onWordleSignIn={handleSignIn}
            wordleAuthBusy={authBusy}
            onOpenReminders={() => setReminderModalOpen(true)}
            remindersEnabled={reminderPrefs.enabled}
            onWordleGameFinished={handleWordleFinishedForGrove}
          />
        )}

        {activeTab === 'grove' && (
          <GroveView
            tree={groveTree}
            publicGrove={publicGrove}
            currentUserId={authUser?.uid ?? null}
            onPlantTree={handlePlantTree}
            onWaterTree={handleWaterTree}
            onRenameTree={handleRenameTree}
            onRequestTemaClaim={handleRequestTemaClaim}
            onOpenAbout={() => navigateTab('about', 'overview')}
            busy={groveBusy}
            isGuest={!authUser}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            authUser={authUser}
            activeTheme={activeTheme}
            onSignIn={handleSignIn}
            authBusy={authBusy}
            onNotify={showToast}
            onEntrySaved={handleJournalSavedForGrove}
            jarNotes={jarNotes}
            onAddJarNote={handleAddJarNote}
            onDeleteJarNote={handleDeleteJarNote}
          />
        )}

        {activeTab === 'badges' && (
          <BadgesView
            profile={profile}
            savedCards={savedCards}
            groveTree={groveTree}
            weeklyBonusCount={weeklyBonusCount}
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
            radioSettings={radioSettings}
            radioTracks={radioTracks}
            onToggleRadioEnabled={handleToggleRadioEnabled}
            onSelectActiveRadioTrack={handleSelectActiveRadioTrack}
            onAddRadioTrack={handleAddRadioTrack}
            onReorderRadioTracks={handleReorderRadioTracks}
            onDeleteRadioTrack={handleDeleteRadioTrack}
            publicGrove={publicGrove}
            onAdminUpdateTemaClaim={handleAdminUpdateTemaClaim}
            campfireQuestions={campfireQuestions}
            dailyGuessQuestions={dailyGuessQuestions}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            authUser={authUser}
            profile={profile}
            activeTheme={activeTheme}
            savedCards={savedCards}
            groveTree={groveTree}
            weeklyBonusCount={weeklyBonusCount}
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
            radioSettings={radioSettings}
            radioTracks={radioTracks}
            onToggleRadioEnabled={handleToggleRadioEnabled}
            onSelectActiveRadioTrack={handleSelectActiveRadioTrack}
            onAddRadioTrack={handleAddRadioTrack}
            onReorderRadioTracks={handleReorderRadioTracks}
            onDeleteRadioTrack={handleDeleteRadioTrack}
          />
        )}

        {activeTab === 'forum' && (
          <ForumView
            authUser={authUser}
            isAdmin={isSiteAdmin}
            authorName={profile.username}
            authorLevel={profile.level}
            authorTreeLabel={
              groveTree
                ? groveTree.nickname
                  ? `${groveTree.nickname} / ${GROVE_SPECIES_MAP[groveTree.speciesId].name}`
                  : GROVE_SPECIES_MAP[groveTree.speciesId].name
                : ''
            }
            dateKey={todayIsoKey}
            onSignIn={handleSignIn}
            authBusy={authBusy}
            onNotify={showToast}
            onDailyParticipation={async (label) => {
              await awardBonusXp(10, label, 'calm', 6);
            }}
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

        {/* Desktop Right Sticky Highlights Rail (Trimmed to 3 Live Cards) */}
        <aside
          aria-label="Öne Çıkanlar"
          className="hidden lg:flex w-[252px] xl:w-[272px] shrink-0 flex-col gap-4 sticky top-0 h-screen overflow-y-auto bosluk-scroll py-4 px-3.5 border-l backdrop-blur-md"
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

          {/* Audio-Only MP3 Lo-Fi Radio Bar (Desktop Right Rail — zero overlap with Sohbet) */}
          <LoFiRadioBar radio={radio} variant="rail" />

          {/* Compact Canlı Fidan Kartı Widget (Boşluk Korusu) */}
          {(() => {
            const todayIso = getTodayIso();
            const activeMeta = groveTree ? GROVE_SPECIES_MAP[groveTree.speciesId] : null;
            const pct = groveTree ? getGroveProgressPercent(groveTree.totalXp) : 0;
            const watered = groveTree ? groveTree.lastWateredDate === todayIso : false;
            const waterMult = groveTree ? getTreeXpMultiplier(groveTree.speciesId, 'water').multiplier : 1;
            const waterAmt = Math.round(GROVE_WATER_BASE_XP * waterMult);
            return (
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setChatOpen(false);
                  navigateTab('grove', 'overview');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setChatOpen(false);
                    navigateTab('grove', 'overview');
                  }
                }}
                className="rounded-2xl border p-3.5 space-y-2.5 cursor-pointer transition-colors hover:border-[var(--accent)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="rounded-xl border p-0.5 shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <GroveTreeArtwork
                      speciesId={groveTree?.speciesId || 'zeytin'}
                      stage={groveTree?.stage || 1}
                      status={groveTree?.status || 'active'}
                      size="xs"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-bold truncate">
                        {groveTree ? groveTree.nickname || `${activeMeta?.name} Ağacım` : 'Boşluk Korusu'}
                      </span>
                      {groveTree && (
                        <span className="font-mono-num text-[10px] font-semibold shrink-0" style={{ color: 'var(--accent)' }}>
                          %{pct}
                        </span>
                      )}
                    </div>
                    {groveTree ? (
                      <>
                        <div
                          className="h-1.5 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                          />
                        </div>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {groveTree.status === 'resting'
                            ? 'Dinleniyor · Sulayarak uyandır'
                            : `Evre ${groveTree.stage}/5 · ${groveTree.streakDays}g seri`}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                        İlk tohumunu ek, 1 yıl büyüt.
                      </p>
                    )}
                  </div>
                </div>

                {groveTree ? (
                  <button
                    type="button"
                    disabled={groveBusy || watered}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleWaterTree();
                    }}
                    className="w-full min-h-[34px] rounded-full text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: watered ? 'var(--bg-subtle)' : 'var(--accent)',
                      color: watered ? 'var(--text-secondary)' : 'var(--accent-contrast)',
                    }}
                  >
                    {watered ? <Check className="w-3.5 h-3.5" /> : <Droplets className="w-3.5 h-3.5" />}
                    <span>{watered ? 'Bugün Sulandı' : `Sula (+${waterAmt} XP)`}</span>
                  </button>
                ) : (
                  <div
                    className="w-full min-h-[34px] rounded-full text-[11px] font-semibold inline-flex items-center justify-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Sprout className="w-3.5 h-3.5" />
                    <span>Tohum Ek</span>
                  </div>
                )}
              </div>
            );
          })()}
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
                      label: 'Forum',
                      Icon: MessageSquareText,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('forum', 'overview');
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
                      label: 'Dinlenme & Oyun',
                      Icon: Coffee,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('games', 'overview');
                      },
                    },
                    {
                      label: 'Boşluk Korusu',
                      Icon: Sprout,
                      onClick: () => {
                        setChatOpen(false);
                        navigateTab('grove', 'overview');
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

      {/* Mobile X-Style Floating Action Button ("Beni Şaşırt" - always random) */}
      {!chatOpen && (
        <button
          type="button"
          aria-label="Beni Şaşırt - Süreden bağımsız rastgele kart çek"
          onClick={() => openSurprise('Fark Etmez')}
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
                id: 'games',
                label: 'Oyunlar',
                Icon: Coffee,
                active: activeTab === 'games' && !chatOpen,
                onClick: () => {
                  setChatOpen(false);
                  navigateTab('games', 'overview');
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

      {/* Root-Level Persistent Audio-Only HTML5 <audio> Engine (never stops across tabs) */}
      {radio.audioElement}
      {/* Mobile / Tablet Slim Floating Radio Bar (hidden on lg+ where rail card is shown) */}
      <LoFiRadioBar radio={radio} variant="floating" />

      {/* Cross-page Mobile Mini Brewing Indicator (desktop lives in left rail below Beni Şaşırt) */}
      {!(activeTab === 'games' && gamesSubTab === 'focus') && (
        <FloatingFocusBrewBadge
          controller={focusBrew}
          variant="mobile"
          onOpenFocusTab={() => {
            setChatOpen(false);
            setGamesSubTab('focus');
            setActiveTab('games');
            setSelectedCategory(null);
          }}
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
