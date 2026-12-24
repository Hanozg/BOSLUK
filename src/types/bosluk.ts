export type ThemeName =
  | 'Orijinal Krem'
  | 'Cyberpunk'
  | 'Anime Sakura'
  | 'Savaş & Çelik'
  | 'Cozy Lo-Fi'
  | 'Aşk & Romantik'
  | 'Gece Moru'
  | 'Siber Mavi'
  | 'Yılbaşı';

export type CategoryName =
  | 'Kitap'
  | 'Film'
  | 'Dizi'
  | 'Satranç'
  | 'Yemek'
  | 'Spor'
  | 'Sudoku'
  | 'Örgü'
  | 'Anime & Manga'
  | 'Müzik';

export type DurationFilter =
  | 'Fark Etmez'
  | '15-30 Dakika'
  | '30-45 Dakika'
  | '1-2 Saat'
  | 'Tüm Gün!';

export type ExercisePoseKey =
  | 'jumping_jack'
  | 'mountain_climber'
  | 'squat'
  | 'squat_jump'
  | 'high_knees'
  | 'lunge'
  | 'plank'
  | 'side_plank'
  | 'plank_walkout'
  | 'push_up'
  | 'burpee'
  | 'glute_bridge'
  | 'dead_bug'
  | 'bicycle_crunch'
  | 'russian_twist'
  | 'superman'
  | 'cat_cow'
  | 'child_pose'
  | 'hamstring_stretch'
  | 'spinal_twist'
  | 'shoulder_stretch'
  | 'cobra_stretch'
  | 'quad_stretch'
  | 'step_touch'
  | 'calf_raise'
  | 'wall_sit'
  | 'arm_circle'
  | 'bird_dog'
  | 'downward_dog'
  | 'knee_hug';

export interface WorkoutMove {
  name: string;
  repsOrTime: string;
  seconds: number;
  restSeconds?: number;
  pose: ExercisePoseKey;
  cue: string;
  targetMuscle?: string;
}

export interface ActivityCard {
  id: string;
  category: CategoryName;
  subCategory: string;
  title: string;
  duration: Exclude<DurationFilter, 'Fark Etmez'>;
  summary: string;
  backSummary: string;
  poster?: string;
  posterFit?: 'cover' | 'poster';
  ingredients?: string[];
  steps?: string[];
  hints?: string[];
  timerSeconds?: number;
  metaNote?: string;
  webSourceLabel?: string;
  source?: 'openlibrary' | 'themealdb' | 'tvmaze' | 'itunes' | 'itunes_music' | 'wikipedia' | 'anilist' | 'jikan' | 'community' | 'curated';
  audioPreviewUrl?: string;
  externalUrl?: string;
  creatorName?: string;
  contributorName?: string;
  submissionKind?: SubmissionType;
  rating?: number;
  ratingScale?: 5 | 10;
  ratingSource?: string;
  chartRank?: number;
  workoutMoves?: WorkoutMove[];
  workoutDifficulty?: 'Başlangıç' | 'Orta' | 'İleri';
  workoutRounds?: number;
  workoutCalories?: string;
}

export type CategoryCounts = Record<CategoryName, number>;

export interface UserProfileData {
  uid: string;
  username: string;
  email: string;
  location: string;
  theme: ThemeName;
  hasCustomTheme?: boolean;
  xp: number;
  maxXp: number;
  level: number;
  completedCount: number;
  categoryCounts: CategoryCounts;
  streakDays: number;
  lastActiveDate: string;
  lastCompletedCardId?: string;
}

export interface SavedCardRecord {
  ownerId: string;
  cardId: string;
  category: CategoryName;
  subCategory: string;
  title: string;
  duration: string;
  summary: string;
  backSummary: string;
  poster: string;
  isFavorite: boolean;
  isCompleted: boolean;
  completedAt: string;
}

export type BadgeTier = 'Başlangıç' | 'Kategori' | 'Keşif' | 'Ustalık';

export type BadgeMetric =
  | 'total'
  | 'sinefil'
  | 'favorites'
  | 'distinct_categories'
  | 'streak'
  | 'level'
  | CategoryName;

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  conditionText: string;
  tip: string;
  tier: BadgeTier;
  target: number;
  metric: BadgeMetric;
  targetCategory?: CategoryName;
}

