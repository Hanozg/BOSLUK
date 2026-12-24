import type {
  CampfireQuestionRecord,
  DailyGuessCategory,
  DailyGuessQuestionRecord,
} from '../types/bosluk';
import dailyGuessPoolRaw from './dailyGuessPool.json';

export type GuessFilterCategory = 'Karışık' | 'Müzik' | 'Edebiyat' | 'Sinema & Dizi';

export const DEFAULT_CAMPFIRE_PROMPTS: string[] = [
  'Bu hafta seni en çok yavaşlatan ama aslında iyi gelen küçük şey neydi?',
  'Yağmurlu bir akşamda elinde sıcak bir fincanla hangi kitaba ya da filme sığınırsın?',
  'Bugün kendine gereksiz yere yüklediğin hangi küçük düşünceyi bir kenara bırakabilirsin?',
  'Çocukluğundan aklında kalan en huzurlu ses hangisi?',
  'Şu an tek bir şehre yürümek için ışınlanabilsen, hangi sokağı seçerdin?',
  'Son zamanlarda dinlediğin ve ruhuna nefes aldıran bir şarkı ya da melodi var mı?',
  'Bir günlüğüne bütün ekranları kapatsan ilk ne yapardın?',
  'Seni tanımayan birine kendini tek bir koku ya da tatla nasıl anlatırdın?',
  'Kısa bir mola verdiğinde zihnini en hızlı toparlayan küçük alışkanlığın ne?',
  'Geçen yıldan bu yana kendine karşı daha yumuşak olmayı öğrendiğin bir şey var mı?',
  'Sadece sessizlikte oturmayı sevdiğin özel bir köşen var mı?',
  'Okuduğun ya da izlediğin hangi eser “iyi ki denk gelmişim” dedirtti?',
  'Bugün küçük bir teşekkür edecek olsan, önce kime ya da neye ederdin?',
  'Bir kahve dükkanının cam kenarında olsan dışarıda hangi mevsimin olmasını isterdin?',
  'Yeni başlayan birine huzurlu bir akşam için vereceğin tek bir öneri ne olurdu?',
  'Gün içinde hiç fark etmeden gülümsediğin bir an oldu mu?',
  'Keşke daha önce deneseydim dediğin küçük bir hobi ya da aktivite hangisi?',
  'Sözleri olmayan bir müzik çalarken aklına genelde nasıl bir manzara geliyor?',
  'Defterine bugün yalnızca bir cümle yazacak olsan, ne yazardın?',
  'Zamanı biraz yavaşlatan bir yemek ya da içecek ritüelin var mı?',
  'Yarın sabah uyandığında seni mutlu edecek küçücük bir plan seçsen ne olurdu?',
];

export const BUNDLED_DAILY_GUESS_POOL = dailyGuessPoolRaw as DailyGuessQuestionRecord[];

function dayNumberFromKey(dateKey: string): number {
  const parts = dateKey.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return Math.floor(Date.now() / 86_400_000);
  }
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000);
}

/** Map legacy Film/Dizi/Kitap categories seamlessly to the new Turkish trio */
export function normalizeGuessCategory(
  category: DailyGuessCategory
): Exclude<GuessFilterCategory, 'Karışık'> {
  if (category === 'Müzik') return 'Müzik';
  if (category === 'Edebiyat' || category === 'Kitap') return 'Edebiyat';
  return 'Sinema & Dizi';
}

export function getGuessPoolByCategory(
  filter: GuessFilterCategory,
  adminQuestions: DailyGuessQuestionRecord[]
): DailyGuessQuestionRecord[] {
  const combined: DailyGuessQuestionRecord[] = [
    ...adminQuestions,
    ...BUNDLED_DAILY_GUESS_POOL,
  ];
  const deduped = new Map<string, DailyGuessQuestionRecord>();
  combined.forEach((item) => {
    if (!deduped.has(item.questionId)) {
      deduped.set(item.questionId, item);
    }
  });
  const all = Array.from(deduped.values());
  if (filter === 'Karışık') return all;
  const filtered = all.filter((q) => normalizeGuessCategory(q.category) === filter);
  return filtered.length > 0 ? filtered : all;
}

export function resolveDailyCampfireQuestion(
  dateKey: string,
  adminQuestions: CampfireQuestionRecord[]
): string {
  const exact = adminQuestions.find((q) => q.dateKey === dateKey && q.question.trim().length > 0);
  if (exact) return exact.question.trim();
  const idx = Math.abs(dayNumberFromKey(dateKey)) % DEFAULT_CAMPFIRE_PROMPTS.length;
  return DEFAULT_CAMPFIRE_PROMPTS[idx];
}

export function resolveDailyGuessQuestion(
  dateKey: string,
  adminQuestions: DailyGuessQuestionRecord[],
  filter: GuessFilterCategory = 'Karışık'
): DailyGuessQuestionRecord {
  if (filter === 'Karışık') {
    const exactAdmin = adminQuestions.find((q) => q.dateKey === dateKey);
    if (exactAdmin) return exactAdmin;
  }

  const rotationPool =
    filter === 'Karışık'
      ? [
          ...adminQuestions.filter((q) => !q.dateKey),
          ...BUNDLED_DAILY_GUESS_POOL,
        ]
      : getGuessPoolByCategory(filter, adminQuestions);

  const safePool = rotationPool.length > 0 ? rotationPool : BUNDLED_DAILY_GUESS_POOL;
  const idx = Math.abs(dayNumberFromKey(dateKey)) % safePool.length;
  return safePool[idx];
}
