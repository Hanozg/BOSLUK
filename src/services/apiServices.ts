import {
  OFFLINE_BOOK_FALLBACKS,
  OFFLINE_MEAL_FALLBACKS,
  STATIC_CATALOG,
} from '../data/staticCatalog';
import type { ActivityCard, CategoryName } from '../types/bosluk';
import { sanitizeId } from '../types/bosluk';

// ==========================================
// GENİŞLETİLMİŞ TÜRKÇE ÇEVİRİ YARDIMCISI
// ==========================================

const ULKELER: Record<string, string> = {
  Italian: 'İtalyan',
  Mexican: 'Meksika',
  Turkish: 'Türk',
  French: 'Fransız',
  Chinese: 'Çin',
  American: 'Amerikan',
  Indian: 'Hint',
  Japanese: 'Japon',
  British: 'İngiliz',
  Spanish: 'İspanyol',
  Greek: 'Yunan',
  Thai: 'Tayland',
  Canadian: 'Kanada',
  Croatian: 'Hırvat',
  Dutch: 'Hollanda',
  Egyptian: 'Mısır',
  Irish: 'İrlanda',
  Jamaican: 'Jamaika',
  Kenyan: 'Kenya',
  Malaysian: 'Malezya',
  Moroccan: 'Fas',
  Polish: 'Polonya',
  Portuguese: 'Portekiz',
  Russian: 'Rus',
  Tunisian: 'Tunus',
  Vietnamese: 'Vietnam',
  Unknown: 'Dünya',
};

const YEMEK_KATEGORILERI: Record<string, string> = {
  Beef: 'Etli Yemek',
  Chicken: 'Tavuk Yemeği',
  Dessert: 'Tatlı',
  Lamb: 'Kuzu Eti',
  Miscellaneous: 'Çeşitli Lezzetler',
  Pasta: 'Makarna',
  Pork: 'Özel Tarif',
  Seafood: 'Deniz Ürünleri',
  Side: 'Yan Yemek',
  Starter: 'Başlangıç',
  Vegan: 'Vegan',
  Vegetarian: 'Vejetaryen',
  Breakfast: 'Kahvaltılık',
  Goat: 'Keçi Eti',
};