export interface ThemeMeta {
  name: ThemeName;
  subtitle: string;
  isDark: boolean;
  swatches: [string, string, string, string];
  backdropImage?: string;
  vibeLabel: string;
  chatPreviewGradient: string;
}

export const ADMIN_EMAIL = 'oguzhanozgur09@gmail.com';

export interface ContactMessageRecord {
  messageId: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  coffeeType: 'Espresso' | 'Filtre Kahve' | 'Türk Kahvesi';
  message: string;
  status: 'new' | 'read' | 'archived';
  createdAtIso?: string;
}

export interface WordleLeaderboardEntry {
  uid: string;
  username: string;
  friendCode: string;
  isPublic: boolean;
  dailyScore: number;
  totalScore: number;
  totalWins: number;
  gamesPlayed: number;
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate: string;
  lastAttempts: number;
}

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  USERNAME_MAX: 40,
  EMAIL_MAX: 120,
  LOCATION_MAX: 80,
  SUBCATEGORY_MAX: 60,
  TITLE_MAX: 160,
  DURATION_MAX: 40,
  SUMMARY_MAX: 400,
  BACK_SUMMARY_MAX: 4000,
  POSTER_MAX: 500,
  SENDER_NAME_MAX: 60,
  CONTACT_MESSAGE_MAX: 500,
  CHAT_MESSAGE_MAX: 280,
  CHAT_TOPIC_MAX: 24,
  PM_MESSAGE_MAX: 500,
  PM_PREVIEW_MAX: 120,
  SUBMISSION_TITLE_MAX: 160,
  SUBMISSION_CREATOR_MAX: 80,
  SUBMISSION_SUMMARY_MAX: 400,
  SUBMISSION_BACK_MAX: 2000,
  SUBMISSION_LINK_MAX: 300,
  SUBMISSION_REVIEW_NOTE_MAX: 240,
} as const;

export const GLOBAL_CHAT_CLEAR_INTERVAL_MS = 10 * 60 * 1000;

export type CommunityTopic =
  | 'Genel'
  | 'Kitap'
  | 'Film'
  | 'Dizi'
  | 'Anime & Manga'
  | 'Yemek'
  | 'Satranç'
  | 'Spor'
  | 'Sudoku'
  | 'Örgü'
  | 'Müzik';

export const COMMUNITY_TOPICS: CommunityTopic[] = [
  'Genel',
  'Kitap',
  'Müzik',
  'Film',
  'Dizi',
  'Anime & Manga',
  'Yemek',
  'Satranç',
  'Spor',
  'Sudoku',
  'Örgü',
];

export interface CommunityMessageRecord {
  messageId: string;
  senderUid: string;
  senderName: string;
  senderLevel: number;
  topic: CommunityTopic;
  text: string;
  createdAtMs: number;
}

