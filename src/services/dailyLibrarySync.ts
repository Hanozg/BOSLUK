import { CATEGORIES, STATIC_CATALOG } from '../data/staticCatalog';
import type { ActivityCard, CategoryName } from '../types/bosluk';
import { getTodayIso } from '../utils/date';

const DAILY_LIBRARY_KEY = 'bosluk_daily_library_v1';
const DAILY_SYNC_META_KEY = 'bosluk_daily_sync_meta_v1';
const MAX_LIBRARY_ITEMS = 600;

export interface DailySyncMeta {
  lastSyncDate: string;
  lastRunAtIso: string;
  addedToday: number;
  totalDiscovered: number;
  totalCatalogSize: number;
  categoryDiscovered: Partial<Record<CategoryName, number>>;
  dayCycleIndex: number;
}

export interface DailyLibraryProgress {
  done: number;
  total: number;
  currentLabel: string;
}

type DeckFetcher = (
  category: CategoryName,
  subCategory: string,
  page: number,
  forceRefresh: boolean
) => Promise<ActivityCard[]>;

function normalizeTitleKey(title: string): string {
  return title
    .toLocaleLowerCase('tr-TR')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
}

export function loadDailyLibrary(): ActivityCard[] {
  try {
    const raw = localStorage.getItem(DAILY_LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityCard[]) : [];
  } catch {
    return [];
  }
}