const MALZEME_SOZLUGU: [RegExp, string][] = [
  [/\bextra virgin olive oil\b/gi, 'Sızma Zeytinyağı'],
  [/\bolive oil\b/gi, 'Zeytinyağı'],
  [/\bvegetable oil\b/gi, 'Sıvı Yağ'],
  [/\bunsalted butter\b/gi, 'Tuzsuz Tereyağı'],
  [/\bbutter\b/gi, 'Tereyağı'],
  [/\bchicken breast\b/gi, 'Tavuk Göğsü'],
  [/\bchicken\b/gi, 'Tavuk'],
  [/\bminced beef\b/gi, 'Dana Kıyma'],
  [/\bbeef\b/gi, 'Dana Eti'],
  [/\blamb\b/gi, 'Kuzu Eti'],
  [/\bblack pepper\b/gi, 'Karabiber'],
  [/\bred pepper\b/gi, 'Kırmızı Biber'],
  [/\bgreen pepper\b/gi, 'Yeşil Biber'],
  [/\bpepper\b/gi, 'Biber'],
  [/\bsea salt\b/gi, 'Deniz Tuzu'],
  [/\bsalt\b/gi, 'Tuz'],
  [/\bspring onions\b/gi, 'Taze Soğan'],
  [/\bred onion\b/gi, 'Kırmızı Soğan'],
  [/\bonions?\b/gi, 'Soğan'],
  [/\bgarlic cloves?\b/gi, 'Diş Sarımsak'],
  [/\bgarlic\b/gi, 'Sarımsak'],
  [/\bplain flour\b/gi, 'Un'],
  [/\bself-raising flour\b/gi, 'Kabaran Un'],
  [/\bflour\b/gi, 'Un'],
  [/\bcaster sugar\b/gi, 'İnce Toz Şeker'],
  [/\bbrown sugar\b/gi, 'Esmer Şeker'],
  [/\bicing sugar\b/gi, 'Pudra Şekeri'],
  [/\bsugar\b/gi, 'Şeker'],
  [/\bwater\b/gi, 'Su'],
  [/\bmilk\b/gi, 'Süt'],
  [/\bdouble cream\b/gi, 'Krema'],
  [/\bheavy cream\b/gi, 'Krema'],
  [/\bcream\b/gi, 'Krema'],
  [/\beggs?\b/gi, 'Yumurta'],
  [/\btomato puree\b/gi, 'Domates Salçası'],
  [/\bcherry tomatoes\b/gi, 'Çeri Domates'],
  [/\btomatoes?\b/gi, 'Domates'],
  [/\brice\b/gi, 'Pirinç'],
  [/\bparmesan cheese\b/gi, 'Parmesan Peyniri'],
  [/\bcheddar cheese\b/gi, 'Çedar Peyniri'],
  [/\bcheese\b/gi, 'Peynir'],
  [/\bpotatoes?\b/gi, 'Patates'],
  [/\bcarrots?\b/gi, 'Havuç'],
  [/\blemon juice\b/gi, 'Limon Suyu'],
  [/\blemons?\b/gi, 'Limon'],
  [/\bparsley\b/gi, 'Maydanoz'],
  [/\bbasil\b/gi, 'Fesleğen'],
  [/\bcinnamon\b/gi, 'Tarçın'],
  [/\bdark chocolate\b/gi, 'Bitter Çikolata'],
  [/\bchocolate\b/gi, 'Çikolata'],
  [/\bcocoa powder\b/gi, 'Kakao'],
  [/\bvanilla extract\b/gi, 'Vanilya Özütü'],
  [/\bvanilla\b/gi, 'Vanilya'],
  [/\bbaking powder\b/gi, 'Kabartma Tozu'],
  [/\byeast\b/gi, 'Maya'],
  [/\bhoney\b/gi, 'Bal'],
  [/\byogurt\b/gi, 'Yoğurt'],
  [/\bmushrooms?\b/gi, 'Mantar'],
  [/\bspinach\b/gi, 'Ispanak'],
  [/\bapples?\b/gi, 'Elma'],
  [/\bstrawberries\b/gi, 'Çilek'],
  [/\bbananas?\b/gi, 'Muz'],
  [/\bwalnuts?\b/gi, 'Ceviz'],
  [/\balmonds?\b/gi, 'Badem'],
  [/\bginger\b/gi, 'Zencefil'],
  [/\bcumin\b/gi, 'Kimyon'],
  [/\bpaprika\b/gi, 'Kırmızı Toz Biber'],
  [/\boil\b/gi, 'Yağ'],
];

const OLCEK_SOZLUGU: [RegExp, string][] = [
  [/\btablespoons?\b|\btbsp\.?\b/gi, 'yemek kaşığı'],
  [/\bteaspoons?\b|\btsp\.?\b/gi, 'çay kaşığı'],
  [/\bcups?\b/gi, 'su bardağı'],
  [/\bpinch\b/gi, 'tutam'],
  [/\bcloves?\b/gi, 'diş'],
  [/\bslices?\b/gi, 'dilim'],
  [/\bto taste\b/gi, 'damak tadına göre'],
];