export interface CommunityPresenceRecord {
  uid: string;
  username: string;
  level: number;
  isOnline: boolean;
  lastSeenAtMs: number;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'declined' | 'blocked';

export interface FriendshipRecord {
  pairId: string;
  users: [string, string];
  requesterUid: string;
  requesterName: string;
  requesterLevel: number;
  recipientUid: string;
  recipientName: string;
  recipientLevel: number;
  status: FriendshipStatus;
  lastMessageText: string;
  lastMessageSenderUid: string;
  lastMessageAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PrivateMessageRecord {
  messageId: string;
  pairId: string;
  senderUid: string;
  senderName: string;
  senderLevel: number;
  text: string;
  createdAtMs: number;
}

export type SubmissionType = 'hidden_gem' | 'own_work' | 'special_request';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface ContentSubmissionRecord {
  submissionId: string;
  submitterUid: string;
  submitterName: string;
  category: CategoryName;
  subCategory: string;
  submissionType: SubmissionType;
  title: string;
  creatorName: string;
  duration: Exclude<DurationFilter, 'Fark Etmez'>;
  summary: string;
  backSummary: string;
  poster: string;
  externalUrl: string;
  status: SubmissionStatus;
  reviewNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type StaffRoleType = 'mod' | 'admin';
export type EffectiveRole = 'member' | 'mod' | 'admin' | 'owner';

export interface StaffRoleRecord {
  uid: string;
  username: string;
  role: StaffRoleType;
  assignedByUid: string;
  assignedByName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SiteConfigData {
  configId: 'global';
  siteTitle: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementText: string;
  announcementEnabled: boolean;
  categoryTaglines: Partial<Record<CategoryName, string>>;
  footerText: string;
  chatClearMinutes: number;
  defaultTheme: ThemeName;
  updatedByUid: string;
  updatedByName: string;
  updatedAtMs: number;
}

export const SITE_CONFIG_LIMITS = {
  SITE_TITLE_MAX: 60,
  HERO_TITLE_MAX: 120,
  HERO_SUBTITLE_MAX: 320,
  ANNOUNCEMENT_MAX: 280,
  TAGLINE_MAX: 160,
  FOOTER_MAX: 100,
  CHAT_CLEAR_MIN: 1,
  CHAT_CLEAR_MAX: 1440,
  CHAT_CLEAR_DEFAULT: 10,
} as const;

export const CHAT_CLEAR_PRESETS: { minutes: number; label: string }[] = [
  { minutes: 5, label: '5 Dk' },
  { minutes: 10, label: '10 Dk' },
  { minutes: 30, label: '30 Dk' },
  { minutes: 60, label: '1 Saat' },
  { minutes: 180, label: '3 Saat' },
  { minutes: 360, label: '6 Saat' },
  { minutes: 720, label: '12 Saat' },
  { minutes: 1440, label: '24 Saat' },
];

export function clampChatClearMinutes(val: unknown): number {
  const num = typeof val === 'number' ? Math.round(val) : Number.parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(num)) return SITE_CONFIG_LIMITS.CHAT_CLEAR_DEFAULT;
  return Math.min(
    SITE_CONFIG_LIMITS.CHAT_CLEAR_MAX,
    Math.max(SITE_CONFIG_LIMITS.CHAT_CLEAR_MIN, Math.round(num))
  );
}

export function formatChatClearIntervalLabel(minutes: number): string {
  const safe = clampChatClearMinutes(minutes);
  if (safe < 60) return `${safe} dk`;
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  if (rem === 0) return `${hours} saat`;
  return `${hours} saat ${rem} dk`;
}

export const CARD_OVERRIDE_LIMITS = {
  SUB_MAX: 60,
  TITLE_MAX: 160,
  SUMMARY_MAX: 400,
  BACK_SUMMARY_MAX: 4000,
  DURATION_MAX: 40,
  META_NOTE_MAX: 160,
  POSTER_MAX: 500,
} as const;

export interface CardOverrideRecord {
  cardId: string;
  category: CategoryName;
  subCategory: string;
  hidden: boolean;
  title: string;
  summary: string;
  backSummary: string;
  duration: string;
  metaNote: string;
  poster: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAtMs: number;
}

export const DEFAULT_SITE_CONFIG: SiteConfigData = {
  configId: 'global',
  siteTitle: 'BOŞLUK',
  heroTitle: 'Ne yapacağını seç.',
  heroSubtitle: '10 kategori arasından bir deste aç ya da sürene göre anında keşfet.',
  announcementText: '',
  announcementEnabled: false,
  categoryTaglines: {},
  footerText: 'BOŞLUK · Yüksel Kaya · Oğuz Han Özgür · Atakan Avsever',
  chatClearMinutes: SITE_CONFIG_LIMITS.CHAT_CLEAR_DEFAULT,
  defaultTheme: 'Orijinal Krem',
  updatedByUid: '',
  updatedByName: '',
  updatedAtMs: 0,
};

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    name: 'Orijinal Krem',
    subtitle: 'Kağıt dokusunda sıcak ve aydınlık editoryal okuma (Açılış varsayılanı)',
    isDark: false,
    swatches: ['#FAF7F2', '#FFFFFF', '#6D4C41', '#8D6E63'],
    vibeLabel: 'Varsayılan · Sıcak',
    chatPreviewGradient: 'linear-gradient(135deg, #6d4c41 0%, #8d6e63 100%)',
  },
  {
    name: 'Cyberpunk',
    subtitle: 'Yağmurlu neon şehir ışıkları, camgöbeği & macenta parıltısı',
    isDark: true,
    swatches: ['#090614', '#160d2b', '#00f0ff', '#ff2a85'],
    backdropImage: '/src/assets/images/theme_bg_cyberpunk_1797926271801.jpg',
    vibeLabel: 'Neon · Fütüristik',
    chatPreviewGradient: 'linear-gradient(135deg, #ff2a85 0%, #00f0ff 100%)',
  },
  {
    name: 'Anime Sakura',
    subtitle: 'Kiraz çiçeği yaprakları, yumuşak gün batımı ve pastel gökyüzü',
    isDark: false,
    swatches: ['#FFF3F7', '#FFFFFF', '#DB2777', '#F472B6'],
    backdropImage: '/src/assets/images/theme_bg_anime_sakura_1797926271929.jpg',
    vibeLabel: 'Anime · Pastel',
    chatPreviewGradient: 'linear-gradient(135deg, #ec4899 0%, #f9a8d4 100%)',
  },
  {
    name: 'Savaş & Çelik',
    subtitle: 'Ciddi taktiksel komuta havası, mat çelik ve sıcak kor vurgusu',
    isDark: true,
    swatches: ['#10120f', '#1c1f19', '#d97706', '#b91c1c'],
    backdropImage: '/src/assets/images/theme_bg_savas_celik_1797926272223.jpg',
    vibeLabel: 'Taktiksel · Ciddi',
    chatPreviewGradient: 'linear-gradient(135deg, #991b1b 0%, #d97706 100%)',
  },
  {
    name: 'Cozy Lo-Fi',
    subtitle: 'Yağmurlu akşam penceresi, sıcak kahve ışığı ve yumuşak adaçayı',
    isDark: true,
    swatches: ['#1c1814', '#26211c', '#d4a373', '#84a98c'],
    backdropImage: '/src/assets/images/theme_bg_cozy_lofi_1797926272365.jpg',
    vibeLabel: 'Soft · Huzurlu',
    chatPreviewGradient: 'linear-gradient(135deg, #84a98c 0%, #d4a373 100%)',
  },
  {
    name: 'Aşk & Romantik',
    subtitle: 'Kadife bordo derinliği, şampanya ışıkları ve gül yaprakları',
    isDark: true,
    swatches: ['#1a0b12', '#28111c', '#fb7185', '#f5c28b'],
    backdropImage: '/src/assets/images/theme_bg_ask_romantik_1797926273846.jpg',
    vibeLabel: 'Romantik · Kadife',
    chatPreviewGradient: 'linear-gradient(135deg, #be123c 0%, #fb7185 100%)',
  },
  {
    name: 'Gece Moru',
    subtitle: 'Loş ortamlar için derin gece ve lavanta vurgusu',
    isDark: true,
    swatches: ['#13141F', '#1C1E2E', '#C084FC', '#E879F9'],
    vibeLabel: 'Gece · Dingin',
    chatPreviewGradient: 'linear-gradient(135deg, #9333ea 0%, #e879f9 100%)',
  },
  {
    name: 'Siber Mavi',
    subtitle: 'Yüksek kontrastlı gece arduvazı ve buz mavisi',
    isDark: true,
    swatches: ['#0B1120', '#141E33', '#38BDF8', '#818CF8'],
    vibeLabel: 'Temiz · Koyu',
    chatPreviewGradient: 'linear-gradient(135deg, #0284c7 0%, #818cf8 100%)',
  },
  {
    name: 'Yılbaşı',
    subtitle: 'Çam yeşili gece, sıcak şampanya ışıkları, yumuşak kar ve yeni yıl ruhu',
    isDark: true,
    swatches: ['#0a1814', '#132922', '#f5c451', '#dc2626'],
    backdropImage: '/src/assets/images/theme_bg_yilbasi.jpg',
    vibeLabel: 'Kış · 2027 Özel',
    chatPreviewGradient: 'linear-gradient(135deg, #991b1b 0%, #166534 55%, #d97706 100%)',
  },
];

export const DURATION_OPTIONS: DurationFilter[] = [
  'Fark Etmez',
  '15-30 Dakika',
  '30-45 Dakika',
  '1-2 Saat',
  'Tüm Gün!',
];

export const EMPTY_CATEGORY_COUNTS: CategoryCounts = {
  Kitap: 0,
  Film: 0,
  Dizi: 0,
  Satranç: 0,
  Yemek: 0,
  Spor: 0,
  Sudoku: 0,
  Örgü: 0,
  'Anime & Manga': 0,
  Müzik: 0,
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'ilk_adim',
    name: 'İlk Adım',
    description: 'BOŞLUK dünyasındaki ilk aktiviteni bitirdin.',
    conditionText: 'Herhangi bir kategoriden toplam 1 aktivite kartını "Tamamlandı" olarak işaretle.',
    tip: 'Hızlı başlamak için üstteki "Beni Şaşırt" butonundan rastgele bir kart çekebilirsin.',
    tier: 'Başlangıç',
    target: 1,
    metric: 'total',
  },
  {
    id: 'favori_avcisi',
    name: 'Koleksiyoncu',
    description: 'Beğendiğin içerikleri özenle biriktirmeye başladın.',
    conditionText: 'En az 3 farklı aktivite kartını "Favorilere Ekle" butonuyla koleksiyonuna kaydet.',
    tip: 'Daha sonra incelemek istediğin film, kitap veya yemek kartlarını favoriye al.',
    tier: 'Başlangıç',
    target: 3,
    metric: 'favorites',
  },
  {
    id: 'kasif',
    name: 'Boşluk Kaşifi',
    description: 'Boş zamanlarını düzenli keşiflere dönüştürüyorsun.',
    conditionText: 'Tüm kategoriler genelinde toplam 10 aktivite kartı tamamla.',
    tip: 'Her tamamlanan kart +25 XP kazandırır ve bu sayacı 1 artırır.',
    tier: 'Keşif',
    target: 10,
    metric: 'total',
  },
  {
    id: 'cok_yonlu',
    name: 'Çok Yönlü Ruh',
    description: 'Tek bir alanla sınırlı kalmayıp farklı hobileri deniyorsun.',
    conditionText: 'En az 4 farklı kategorinin her birinde en az 1 kart tamamla.',
    tip: 'Kitap, Yemek, Spor ve Satranç gibi farklı destelerden birer kart bitirmeyi dene.',
    tier: 'Keşif',
    target: 4,
    metric: 'distinct_categories',
  },
  {
    id: 'tum_dunyalar',
    name: 'Dokuzda Dokuz',
    description: 'BOŞLUK’taki tüm kategorilere adım atan gerçek kaşif.',
    conditionText: '10 kategorinin tamamında en az 1’er aktivite kartı tamamla.',
    tip: 'Profil veya Rozetler ekranından eksik kalan kategorine tek tıkla geçebilirsin.',
    tier: 'Ustalık',
    target: 10,
    metric: 'distinct_categories',
  },
  {
    id: 'istikrarli_seri',
    name: 'İstikrarlı Seri',
    description: 'Keşfetmeyi günlük bir alışkanlığa dönüştürdün.',
    conditionText: 'Art arda 3 gün boyunca her gün en az 1 kart tamamlayarak seri oluştur.',
    tip: 'Kısa 15 dakikalık bir esneme veya sudoku kartıyla günlük serini kolayca koruyabilirsin.',
    tier: 'Keşif',
    target: 3,
    metric: 'streak',
  },
  {
    id: 'sinefil',
    name: 'Sinefil',
    description: 'Perdenin büyüsüne kapılan gerçek sinema ve ekran tutkunu.',
    conditionText: 'Film veya Dizi kategorilerinden toplam 3 aktivite kartı tamamla.',
    tip: 'Film ve Dizi destelerindeki canlı posterli önerilerden 3 tanesini tamamla.',
    tier: 'Kategori',
    target: 3,
    metric: 'sinefil',
    targetCategory: 'Film',
  },
  {
    id: 'dizi_maratoncusu',
    name: 'Dizi Maratoncusu',
    description: 'Bölüm üstüne bölüm keşfeden ekran ustası.',
    conditionText: 'Dizi kategorisinden toplam 4 farklı dizi kartını tamamla.',
    tip: 'TVMaze canlı arşivinden Mini Dizi veya Antoloji kartlarına göz at.',
    tier: 'Kategori',
    target: 4,
    metric: 'Dizi',
    targetCategory: 'Dizi',
  },
  {
    id: 'kitap_kurdu',
    name: 'Kitap Kurdu',
    description: 'Sayfalar arasında kaybolmayı seven sadık okur.',
    conditionText: 'Kitap kategorisinden toplam 5 kitap kartını tamamla.',
    tip: 'OpenLibrary canlı kapaklı destelerden 15-30 dakikalık okuma seansları seçebilirsin.',
    tier: 'Kategori',
    target: 5,
    metric: 'Kitap',
    targetCategory: 'Kitap',
  },
  {
    id: 'gurme_sef',
    name: 'Gurme Şef',
    description: 'Dünya mutfaklarından lezzetleri mutfağına taşıyorsun.',
    conditionText: 'Yemek kategorisinden toplam 3 tarif kartını tamamla.',
    tip: 'Kart arkasındaki işaretlenebilir malzeme listesiyle tarifleri adım adım dene.',
    tier: 'Kategori',
    target: 3,
    metric: 'Yemek',
    targetCategory: 'Yemek',
  },
  {
    id: 'buyuk_usta',
    name: 'Büyük Usta',
    description: '64 karede strateji ve taktik inşa eden zihin oyuncusu.',
    conditionText: 'Satranç kategorisinden toplam 3 açılış, taktik veya oyun sonu kartı tamamla.',
    tip: 'Açılışlar ve Oyun Sonu destelerindeki adım adım hamle rehberlerini incele.',
    tier: 'Kategori',
    target: 3,
    metric: 'Satranç',
    targetCategory: 'Satranç',
  },
  {
    id: 'zinde_yasam',
    name: 'Zinde Yaşam',
    description: 'Hareketi ve esnemeyi rutinine dahil ettin.',
    conditionText: 'Spor kategorisinden toplam 3 antrenman veya esneme kartı tamamla.',
    tip: 'Kart arkasındaki yerleşik geri sayım kronometresiyle 10-15 dakikalık akışları dene.',
    tier: 'Kategori',
    target: 3,
    metric: 'Spor',
    targetCategory: 'Spor',
  },
  {
    id: 'bulmaca_dehasi',
    name: 'Bulmaca Dehası',
    description: 'Sayıların ve mantık tekniklerinin efendisi.',
    conditionText: 'Sudoku kategorisinden toplam 3 bulmaca strateji kartı tamamla.',
    tip: 'Kolay’dan X-Wing’e kadar kademeli ipuçlarını açarak teknikleri öğren.',
    tier: 'Kategori',
    target: 3,
    metric: 'Sudoku',
    targetCategory: 'Sudoku',
  },
  {
    id: 'zanaatkar',
    name: 'Zanaatkâr',
    description: 'İlmek ilmek sabır ve el emeği üretiyorsun.',
    conditionText: 'Örgü kategorisinden toplam 2 bere, amigurumi veya ev dekor kartı tamamla.',
    tip: 'Hızlı bir başlangıç için 30-45 dakikalık makrome bardak altlığı kartına bak.',
    tier: 'Kategori',
    target: 2,
    metric: 'Örgü',
    targetCategory: 'Örgü',
  },
  {
    id: 'anime_ustasi',
    name: 'Otaku Kâşifi',
    description: 'Anime, manga ve manhwa dünyalarında derin bir yolculuğa çıktın.',
    conditionText: 'Anime & Manga kategorisinden toplam 3 seri veya cilt kartını tamamla.',
    tip: 'AniList canlı kapaklı Shounen, Seinen, Manga ve Manhwa destelerine göz at.',
    tier: 'Kategori',
    target: 3,
    metric: 'Anime & Manga',
    targetCategory: 'Anime & Manga',
  },
  {
    id: 'ses_avcisi',
    name: 'Ses Avcısı',
    description: 'Ana akımın dışındaki gizli müzisyenleri ve taze sesleri keşfediyorsun.',
    conditionText: 'Müzik kategorisinden toplam 3 bağımsız/rastgele müzisyen kartını tamamla.',
    tip: 'Her "Web’den Yeni Çek" dokunuşunda hiç tanınmayan farklı müzisyenler karşına çıkar.',
    tier: 'Kategori',
    target: 3,
    metric: 'Müzik',
    targetCategory: 'Müzik',
  },
  {
    id: 'seviye_ustasi',
    name: 'Yükselen Yıldız',
    description: 'XP biriktirerek deneyimli bir BOŞLUK üyesine dönüştün.',
    conditionText: 'Aktivite kartlarını tamamlayarak Seviye 5’e ulaş.',
    tip: 'Her tamamlanan kart +25 XP verir; düzenli tamamlamalarla hızla seviye atlarsın.',
    tier: 'Ustalık',
    target: 5,
    metric: 'level',
  },
  {
    id: 'efsane_kasif',
    name: 'Efsane Kaşif',
    description: 'BOŞLUK kütüphanesinin zirvesindeki gerçek ustalık nişanı.',
    conditionText: 'Tüm kategoriler genelinde toplam 25 farklı aktivite kartı tamamla.',
    tip: 'Web’den Güncelle butonuyla her gün yeni kitap, film, dizi ve tarifler keşfet.',
    tier: 'Ustalık',
    target: 25,
    metric: 'total',
  },
];

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned.length > 0 ? cleaned : 'card_item';
}