function saveDailyLibrary(cards: ActivityCard[]): void {
  try {
    const trimmed = cards.slice(-MAX_LIBRARY_ITEMS);
    localStorage.setItem(DAILY_LIBRARY_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors safely
  }
}

function countStaticCatalogCards(): number {
  let count = 0;
  for (const subMap of Object.values(STATIC_CATALOG)) {
    if (!subMap) continue;
    for (const list of Object.values(subMap)) {
      count += list.length;
    }
  }
  return count;
}

export function loadDailySyncMeta(): DailySyncMeta {
  const staticCount = countStaticCatalogCards();
  try {
    const raw = localStorage.getItem(DAILY_SYNC_META_KEY);
    if (!raw) {
      return {
        lastSyncDate: '',
        lastRunAtIso: '',
        addedToday: 0,
        totalDiscovered: 0,
        totalCatalogSize: staticCount,
        categoryDiscovered: {},
        dayCycleIndex: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<DailySyncMeta>;
    const lib = loadDailyLibrary();
    return {
      lastSyncDate: parsed.lastSyncDate || '',
      lastRunAtIso: parsed.lastRunAtIso || '',
      addedToday: parsed.addedToday || 0,
      totalDiscovered: lib.length,
      totalCatalogSize: staticCount + lib.length,
      categoryDiscovered: parsed.categoryDiscovered || {},
      dayCycleIndex: parsed.dayCycleIndex || 0,
    };
  } catch {
    return {
      lastSyncDate: '',
      lastRunAtIso: '',
      addedToday: 0,
      totalDiscovered: 0,
      totalCatalogSize: staticCount,
      categoryDiscovered: {},
      dayCycleIndex: 0,
    };
  }
}

function saveDailySyncMeta(meta: DailySyncMeta): void {
  try {
    localStorage.setItem(DAILY_SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export function shouldRunDailySync(): boolean {
  const meta = loadDailySyncMeta();
  return meta.lastSyncDate !== getTodayIso();
}

export function getDiscoveredCardsForDeck(
  category: CategoryName,
  subCategory?: string
): ActivityCard[] {
  if (category === 'Spor') return [];
  const lib = loadDailyLibrary();
  return lib.filter(
    (c) => c.category === category && (!subCategory || c.subCategory === subCategory)
  );
}

/**
 * Automatic daily web discovery routine:
 * Rotates through subcategories and pages across all 8 categories,
 * deduplicates against the existing library + static catalog,
 * and persists every brand-new unique item discovered.
 */
export async function runDailyLibrarySync(
  fetcher: DeckFetcher,
  options?: { force?: boolean; onProgress?: (p: DailyLibraryProgress) => void }
): Promise<DailySyncMeta> {
  const today = getTodayIso();
  const prevMeta = loadDailySyncMeta();
  if (!options?.force && prevMeta.lastSyncDate === today) {
    return prevMeta;
  }

  const baseDate = new Date('2026-01-01T00:00:00Z').getTime();
  const currentDate = new Date(`${today}T00:00:00Z`).getTime();
  const dayNumber = Math.max(0, Math.floor((currentDate - baseDate) / (1000 * 60 * 60 * 24)));
  const cycle = options?.force ? prevMeta.dayCycleIndex + 1 : dayNumber;

  const existingLibrary = loadDailyLibrary();
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();

  // Index static catalog so we never duplicate built-in curated entries
  for (const subMap of Object.values(STATIC_CATALOG)) {
    if (!subMap) continue;
    for (const list of Object.values(subMap)) {
      for (const c of list) {
        seenIds.add(c.id);
        seenTitles.add(normalizeTitleKey(c.title));
      }
    }
  }
  for (const c of existingLibrary) {
    seenIds.add(c.id);
    seenTitles.add(normalizeTitleKey(c.title));
  }

  // Build today's rotating discovery targets across all 8 categories (1–2 rotating subcategories per category)
  const targets: Array<{ category: CategoryName; subCategory: string; page: number }> = [];
  for (const cat of CATEGORIES) {
    if (cat.name === 'Spor') continue;
    const subs = cat.subCategories;
    const primarySub = subs[cycle % subs.length];
    const pageForCat = Math.floor(cycle / Math.max(1, subs.length)) % 5;
    targets.push({ category: cat.name, subCategory: primarySub, page: pageForCat });

    // Extra daily exploration slot for big media categories (Kitap, Film, Dizi)
    if ((cat.name === 'Kitap' || cat.name === 'Film' || cat.name === 'Dizi') && subs.length > 1) {
      const secondarySub = subs[(cycle + 3) % subs.length];
      if (secondarySub !== primarySub) {
        targets.push({ category: cat.name, subCategory: secondarySub, page: pageForCat });
      }
    }
  }

  const newlyAdded: ActivityCard[] = [];
  let done = 0;

  for (const t of targets) {
    options?.onProgress?.({
      done,
      total: targets.length,
      currentLabel: `${t.category} · ${t.subCategory}`,
    });

    try {
      const fetched = await fetcher(t.category, t.subCategory, t.page, Boolean(options?.force));
      // Keep up to 12 fresh unseen items per target slot so daily growth is rich and balanced
      let addedInSlot = 0;
      for (const card of fetched) {
        const key = normalizeTitleKey(card.title);
        if (seenIds.has(card.id) || (key && seenTitles.has(key))) continue;
        seenIds.add(card.id);
        if (key) seenTitles.add(key);
        newlyAdded.push(card);
        addedInSlot += 1;
        if (addedInSlot >= 12) break;
      }
    } catch {
      // Skip any single flaky endpoint gracefully without halting daily sync
    }
    done += 1;
  }

  const updatedLibrary = [...existingLibrary, ...newlyAdded].slice(-MAX_LIBRARY_ITEMS);
  saveDailyLibrary(updatedLibrary);

  const categoryDiscovered: Partial<Record<CategoryName, number>> = {};
  for (const c of updatedLibrary) {
    categoryDiscovered[c.category] = (categoryDiscovered[c.category] || 0) + 1;
  }

  const staticCount = countStaticCatalogCards();
  const nextMeta: DailySyncMeta = {
    lastSyncDate: today,
    lastRunAtIso: new Date().toISOString(),
    addedToday:
      prevMeta.lastSyncDate === today ? prevMeta.addedToday + newlyAdded.length : newlyAdded.length,
    totalDiscovered: updatedLibrary.length,
    totalCatalogSize: staticCount + updatedLibrary.length,
    categoryDiscovered,
    dayCycleIndex: cycle,
  };
  saveDailySyncMeta(nextMeta);

  options?.onProgress?.({
    done: targets.length,
    total: targets.length,
    currentLabel: 'Tamamlandı',
  });

  return nextMeta;
}