const TARIF_KALIPLARI: [RegExp, string][] = [
  [/preheat the oven to/gi, 'Fırını şu dereceye önceden ısıtın:'],
  [/preheat the oven/gi, 'Fırını önceden ısıtın'],
  [/preheat oven/gi, 'Fırını ısıtın'],
  [/bring a large pot of water to a boil/gi, 'Büyük bir tencere suyu kaynatın'],
  [/bring to a boil/gi, 'Kaynamaya bırakın'],
  [/boil water/gi, 'Suyu kaynatın'],
  [/finely chop/gi, 'İnce ince doğrayın'],
  [/chop the/gi, 'Doğrayın:'],
  [/mix well/gi, 'İyice karıştırın'],
  [/in a large bowl/gi, 'Geniş bir kapta'],
  [/in a bowl/gi, 'Bir kapta'],
  [/heat the oil/gi, 'Yağı ısıtın'],
  [/heat oil/gi, 'Yağı ısıtın'],
  [/melt the butter/gi, 'Tereyağını eritin'],
  [/add the/gi, 'Ekleyin:'],
  [/cook until/gi, 'Şu kıvama gelene kadar pişirin:'],
  [/bake for/gi, 'Şu süre kadar fırınlayın:'],
  [/serve hot/gi, 'Sıcak servis yapın'],
  [/serve warm/gi, 'Ilık servis yapın'],
  [/serve immediately/gi, 'Hemen servis yapın'],
  [/garnish with/gi, 'Şununla süsleyin:'],
  [/season with/gi, 'Baharatlandırın:'],
  [/stir occasionally/gi, 'Ara sıra karıştırın'],
  [/simmer for/gi, 'Kısık ateşte şu kadar kaynatın:'],
  [/simmer/gi, 'Kısık ateşte pişirin'],
  [/remove from the heat|remove from heat/gi, 'Ocaktan alın'],
  [/let it cool|allow to cool/gi, 'Soğumaya bırakın'],
  [/drain and/gi, 'Süzün ve'],
  [/whisk together/gi, 'Birlikte çırpın'],
  [/enjoy!/gi, 'Afiyet olsun!'],
];

export const CeviriYardimcisi = {
  ulkeCevir(ulke: string | null | undefined): string {
    if (!ulke) return 'Dünya';
    return ULKELER[ulke] || ulke;
  },

  kategoriCevir(kat: string | null | undefined): string {
    if (!kat) return 'Yemek';
    return YEMEK_KATEGORILERI[kat] || kat;
  },

  malzemeCevir(ing: string, measure?: string | null): string {
    let trIng = ing.trim();
    for (const [regex, replacement] of MALZEME_SOZLUGU) {
      trIng = trIng.replace(regex, replacement);
    }
    let trOlcek = (measure || '').trim();
    for (const [regex, replacement] of OLCEK_SOZLUGU) {
      trOlcek = trOlcek.replace(regex, replacement);
    }
    return trOlcek ? `${trOlcek} ${trIng}` : trIng;
  },

  tarifAdimlariCevir(raw: string | null | undefined): string[] {
    if (!raw || raw.trim().length < 8) {
      return [
        'Malzemeleri hazırlayıp ölçülerine göre ayırın.',
        'Sırasıyla karıştırarak kısık veya orta ateşte kıvam alana dek pişirin.',
        'Sıcak veya ılık olarak servis edin.',
      ];
    }
    let translated = raw;
    for (const [regex, replacement] of TARIF_KALIPLARI) {
      translated = translated.replace(regex, replacement);
    }
    const paragraphs = translated
      .split(/\r?\n+/)
      .map((line) => line.replace(/^\d+[.)]\s*/, '').trim())
      .filter((line) => line.length > 4);

    if (paragraphs.length > 1) {
      return paragraphs.slice(0, 10);
    }

    return translated
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 6)
      .slice(0, 10);
  },
};

// ==========================================
// CACHE YÖNETİMİ
// ==========================================

const MEMORY_CACHE = new Map<string, ActivityCard[]>();