export function getBadgeProgress(
  badge: BadgeDefinition,
  profile: UserProfileData,
  savedCards?: Record<string, SavedCardRecord>
): { current: number; target: number; unlocked: boolean } {
  let current = 0;

  switch (badge.metric) {
    case 'total':
      current = profile.completedCount;
      break;
    case 'sinefil':
      current = (profile.categoryCounts.Film || 0) + (profile.categoryCounts.Dizi || 0);
      break;
    case 'favorites':
      current = savedCards
        ? Object.values(savedCards).filter((c) => c.isFavorite).length
        : 0;
      break;
    case 'distinct_categories':
      current = Object.values(profile.categoryCounts).filter((n) => n > 0).length;
      break;
    case 'streak':
      current = profile.streakDays || 0;
      break;
    case 'level':
      current = profile.level || 1;
      break;
    default:
      current = profile.categoryCounts[badge.metric] || 0;
      break;
  }

  return {
    current,
    target: badge.target,
    unlocked: current >= badge.target,
  };
}

// ==========================================
// Ajanda / Günlük (Private Diary Entries)
// ==========================================
export type JournalMood = '' | 'mutlu' | 'sakin' | 'dusunce' | 'ilham' | 'yorgun';
export type JournalWritingMode = 'handwritten' | 'plain';

