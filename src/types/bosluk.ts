export type ThemeName = 'Gece Moru' | 'Orijinal Krem' | 'Siber Mavi';

export type CategoryName =
  | 'Kitap'
  | 'Film'
  | 'Dizi'
  | 'Satranç'
  | 'Yemek'
  | 'Spor'
  | 'Sudoku'
  | 'Örgü';

export type DurationFilter =
  | 'Fark Etmez'
  | '15-30 Dakika'
  | '30-45 Dakika'
  | '1-2 Saat'
  | 'Tüm Gün!';

export interface ActivityCard {
  id: string;
  category: CategoryName;
  subCategory: string;
  title: string;
  duration: Exclude<DurationFilter, 'Fark Etmez'>;
  summary: string;
  backSummary: string;
  poster?: string;
  ingredients?: string[];
  steps?: string[];
  hints?: string[];
  timerSeconds?: number;
  metaNote?: string;
  source?: 'openlibrary' | 'themealdb' | 'curated';
}

export type CategoryCounts = Record<CategoryName, number>;

export interface UserProfileData {
  uid: string;
  username: string;
  email: string;
  location: string;
  theme: ThemeName;
  xp: number;
  maxXp: number;
  level: number;
  completedCount: number;
  categoryCounts: CategoryCounts;
  streakDays: number;
  lastActiveDate: string;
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

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  target: number;
  metric: 'total' | 'sinefil' | CategoryName;
}

export interface ThemeMeta {
  name: ThemeName;
  subtitle: string;
  isDark: boolean;
  swatches: [string, string, string, string];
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
} as const;

export const THEME_OPTIONS: ThemeMeta[] = [
  {
    name: 'Gece Moru',
    subtitle: 'Loş ortamlar için derin gece ve lavanta vurgusu',
    isDark: true,
    swatches: ['#13141F', '#1C1E2E', '#C084FC', '#E879F9'],
  },
  {
    name: 'Orijinal Krem',
    subtitle: 'Kağıt dokusunda sıcak ve aydınlık editoryal okuma',
    isDark: false,
    swatches: ['#FAF7F2', '#FFFFFF', '#6D4C41', '#8D6E63'],
  },
  {
    name: 'Siber Mavi',
    subtitle: 'Yüksek kontrastlı gece arduvazı ve buz mavisi',
    isDark: true,
    swatches: ['#0B1120', '#141E33', '#38BDF8', '#818CF8'],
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
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'ilk_adim',
    name: 'İlk Adım',
    description: 'İlk aktivite kartını tamamla.',
    target: 1,
    metric: 'total',
  },
  {
    id: 'kasif',
    name: 'Boşluk Kaşifi',
    description: 'Toplam 10 farklı aktivite tamamla.',
    target: 10,
    metric: 'total',
  },
  {
    id: 'sinefil',
    name: 'Sinefil',
    description: '3 Film veya Dizi kartı tamamla.',
    target: 3,
    metric: 'sinefil',
  },
  {
    id: 'kitap_kurdu',
    name: 'Kitap Kurdu',
    description: '5 Kitap kartı keşfedip tamamla.',
    target: 5,
    metric: 'Kitap',
  },
  {
    id: 'gurme_sef',
    name: 'Gurme Şef',
    description: '3 Yemek tarifi kartı tamamla.',
    target: 3,
    metric: 'Yemek',
  },
  {
    id: 'buyuk_usta',
    name: 'Büyük Usta',
    description: '3 Satranç stratejisi tamamla.',
    target: 3,
    metric: 'Satranç',
  },
  {
    id: 'zinde_yasam',
    name: 'Zinde Yaşam',
    description: '3 Spor veya esneme rutini tamamla.',
    target: 3,
    metric: 'Spor',
  },
  {
    id: 'zanaatkar',
    name: 'Zanaatkâr',
    description: '2 Örgü veya el emeği kartı tamamla.',
    target: 2,
    metric: 'Örgü',
  },
];

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned.length > 0 ? cleaned : 'card_item';
}

export function getBadgeProgress(
  badge: BadgeDefinition,
  profile: UserProfileData
): { current: number; target: number; unlocked: boolean } {
  let current = 0;
  if (badge.metric === 'total') {
    current = profile.completedCount;
  } else if (badge.metric === 'sinefil') {
    current = (profile.categoryCounts.Film || 0) + (profile.categoryCounts.Dizi || 0);
  } else {
    current = profile.categoryCounts[badge.metric] || 0;
  }
  return {
    current,
    target: badge.target,
    unlocked: current >= badge.target,
  };
}