function readCache(key: string): ActivityCard[] | null {
  if (MEMORY_CACHE.has(key)) return MEMORY_CACHE.get(key) || null;
  try {
    const raw = sessionStorage.getItem(`bosluk_cache_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActivityCard[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      MEMORY_CACHE.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage quota/parse errors
  }
  return null;
}

function writeCache(key: string, items: ActivityCard[]): void {
  MEMORY_CACHE.set(key, items);
  try {
    sessionStorage.setItem(`bosluk_cache_${key}`, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}

export function clearApiCache(): number {
  const count = MEMORY_CACHE.size;
  MEMORY_CACHE.clear();
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('bosluk_cache_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignore
  }
  return count;
}

// ==========================================
// OPENLIBRARY CANLI KİTAP SERVİSİ
// ==========================================

const OPEN_LIBRARY_SUBJECT_MAP: Record<string, string> = {
  Roman: 'fiction',
  Öykü: 'short_stories',
  Klasikler: 'classic_literature',
  Polisiye: 'mystery',
  'Bilim Kurgu': 'science_fiction',
  Fantastik: 'fantasy',
  Dram: 'drama',
  Komedi: 'humor',
  Romantik: 'romance',
  Macera: 'adventure',
  Tarih: 'history',
  Anı: 'memoirs',
  Biyografi: 'biography',
  'Kişisel Gelişim': 'self_help',
  'İş Dünyası': 'economics',
};

const KITAP_CEVIRI: Record<string, string> = {
  'The Great Gatsby': 'Muhteşem Gatsby',
  'To Kill a Mockingbird': 'Bülbülü Öldürmek',
  'Pride and Prejudice': 'Gurur ve Önyargı',
  'Animal Farm': 'Hayvan Çiftliği',
  'Crime and Punishment': 'Suç ve Ceza',
  'The Catcher in the Rye': 'Çavdar Tarlasında Çocuklar',
  'The Hobbit': 'Hobbit',
  'Jane Eyre': 'Jane Eyre',
  'Wuthering Heights': 'Uğultulu Tepeler',
  'The Odyssey': 'Odysseia',
  'Moby Dick': 'Moby Dick',
  'Little Women': 'Küçük Kadınlar',
  'The Picture of Dorian Gray': 'Dorian Gray’in Portresi',
  'Frankenstein': 'Frankenstein',
  'Dracula': 'Drakula',
  'Alice’s Adventures in Wonderland': 'Alice Harikalar Diyarında',
};

const YAZAR_CEVIRI: Record<string, string> = {
  'Fyodor Dostoevsky': 'Fyodor Dostoyevski',
  'Leo Tolstoy': 'Lev Tolstoy',
  'Victor Hugo': 'Victor Hugo',
  'Franz Kafka': 'Franz Kafka',
  'Albert Camus': 'Albert Camus',
  'Jules Verne': 'Jules Verne',
};

const BOOK_DURATIONS: ActivityCard['duration'][] = [
  '15-30 Dakika',
  '30-45 Dakika',
  '1-2 Saat',
  'Tüm Gün!',
];

interface OpenLibraryWork {
  key?: string;
  title?: string;
  authors?: { name?: string }[];
  cover_id?: number;
  first_publish_year?: number;
  edition_count?: number;
}

export async function fetchOpenLibraryBooks(subCategory: string): Promise<ActivityCard[]> {
  const cacheKey = `books_${subCategory}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const subject = OPEN_LIBRARY_SUBJECT_MAP[subCategory] || 'fiction';
  const url = `https://openlibrary.org/subjects/${subject}.json?limit=12`;

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { works?: OpenLibraryWork[] };
    const works = data.works || [];

    const cards: ActivityCard[] = works.slice(0, 12).map((work, idx) => {
      const rawTitle = work.title || 'Bilinmeyen Eser';
      const rawAuthor = work.authors?.[0]?.name || 'Bilinmeyen Yazar';
      const titleTr = KITAP_CEVIRI[rawTitle] || rawTitle;
      const authorTr = YAZAR_CEVIRI[rawAuthor] || rawAuthor;
      const year = work.first_publish_year ? String(work.first_publish_year) : 'Klasik Dönem';
      const editions = work.edition_count ? `${work.edition_count} baskı` : 'Seçkin eser';
      const duration = BOOK_DURATIONS[idx % BOOK_DURATIONS.length];
      const coverUrl = work.cover_id
        ? `https://covers.openlibrary.org/b/id/${work.cover_id}-L.jpg`
        : undefined;

      const rawId = work.key ? work.key.replace(/^\/works\//, '') : `${subject}_${idx}`;

      return {
        id: sanitizeId(`ol_${rawId}`),
        category: 'Kitap',
        subCategory,
        title: `${titleTr} — ${authorTr}`,
        duration,
        summary: `${subCategory} türünde ${authorTr} imzalı seçkin eser (${year}).`,
        backSummary: `“${titleTr}”, ${authorTr} kalemiyle ${subCategory.toLowerCase()} türünde öne çıkan, ilk kez ${year} yılında yayınlanmış (${editions}) güçlü bir eserdir. İlk bölümünden 20–30 dakikalık bir okuma seansı başlatıp notlar alarak keşfe çıkabilirsiniz.`,
        poster: coverUrl,
        timerSeconds: duration === '15-30 Dakika' ? 1200 : 1800,
        metaNote: `OpenLibrary · İlk Baskı: ${year} · ${editions}`,
        source: 'openlibrary',
      };
    });

    if (cards.length > 0) {
      writeCache(cacheKey, cards);
      return cards;
    }
  } catch (err) {
    console.warn('OpenLibrary bağlantısı kurulamadı, çevrimdışı deste kullanılıyor:', err);
  }

  return (
    OFFLINE_BOOK_FALLBACKS[subCategory] || [
      {
        id: sanitizeId(`bk_fallback_${subCategory}`),
        category: 'Kitap',
        subCategory,
        title: `${subCategory} Okuma Seansı — Seçkin Klasik`,
        duration: '30-45 Dakika',
        summary: `${subCategory} türünde sakin bir okuma molası için çevrimdışı öneri.`,
        backSummary: `İnternet bağlantısı şu an OpenLibrary sunucusuna ulaşamadı. Kitaplığınızdan ${subCategory.toLowerCase()} türünde bir eser seçip 25 dakikalık kesintisiz okuma sayacını başlatabilirsiniz.`,
        timerSeconds: 1500,
        metaNote: 'Çevrimdışı Yedek Kart',
        source: 'curated',
      },
    ]
  );
}

// ==========================================
// THEMEALDB CANLI TARİF SERVİSİ (TATLILAR BUG'I ONARILDI!)
// ==========================================

interface MealDBRaw {
  idMeal: string;
  strMeal: string;
  strCategory?: string;
  strArea?: string;
  strInstructions?: string;
  strMealThumb?: string;
  [key: string]: string | null | undefined;
}

const MEAL_CATEGORY_MAP: Record<string, string> = {
  'Ana Yemek': 'Chicken',
  Tatlılar: 'Dessert',
  Kahvaltı: 'Breakfast',
  Vejetaryen: 'Vegetarian',
};

const MEAL_DURATIONS: ActivityCard['duration'][] = [
  '15-30 Dakika',
  '30-45 Dakika',
  '1-2 Saat',
];

function mealToCard(meal: MealDBRaw, subCategory: string, idx: number): ActivityCard {
  const ingredients: string[] = [];
  for (let i = 1; i <= 20; i++) {
    const ing = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];
    if (ing && ing.trim().length > 0) {
      ingredients.push(CeviriYardimcisi.malzemeCevir(ing, measure));
    }
  }

  const steps = CeviriYardimcisi.tarifAdimlariCevir(meal.strInstructions);
  const country = CeviriYardimcisi.ulkeCevir(meal.strArea);
  const categoryLabel = CeviriYardimcisi.kategoriCevir(meal.strCategory || subCategory);
  const duration =
    subCategory === 'Kahvaltı'
      ? '15-30 Dakika'
      : MEAL_DURATIONS[idx % MEAL_DURATIONS.length];

  return {
    id: sanitizeId(`meal_${meal.idMeal || idx}`),
    category: 'Yemek',
    subCategory,
    title: meal.strMeal || 'Lezzetli Tarif',
    duration,
    summary: `${country} Mutfağı · ${categoryLabel} · ${ingredients.length || 6} malzeme`,
    backSummary: `Geleneksel ${country} mutfağından ${categoryLabel.toLowerCase()} kategorisinde öne çıkan bir tarif. Aşağıdaki malzemeleri işaretleyerek adım adım hazırlayabilirsiniz.`,
    poster: meal.strMealThumb || undefined,
    ingredients:
      ingredients.length > 0
        ? ingredients
        : ['Temel mutfak malzemeleri (detay tarifte yer alır)'],
    steps,
    timerSeconds: duration === '15-30 Dakika' ? 1200 : 1800,
    metaNote: `TheMealDB · ${country} Mutfağı · ${categoryLabel}`,
    source: 'themealdb',
  };
}

export async function fetchTheMealDBRecipes(subCategory: string): Promise<ActivityCard[]> {
  const cacheKey = `meals_${subCategory}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const apiCat = MEAL_CATEGORY_MAP[subCategory] || 'Chicken';

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    const listRes = await fetch(
      `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(apiCat)}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timeout);

    if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
    const listJson = (await listRes.json()) as { meals?: MealDBRaw[] | null };
    const summaryMeals = (listJson.meals || []).slice(0, 8);

    // FIX: filter.php does NOT return ingredients or instructions — enrich each meal via lookup.php!
    const detailResults = await Promise.allSettled(
      summaryMeals.map(async (item) => {
        const res = await fetch(
          `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(item.idMeal)}`
        );
        if (!res.ok) return item;
        const detailJson = (await res.json()) as { meals?: MealDBRaw[] | null };
        return detailJson.meals?.[0] || item;
      })
    );

    const enriched: ActivityCard[] = detailResults
      .filter((r): r is PromiseFulfilledResult<MealDBRaw> => r.status === 'fulfilled')
      .map((r, idx) => mealToCard(r.value, subCategory, idx));

    if (enriched.length > 0) {
      writeCache(cacheKey, enriched);
      return enriched;
    }
  } catch (err) {
    console.warn('TheMealDB bağlantısı kurulamadı, çevrimdışı tarifler kullanılıyor:', err);
  }

  return OFFLINE_MEAL_FALLBACKS[subCategory] || OFFLINE_MEAL_FALLBACKS['Ana Yemek'];
}