export interface JournalEntryRecord {
  ownerId: string;
  dateKey: string;
  title: string;
  content: string;
  mood: JournalMood;
  writingMode: JournalWritingMode;
  createdAtMs: number;
  updatedAtMs: number;
}

export const JOURNAL_LIMITS = {
  DATE_KEY_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  DATE_KEY_MAX: 16,
  TITLE_MAX: 120,
  CONTENT_MAX: 6000,
  MOOD_MAX: 16,
  MODE_MAX: 16,
} as const;

export const JOURNAL_MOODS: { id: Exclude<JournalMood, ''>; label: string }[] = [
  { id: 'mutlu', label: 'Mutlu' },
  { id: 'sakin', label: 'Sakin' },
  { id: 'dusunce', label: 'Düşünceli' },
  { id: 'ilham', label: 'İlhamlı' },
  { id: 'yorgun', label: 'Yorgun' },
];

// ==========================================
// Chat Moderation & Bans (/chatBans/{userId})
// ==========================================
export const CHAT_BAN_LIMITS = {
  REASON_MAX: 200,
  USERNAME_MAX: 40,
} as const;

export type ChatBanDurationKey = '10m' | '1h' | '24h' | '7d' | 'permanent';

export interface ChatBanDurationOption {
  key: ChatBanDurationKey;
  label: string;
  durationMs: number;
  isPermanent: boolean;
}

export const CHAT_BAN_DURATIONS: ChatBanDurationOption[] = [
  { key: '10m', label: '10 Dk', durationMs: 10 * 60 * 1000, isPermanent: false },
  { key: '1h', label: '1 Saat', durationMs: 60 * 60 * 1000, isPermanent: false },
  { key: '24h', label: '24 Saat', durationMs: 24 * 60 * 60 * 1000, isPermanent: false },
  { key: '7d', label: '7 Gün', durationMs: 7 * 24 * 60 * 60 * 1000, isPermanent: false },
  { key: 'permanent', label: 'Kalıcı', durationMs: 0, isPermanent: true },
];

export const CHAT_BAN_REASONS = [
  'Küfür veya argo kullanım',
  'Saygısızlık / hakaret',
  'Spam / tekrarlı mesaj',
  'Konu dışı rahatsızlık',
] as const;

export interface ChatBanRecord {
  uid: string;
  username: string;
  reason: string;
  bannedByUid: string;
  bannedByName: string;
  isPermanent: boolean;
  expiresAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}