// ==========================================
// BİRLEŞİK DESTE GETİRİCİ & "BENİ ŞAŞIRT"
// ==========================================

export async function fetchDeckCards(
  category: CategoryName,
  subCategory: string
): Promise<ActivityCard[]> {
  if (category === 'Kitap') {
    return fetchOpenLibraryBooks(subCategory);
  }
  if (category === 'Yemek') {
    return fetchTheMealDBRecipes(subCategory);
  }
  return STATIC_CATALOG[category]?.[subCategory] || [];
}

export function getAllCuratedCards(): ActivityCard[] {
  const all: ActivityCard[] = [];
  for (const subMap of Object.values(STATIC_CATALOG)) {
    if (!subMap) continue;
    for (const list of Object.values(subMap)) {
      all.push(...list);
    }
  }
  for (const list of Object.values(OFFLINE_BOOK_FALLBACKS)) {
    all.push(...list);
  }
  for (const list of Object.values(OFFLINE_MEAL_FALLBACKS)) {
    all.push(...list);
  }
  return all;
}

export function pickSurpriseCard(preferredDuration?: string): ActivityCard {
  const pool = getAllCuratedCards();
  const filtered =
    preferredDuration && preferredDuration !== 'Fark Etmez'
      ? pool.filter((c) => c.duration === preferredDuration)
      : pool;
  const source = filtered.length > 0 ? filtered : pool;
  return source[Math.floor(Math.random() * source.length)];
}
