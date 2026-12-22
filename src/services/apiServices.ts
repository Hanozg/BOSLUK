import {
  EDITORIAL_COVERS,
  OFFLINE_BOOK_FALLBACKS,
  OFFLINE_MEAL_FALLBACKS,
  STATIC_CATALOG,
} from '../data/staticCatalog';
import { generateWorkoutRecipes } from '../data/workoutsCatalog';
import type { ActivityCard, CategoryName } from '../types/bosluk';
import { sanitizeId } from '../types/bosluk';
import { getDiscoveredCardsForDeck, loadDailyLibrary } from './dailyLibrarySync';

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
  [/\bsalmon\b/gi, 'Somon'],
  [/\bshrimp|prawns?\b/gi, 'Karides'],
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
  [/\bdouble cream|heavy cream\b/gi, 'Krema'],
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

const GENRE_TR_MAP: Record<string, string> = {
  Action: 'Aksiyon',
  Adventure: 'Macera',
  Comedy: 'Komedi',
  Drama: 'Dram',
  Fantasy: 'Fantastik',
  Horror: 'Korku',
  Mystery: 'Gizem',
  Psychological: 'Psikolojik',
  Romance: 'Romantik',
  'Sci-Fi': 'Bilim Kurgu',
  'Science-Fiction': 'Bilim Kurgu',
  'Slice of Life': 'Gündelik Yaşam',
  Sports: 'Spor',
  Supernatural: 'Doğaüstü',
  Thriller: 'Gerilim',
  Crime: 'Suç',
  History: 'Tarih',
  Music: 'Müzik',
  Family: 'Aile',
  Documentary: 'Belgesel',
};

function translateGenres(genres?: string[]): string {
  if (!genres || genres.length === 0) return '';
  return genres
    .slice(0, 3)
    .map((g) => GENRE_TR_MAP[g] || g)
    .join(' · ');
}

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
        'Sırasıyla karıştırarak kıvam alana dek pişirin.',
        'Sıcak veya ılık olarak servis edin.',
      ];
    }
    // Split cleanly into crisp steps without mixing partial Turkish/English words;
    // the automatic Turkish translator converts the entire step list cleanly.
    const paragraphs = raw
      .split(/\r?\n+/)
      .map((line) => line.replace(/^\d+[.)]\s*/, '').trim())
      .filter((line) => line.length > 4);

    if (paragraphs.length > 1) return paragraphs.slice(0, 10);

    return raw
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 6)
      .slice(0, 10);
  },
};

function stripHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeCards(cards: ActivityCard[]): ActivityCard[] {
  const seen = new Set<string>();
  const out: ActivityCard[] = [];
  for (const c of cards) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}

// ==========================================
// CACHE YÖNETİMİ
// ==========================================

const MEMORY_CACHE = new Map<string, ActivityCard[]>();

function readCache(key: string): ActivityCard[] | null {
  if (MEMORY_CACHE.has(key)) return MEMORY_CACHE.get(key) || null;
  try {
    const raw = sessionStorage.getItem(`bosluk_v4_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActivityCard[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      MEMORY_CACHE.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeCache(key: string, items: ActivityCard[]): void {
  MEMORY_CACHE.set(key, items);
  try {
    sessionStorage.setItem(`bosluk_v4_${key}`, JSON.stringify(items));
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
      if (
        k &&
        (k.startsWith('bosluk_v4_') ||
          k.startsWith('bosluk_v3_') ||
          k.startsWith('bosluk_cache_'))
      ) {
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
// 1. OPENLIBRARY CANLI KİTAP SERVİSİ (KAPAKLI)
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
  'Wuthering Heights': 'Uğultulu Tepeler',
  'The Odyssey': 'Odysseia',
  'Little Women': 'Küçük Kadınlar',
  'The Picture of Dorian Gray': 'Dorian Gray’in Portresi',
  Dracula: 'Drakula',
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

export async function fetchOpenLibraryBooks(
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const cacheKey = `books_${subCategory}_p${page}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const curated = STATIC_CATALOG.Kitap?.[subCategory] || [];
  const fallbackPool = Object.values(STATIC_CATALOG.Kitap || {}).flat();
  const subject = OPEN_LIBRARY_SUBJECT_MAP[subCategory] || 'fiction';
  const offset = page * 40;
  const url = `https://openlibrary.org/subjects/${subject}.json?limit=50&offset=${offset}`;

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { works?: OpenLibraryWork[] };
    const works = (data.works || []).sort(
      (a, b) => Number(Boolean(b.cover_id)) - Number(Boolean(a.cover_id))
    );

    const liveCards: ActivityCard[] = works.slice(0, 42).map((work, idx) => {
      const rawTitle = work.title || 'Bilinmeyen Eser';
      const author = work.authors?.[0]?.name || 'Bilinmeyen Yazar';
      const titleTr = KITAP_CEVIRI[rawTitle] || rawTitle;
      const year = work.first_publish_year ? String(work.first_publish_year) : 'Klasik Dönem';
      const editions = work.edition_count ? `${work.edition_count} baskı` : 'Seçkin eser';
      const duration = BOOK_DURATIONS[idx % BOOK_DURATIONS.length];
      const coverUrl = work.cover_id
        ? `https://covers.openlibrary.org/b/id/${work.cover_id}-L.jpg?default=false`
        : undefined;
      const rawId = work.key ? work.key.replace(/^\/works\//, '') : `${subject}_${offset}_${idx}`;

      return {
        id: sanitizeId(`ol_${rawId}`),
        category: 'Kitap',
        subCategory,
        title: `${titleTr} — ${author}`,
        duration,
        summary: `${subCategory} · ${author} · İlk baskı ${year} (${editions}).`,
        backSummary: `“${titleTr}”, ${author} imzasıyla ${subCategory.toLowerCase()} türünde öne çıkan, ${year} tarihli (${editions}) güçlü bir eserdir. Yerleşik okuma sayacını başlatıp 20–30 dakikalık kesintisiz bir okuma seansı yapabilirsin.`,
        poster: coverUrl,
        posterFit: 'poster',
        timerSeconds: duration === '15-30 Dakika' ? 1200 : 1800,
        metaNote: `OpenLibrary · ${year} · ${editions}`,
        webSourceLabel: 'OpenLibrary',
        source: 'openlibrary',
      };
    });

    const merged = dedupeCards([...curated, ...liveCards]);
    if (merged.length > 0) {
      writeCache(cacheKey, merged);
      return merged;
    }
  } catch (err) {
    console.warn('OpenLibrary bağlantısı kurulamadı:', err);
  }

  return curated.length > 0
    ? curated
    : fallbackPool.length > 0
    ? fallbackPool.slice(0, 12)
    : OFFLINE_BOOK_FALLBACKS[subCategory] || OFFLINE_BOOK_FALLBACKS.Roman;
}

// ==========================================
// 2. APPLE FILM ARŞİVİ CANLI FİLM POSTERLERİ
// ==========================================

const ITUNES_MOVIE_GENRE_MAP: Record<string, number> = {
  Aksiyon: 4401,
  Dram: 4406,
  Komedi: 4404,
  'Gerilim & Gizem': 4416,
  Korku: 4408,
  Macera: 4401,
  Romantik: 4412,
  'Bilim Kurgu': 4413,
  Fantastik: 4413,
  Belgesel: 4405,
  Animasyon: 4402, // Real Apple Anime feed (plus 4410 Kids & Family merged below)
  Müzikal: 4411,
};

interface ITunesEntry {
  id?: { attributes?: { 'im:id'?: string } };
  'im:name'?: { label?: string };
  'im:artist'?: { label?: string };
  'im:image'?: { label?: string }[];
  'im:releaseDate'?: { attributes?: { label?: string } };
  summary?: { label?: string };
  category?: { attributes?: { label?: string } };
}

function mapItunesEntriesToCards(
  entries: ITunesEntry[],
  subCategory: string,
  genreId: number
): ActivityCard[] {
  return entries.map((entry, idx) => {
    const idRaw = entry.id?.attributes?.['im:id'] || `${genreId}_${idx}`;
    const title = entry['im:name']?.label || 'Seçkin Film';
    const director = entry['im:artist']?.label || 'Sinema Yönetmeni';
    const release = entry['im:releaseDate']?.attributes?.label || 'Güncel';
    const images = entry['im:image'] || [];
    const largestImg = images[images.length - 1]?.label;
    const poster = largestImg
      ? largestImg.replace(/\d+x\d+bb\.(png|jpg)/i, '400x600bb.jpg')
      : undefined;
    const rawSummary = stripHtml(entry.summary?.label);
    const shortSummary =
      rawSummary.length > 140
        ? `${rawSummary.slice(0, 137)}...`
        : rawSummary || `${director} imzalı ${subCategory.toLowerCase()} filmi (${release}).`;

    return {
      id: sanitizeId(`mov_${idRaw}`),
      category: 'Film',
      subCategory,
      title,
      duration: idx % 4 === 0 ? 'Tüm Gün!' : '1-2 Saat',
      summary: shortSummary,
      backSummary:
        rawSummary ||
        `${title}, ${director} yönetiminde ${subCategory.toLowerCase()} türünde öne çıkan güncel bir sinema yapımıdır (${release}).`,
      poster,
      posterFit: 'poster',
      metaNote: `Yönetmen: ${director} · ${release}`,
      webSourceLabel: genreId === 4402 ? 'Apple Anime Arşivi' : 'Apple Film Arşivi',
      chartRank: idx + 1,
      source: 'itunes',
    };
  });
}

export async function fetchLiveMovies(
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const cacheKey = `movies_${subCategory}_p${page}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const genreId = ITUNES_MOVIE_GENRE_MAP[subCategory] || 4406;
  const limitCount = Math.min(80, 30 + page * 20);
  const curated = STATIC_CATALOG.Film?.[subCategory] || [];

  try {
    const fetchGenre = async (gId: number) => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      const res = await fetch(
        `https://itunes.apple.com/us/rss/topmovies/limit=${limitCount}/genre=${gId}/json`,
        { signal: controller.signal }
      );
      window.clearTimeout(timeout);
      if (!res.ok) return [] as ActivityCard[];
      const json = (await res.json()) as { feed?: { entry?: ITunesEntry[] } };
      return mapItunesEntriesToCards(json.feed?.entry || [], subCategory, gId);
    };

    let liveCards: ActivityCard[] = [];
    if (subCategory === 'Animasyon') {
      // Combine Anime (4402) + Kids & Family (4410) alongside our curated Pixar/Ghibli/Disney classics
      const [animeCards, familyCards] = await Promise.all([
        fetchGenre(4402),
        fetchGenre(4410),
      ]);
      liveCards = [...animeCards, ...familyCards];
    } else {
      liveCards = await fetchGenre(genreId);
    }

    const merged =
      subCategory === 'Animasyon'
        ? dedupeCards([...curated, ...liveCards])
        : dedupeCards([...liveCards, ...curated]);

    if (merged.length > 0) {
      writeCache(cacheKey, merged);
      return merged;
    }
  } catch (err) {
    console.warn('Canlı film akışı alınamadı:', err);
  }

  return curated;
}

// ==========================================
// 3. TVMAZE CANLI DİZİ KAPAKLARI & PUANLARI
// ==========================================

interface TVMazeShow {
  id: number;
  name: string;
  type?: string;
  genres?: string[];
  runtime?: number | null;
  averageRuntime?: number | null;
  premiered?: string | null;
  rating?: { average?: number | null };
  image?: { medium?: string; original?: string } | null;
  summary?: string | null;
}

const TVMAZE_PAGE_CACHE = new Map<number, TVMazeShow[]>();

async function fetchTVMazePage(page: number): Promise<TVMazeShow[]> {
  if (TVMAZE_PAGE_CACHE.has(page)) return TVMAZE_PAGE_CACHE.get(page) || [];
  const res = await fetch(`https://api.tvmaze.com/shows?page=${page}`);
  if (!res.ok) throw new Error(`TVMaze HTTP ${res.status}`);
  const data = (await res.json()) as TVMazeShow[];
  TVMAZE_PAGE_CACHE.set(page, data);
  return data;
}

function matchesDiziSubCategory(show: TVMazeShow, subCategory: string): boolean {
  const genres = (show.genres || []).map((g) => g.toLowerCase());
  const type = (show.type || '').toLowerCase();
  const runtime = show.averageRuntime || show.runtime || 45;

  switch (subCategory) {
    case 'Mini Dizi':
      return genres.includes('history') || genres.includes('war') || genres.includes('thriller') || runtime >= 55;
    case 'Antoloji':
      return genres.includes('science-fiction') || genres.includes('horror') || genres.includes('mystery');
    case 'Gençlik':
      return genres.includes('adventure') || genres.includes('fantasy') || genres.includes('family') || genres.includes('romance');
    case 'Komedi (Sitcom)':
      return genres.includes('comedy');
    case 'Dram':
      return genres.includes('drama');
    case 'Reality Show':
      return type.includes('reality') || type.includes('documentary') || genres.includes('food') || genres.includes('music');
    case 'Prosedürel Drama':
      return genres.includes('crime') || genres.includes('medical') || genres.includes('legal') || genres.includes('espionage');
    default:
      return true;
  }
}

export async function fetchLiveTvShows(
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const cacheKey = `tv_${subCategory}_p${page}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const curated = STATIC_CATALOG.Dizi?.[subCategory] || [];

  try {
    const shows = await fetchTVMazePage(page);
    const matched = shows
      .filter((s) => Boolean(s.image?.medium || s.image?.original) && matchesDiziSubCategory(s, subCategory))
      .sort((a, b) => (b.rating?.average || 0) - (a.rating?.average || 0))
      .slice(0, 24);

    const liveCards: ActivityCard[] = matched.map((show) => {
      const rt = show.averageRuntime || show.runtime || 45;
      const duration: ActivityCard['duration'] =
        rt <= 30 ? '15-30 Dakika' : rt <= 48 ? '30-45 Dakika' : '1-2 Saat';
      const year = show.premiered ? show.premiered.slice(0, 4) : 'Dizi';
      const ratingStr = show.rating?.average ? `★ ${show.rating.average.toFixed(1)}` : 'Popüler';
      const cleanSummary = stripHtml(show.summary);
      const shortSummary =
        cleanSummary.length > 140
          ? `${cleanSummary.slice(0, 137)}...`
          : cleanSummary || `${subCategory} kategorisinde öne çıkan dizi (${year}).`;

      return {
        id: sanitizeId(`tv_${show.id}`),
        category: 'Dizi',
        subCategory,
        title: show.name,
        duration,
        summary: shortSummary,
        backSummary:
          cleanSummary ||
          `${show.name}, ${year} yılında başlayan ve bölüm başı ortalama ${rt} dakika süren (${ratingStr}) popüler bir dizidir.`,
        poster: show.image?.original || show.image?.medium,
        posterFit: 'poster',
        metaNote: `TVMaze ${ratingStr} · ${year} · ~${rt} dk`,
        webSourceLabel: 'TVMaze Canlı',
        rating: show.rating?.average ? Number(show.rating.average.toFixed(1)) : undefined,
        ratingScale: show.rating?.average ? 10 : undefined,
        ratingSource: show.rating?.average ? 'TVMaze' : undefined,
        source: 'tvmaze',
      };
    });

    const merged = dedupeCards([...liveCards, ...curated]);
    if (merged.length > 0) {
      writeCache(cacheKey, merged);
      return merged;
    }
  } catch (err) {
    console.warn('TVMaze canlı akışı alınamadı:', err);
  }

  return curated;
}

// ==========================================
// 4. THEMEALDB CANLI TARİF & FOTOĞRAF SERVİSİ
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
  'Ana Yemek': 'Beef',
  Tatlılar: 'Dessert',
  Kahvaltı: 'Breakfast',
  Vejetaryen: 'Vegetarian',
  'Deniz Ürünleri': 'Seafood',
  Makarna: 'Pasta',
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
    subCategory === 'Kahvaltı' ? '15-30 Dakika' : MEAL_DURATIONS[idx % MEAL_DURATIONS.length];

  return {
    id: sanitizeId(`meal_${meal.idMeal || idx}`),
    category: 'Yemek',
    subCategory,
    title: meal.strMeal || 'Lezzetli Tarif',
    duration,
    summary: `${country} Mutfağı · ${categoryLabel} · ${ingredients.length || 6} malzeme`,
    backSummary: `Geleneksel ${country} mutfağından ${categoryLabel.toLowerCase()} kategorisinde öne çıkan tarif. Aşağıdaki malzemeleri işaretleyerek adım adım hazırlayabilirsin.`,
    poster: meal.strMealThumb || undefined,
    posterFit: 'cover',
    ingredients: ingredients.length > 0 ? ingredients : ['Temel mutfak malzemeleri'],
    steps,
    timerSeconds: duration === '15-30 Dakika' ? 1200 : 1800,
    metaNote: `TheMealDB · ${country} Mutfağı · ${categoryLabel}`,
    webSourceLabel: 'TheMealDB',
    source: 'themealdb',
  };
}

export async function fetchTheMealDBRecipes(
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const cacheKey = `meals_${subCategory}_p${page}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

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
    const allMeals = listJson.meals || [];
    const start = (page * 12) % Math.max(1, allMeals.length);
    const slice = allMeals.slice(start, start + 14);

    const detailResults = await Promise.allSettled(
      slice.map(async (item) => {
        const res = await fetch(
          `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(item.idMeal)}`
        );
        if (!res.ok) return item;
        const detailJson = (await res.json()) as { meals?: MealDBRaw[] | null };
        return detailJson.meals?.[0] || item;
      })
    );

    const enriched = detailResults
      .filter((r): r is PromiseFulfilledResult<MealDBRaw> => r.status === 'fulfilled')
      .map((r, idx) => mealToCard(r.value, subCategory, idx));

    if (enriched.length > 0) {
      writeCache(cacheKey, enriched);
      return enriched;
    }
  } catch (err) {
    console.warn('TheMealDB bağlantısı kurulamadı:', err);
  }

  return OFFLINE_MEAL_FALLBACKS[subCategory] || OFFLINE_MEAL_FALLBACKS['Ana Yemek'];
}

// ==========================================
// 5. SATRANÇ, SPOR, SUDOKU, ÖRGÜ — CANLI WEB ARAŞTIRMASI (VİKİPEDİ TR + OPENLIBRARY REHBERLERİ)
// ==========================================

interface HobbyWebConfig {
  wikiQuery: string;
  openLibrarySubject: string;
  fallbackCover: string;
  defaultTimer: number;
}

const HOBBY_WEB_MAP: Record<string, HobbyWebConfig> = {
  'Satranç::Açılışlar': {
    wikiQuery: 'satranç açılışı gambit',
    openLibrarySubject: 'chess',
    fallbackCover: EDITORIAL_COVERS.chess,
    defaultTimer: 900,
  },
  'Satranç::Oyun Sonu': {
    wikiQuery: 'satranç oyun sonu mat',
    openLibrarySubject: 'chess',
    fallbackCover: EDITORIAL_COVERS.chess,
    defaultTimer: 900,
  },
  'Satranç::Taktik Motifler': {
    wikiQuery: 'satranç taktik çatal açmaz',
    openLibrarySubject: 'chess',
    fallbackCover: EDITORIAL_COVERS.chess,
    defaultTimer: 900,
  },
  'Spor::Kardiyo': {
    wikiQuery: 'aerobik kardiyo egzersiz koşu',
    openLibrarySubject: 'physical_fitness',
    fallbackCover: EDITORIAL_COVERS.sport,
    defaultTimer: 1200,
  },
  'Spor::Esneme': {
    wikiQuery: 'esneme yoga pilates mobilite',
    openLibrarySubject: 'yoga',
    fallbackCover: EDITORIAL_COVERS.sport,
    defaultTimer: 900,
  },
  'Spor::Güç & Core': {
    wikiQuery: 'kalistenik vücut ağırlığı antrenman plank',
    openLibrarySubject: 'exercise',
    fallbackCover: EDITORIAL_COVERS.sport,
    defaultTimer: 900,
  },
  'Sudoku::Kolay': {
    wikiQuery: 'sudoku mantık bulmacası',
    openLibrarySubject: 'sudoku',
    fallbackCover: EDITORIAL_COVERS.sudoku,
    defaultTimer: 900,
  },
  'Sudoku::Orta': {
    wikiQuery: 'sudoku kakuro zeka bulmacası',
    openLibrarySubject: 'puzzles',
    fallbackCover: EDITORIAL_COVERS.sudoku,
    defaultTimer: 1500,
  },
  'Sudoku::Zor': {
    wikiQuery: 'matematiksel bulmaca sudoku algoritma',
    openLibrarySubject: 'sudoku',
    fallbackCover: EDITORIAL_COVERS.sudoku,
    defaultTimer: 2100,
  },
  'Örgü::Atkı ve Bere': {
    wikiQuery: 'örgü şiş yün tekstil',
    openLibrarySubject: 'knitting',
    fallbackCover: EDITORIAL_COVERS.knitting,
    defaultTimer: 1800,
  },
  'Örgü::Amigurumi': {
    wikiQuery: 'amigurumi tığ işi örgü',
    openLibrarySubject: 'crochet',
    fallbackCover: EDITORIAL_COVERS.knitting,
    defaultTimer: 1800,
  },
  'Örgü::Ev Dekor': {
    wikiQuery: 'makrome dokuma el sanatları',
    openLibrarySubject: 'crafts',
    fallbackCover: EDITORIAL_COVERS.knitting,
    defaultTimer: 1500,
  },
};

interface WikiPageItem {
  pageid: number;
  title: string;
  extract?: string;
  thumbnail?: { source?: string };
}

export async function fetchLiveHobbyCards(
  category: CategoryName,
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const cacheKey = `hobby_${category}_${subCategory}_p${page}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const curated = STATIC_CATALOG[category]?.[subCategory] || [];
  const cfg = HOBBY_WEB_MAP[`${category}::${subCategory}`];
  if (!cfg) return curated;

  const liveCards: ActivityCard[] = [];

  // 1) Turkish Wikipedia live articles + real Wikimedia thumbnails
  try {
    const offset = page * 8;
    const wikiUrl = `https://tr.wikipedia.org/w/api.php?origin=*&action=query&generator=search&gsrsearch=${encodeURIComponent(
      cfg.wikiQuery
    )}&gsrlimit=8&gsroffset=${offset}&prop=pageimages|extracts&exintro=1&explaintext=1&pithumbsize=800&format=json`;
    const res = await fetch(wikiUrl);
    if (res.ok) {
      const json = (await res.json()) as { query?: { pages?: Record<string, WikiPageItem> } };
      const pages = Object.values(json.query?.pages || {});
      pages.forEach((p, idx) => {
        const extract = (p.extract || '').trim();
        if (extract.length < 30) return;
        const shortSummary =
          extract.length > 140 ? `${extract.slice(0, 137)}...` : extract;
        liveCards.push({
          id: sanitizeId(`wiki_${p.pageid}`),
          category,
          subCategory,
          title: p.title,
          duration: idx % 2 === 0 ? '15-30 Dakika' : '30-45 Dakika',
          summary: shortSummary,
          backSummary: extract.slice(0, 1200),
          poster: p.thumbnail?.source || cfg.fallbackCover,
          posterFit: 'cover',
          timerSeconds: cfg.defaultTimer,
          metaNote: `Vikipedi TR · Canlı Web Araştırması`,
          webSourceLabel: 'Vikipedi TR',
          source: 'wikipedia',
        });
      });
    }
  } catch (err) {
    console.warn('Vikipedi TR canlı arama atlandı:', err);
  }

  // 2) OpenLibrary visual hobby guides with real book covers
  try {
    const olOffset = page * 8;
    const olUrl = `https://openlibrary.org/subjects/${cfg.openLibrarySubject}.json?limit=12&offset=${olOffset}`;
    const res = await fetch(olUrl);
    if (res.ok) {
      const data = (await res.json()) as { works?: OpenLibraryWork[] };
      const withCovers = (data.works || []).filter((w) => Boolean(w.cover_id)).slice(0, 8);
      withCovers.forEach((w, idx) => {
        const title = w.title || `${category} Rehberi`;
        const author = w.authors?.[0]?.name || 'Uzman Rehber';
        const year = w.first_publish_year ? String(w.first_publish_year) : 'Rehber';
        const rawId = w.key ? w.key.replace(/^\/works\//, '') : `${category}_${olOffset}_${idx}`;
        liveCards.push({
          id: sanitizeId(`hguide_${rawId}`),
          category,
          subCategory,
          title: `${title} — ${author}`,
          duration: idx % 2 === 0 ? '30-45 Dakika' : '1-2 Saat',
          summary: `${category} (${subCategory}) alanında görsel rehber kitap (${year}).`,
          backSummary: `“${title}”, ${author} tarafından hazırlanan ve ${category.toLowerCase()} alanında pratik teknikler sunan uluslararası bir başvuru kaynağıdır. Yerleşik odak sayacını kullanarak pratiğe geçebilirsin.`,
          poster: `https://covers.openlibrary.org/b/id/${w.cover_id}-L.jpg?default=false`,
          posterFit: 'poster',
          timerSeconds: cfg.defaultTimer,
          metaNote: `OpenLibrary Rehber · ${year}`,
          webSourceLabel: 'OpenLibrary Rehber',
          source: 'openlibrary',
        });
      });
    }
  } catch (err) {
    console.warn('OpenLibrary hobi rehberleri alınamadı:', err);
  }

  const merged = dedupeCards([...curated, ...liveCards]);
  if (merged.length > 0) {
    writeCache(cacheKey, merged);
  }
  return merged;
}

// ==========================================
// 6. ANİLİST CANLI ANİME, MANGA & MANHWA SERVİSİ
// ==========================================

interface AniListMedia {
  id: number;
  title?: { english?: string | null; romaji?: string | null };
  description?: string | null;
  averageScore?: number | null;
  coverImage?: { extraLarge?: string | null; large?: string | null };
  episodes?: number | null;
  chapters?: number | null;
  genres?: string[];
  startDate?: { year?: number | null };
  countryOfOrigin?: string | null;
  format?: string | null;
}

const ANILIST_SUBCATEGORY_VARS: Record<
  string,
  { type: 'ANIME' | 'MANGA'; countryOfOrigin?: string; genreIn?: string[]; sort: string[] }
> = {
  'Anime (Shounen)': { type: 'ANIME', genreIn: ['Action', 'Adventure'], sort: ['POPULARITY_DESC'] },
  'Anime (Seinen)': { type: 'ANIME', genreIn: ['Psychological', 'Thriller'], sort: ['SCORE_DESC'] },
  'Anime (Slice of Life)': { type: 'ANIME', genreIn: ['Slice of Life'], sort: ['SCORE_DESC'] },
  'Anime (Fantastik)': { type: 'ANIME', genreIn: ['Fantasy'], sort: ['SCORE_DESC'] },
  Manga: { type: 'MANGA', countryOfOrigin: 'JP', sort: ['SCORE_DESC'] },
  Manhwa: { type: 'MANGA', countryOfOrigin: 'KR', sort: ['SCORE_DESC'] },
  Webtoon: { type: 'MANGA', countryOfOrigin: 'KR', sort: ['POPULARITY_DESC'] },
  Romantik: { type: 'ANIME', genreIn: ['Romance'], sort: ['SCORE_DESC'] },
};

export async function fetchLiveAnimeManga(
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const cacheKey = `anime_${subCategory}_p${page}`;
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const curated = STATIC_CATALOG['Anime & Manga']?.[subCategory] || [];
  const cfg = ANILIST_SUBCATEGORY_VARS[subCategory] || ANILIST_SUBCATEGORY_VARS['Anime (Shounen)'];

  const query = `
    query ($page: Int, $perPage: Int, $type: MediaType, $sort: [MediaSort], $country: CountryCode, $genres: [String]) {
      Page(page: $page, perPage: $perPage) {
        media(type: $type, sort: $sort, countryOfOrigin: $country, genre_in: $genres, isAdult: false) {
          id
          title { english romaji }
          description(asHtml: false)
          averageScore
          coverImage { extraLarge large }
          episodes
          chapters
          genres
          startDate { year }
          countryOfOrigin
          format
        }
      }
    }
  `;

  const variables: Record<string, unknown> = {
    page: page + 1,
    perPage: 20,
    type: cfg.type,
    sort: cfg.sort,
  };
  if (cfg.countryOfOrigin) variables.country = cfg.countryOfOrigin;
  if (cfg.genreIn) variables.genres = cfg.genreIn;

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8500);
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { Page?: { media?: AniListMedia[] } } };
    const mediaList = json.data?.Page?.media || [];

    const liveCards: ActivityCard[] = mediaList.map((item) => {
      const title = item.title?.english || item.title?.romaji || 'Anime & Manga';
      const cleanDesc = stripHtml(item.description);
      const shortSummary =
        cleanDesc.length > 140
          ? `${cleanDesc.slice(0, 137)}...`
          : cleanDesc || `${subCategory} kategorisinde öne çıkan yapım.`;
      const year = item.startDate?.year ? String(item.startDate.year) : '';
      const countLabel =
        cfg.type === 'ANIME'
          ? item.episodes
            ? `${item.episodes} Bölüm`
            : 'Anime'
          : item.chapters
          ? `${item.chapters} Bölüm`
          : item.countryOfOrigin === 'KR'
          ? 'Manhwa'
          : 'Manga';
      const originLabel =
        item.countryOfOrigin === 'KR' ? 'Kore' : item.countryOfOrigin === 'JP' ? 'Japonya' : 'Asya';
      const duration: ActivityCard['duration'] =
        cfg.type === 'MANGA'
          ? '1-2 Saat'
          : item.episodes && item.episodes <= 13
          ? '1-2 Saat'
          : 'Tüm Gün!';
      const score =
        typeof item.averageScore === 'number' && item.averageScore > 0
          ? Math.round((item.averageScore / 10) * 10) / 10
          : undefined;

      const genreTr = translateGenres(item.genres);
      return {
        id: sanitizeId(`ani_${item.id}`),
        category: 'Anime & Manga',
        subCategory,
        title,
        duration,
        summary: shortSummary,
        backSummary:
          cleanDesc ||
          `${title}, ${originLabel} çıkışlı ve ${subCategory.toLowerCase()} türünde öne çıkan popüler bir yapımdır.`,
        poster: item.coverImage?.extraLarge || item.coverImage?.large || undefined,
        posterFit: 'poster',
        timerSeconds: 1500,
        metaNote: `AniList · ${originLabel} · ${countLabel}${genreTr ? ` · ${genreTr}` : ''}${year ? ` · ${year}` : ''}`,
        webSourceLabel:
          item.countryOfOrigin === 'KR'
            ? 'AniList Manhwa'
            : cfg.type === 'MANGA'
            ? 'AniList Manga'
            : 'AniList Anime',
        rating: score,
        ratingScale: score !== undefined ? 10 : undefined,
        ratingSource: score !== undefined ? 'AniList' : undefined,
        source: 'anilist',
      };
    });

    const merged = dedupeCards([...curated, ...liveCards]);
    if (merged.length > 0) {
      writeCache(cacheKey, merged);
      return merged;
    }
  } catch (err) {
    console.warn('AniList canlı akışı alınamadı:', err);
  }

  return curated;
}

// ==========================================
// RASTGELE & AZ BİLİNEN MÜZİSYENLER (Müzik)
// ==========================================

const OBSCURE_MUSIC_SEEDS: Record<string, string[]> = {
  'Bağımsız / Indie': [
    'bedroom pop indie',
    'unsigned indie band',
    'diy shoegaze demo',
    'dream pop cassette',
    'indie tape ep',
    'underground indie',
  ],
  'Lo-Fi & Chill': [
    'lofi tape beats',
    'rainy study beat',
    'analog cassette chill',
    'bedroom lofi instrumental',
    'chillhop vinyl',
    'dusty beats ep',
  ],
  'Akustik & Folk': [
    'independent acoustic folk',
    'campfire folk demo',
    'indie singer songwriter',
    'chamber folk session',
    'fingerstyle guitar ep',
    'nordic indie folk',
  ],
  'Elektronik / Synth': [
    'underground synthwave',
    'modular synth jam',
    'analog synth ambient',
    'minimal techno ep',
    'vaporwave cassette',
    'idm electronic indie',
  ],
  'Caz & Enstrümantal': [
    'independent jazz trio',
    'underground nu jazz',
    'midnight saxophone quartet',
    'spiritual jazz live',
    'gypsy guitar trio',
    'modal jazz quartet',
  ],
  'Alternatif Rock': [
    'underground post rock',
    'math rock ep',
    'garage rock demo',
    'krautrock psychedelic',
    'indie post punk',
    'noise pop band',
  ],
  'Anadolu Psikedelik': [
    'anatolian psych',
    'baglama indie',
    'turkish psychedelic',
    'anadolu folk rock',
    'istanbul indie',
    'saz groove',
  ],
  'Ortam / Ambient': [
    'field recording ambient',
    'drone ambient tape',
    'sleep ambient piano',
    'space ambient modular',
    'rain forest ambient',
    'minimal piano ambient',
  ],
};

const MAINSTREAM_SKIP = new Set([
  'various artists',
  'taylor swift',
  'drake',
  'ed sheeran',
  'billie eilish',
  'the weeknd',
  'dua lipa',
  'ariana grande',
  'beyonce',
  'beyoncé',
  'justin bieber',
  'eminem',
  'kanye west',
  'bad bunny',
  'coldplay',
  'imagine dragons',
  'bruno mars',
  'rihanna',
  'adele',
  'maroon 5',
  'katy perry',
  'post malone',
]);

interface ITunesMusicTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  releaseDate?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  trackTimeMillis?: number;
}

export async function fetchObscureMusicFromWeb(
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const curated = STATIC_CATALOG.Müzik?.[subCategory] || [];
  const seeds = OBSCURE_MUSIC_SEEDS[subCategory] || OBSCURE_MUSIC_SEEDS['Bağımsız / Indie'];

  // Pick a varied seed query so repeated fetches surface completely different unknown musicians
  const randomIdx = forceRefresh
    ? Math.floor(Math.random() * seeds.length)
    : (page + Math.floor(Math.random() * seeds.length)) % seeds.length;
  const term = seeds[randomIdx];
  const randomOffset = forceRefresh ? Math.floor(Math.random() * 45) : page * 12;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      term
    )}&media=music&entity=song&limit=45&offset=${randomOffset}`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return curated;

    const json = (await res.json()) as { results?: ITunesMusicTrack[] };
    const results = Array.isArray(json.results) ? json.results : [];

    // Filter out mainstream / compilation duplicates and pick 1 song per unknown artist
    const seenArtists = new Set<string>();
    const candidates: ITunesMusicTrack[] = [];

    for (const item of results) {
      const artist = (item.artistName || '').trim();
      const track = (item.trackName || '').trim();
      if (!artist || !track) continue;
      const lowerArtist = artist.toLowerCase();
      if (MAINSTREAM_SKIP.has(lowerArtist) || lowerArtist.includes('soundtrack')) continue;
      if (seenArtists.has(lowerArtist)) continue;
      seenArtists.add(lowerArtist);
      candidates.push(item);
    }

    // Random Fisher-Yates shuffle to guarantee truly random obscure discovery
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const picked: ActivityCard[] = candidates.slice(0, 14).map((item, idx) => {
      const artist = (item.artistName || 'Bağımsız Sanatçı').trim();
      const track = (item.trackName || 'İsimsiz Parça').trim();
      const album = (item.collectionName || 'Bağımsız Kayıt').trim();
      const year = item.releaseDate ? item.releaseDate.slice(0, 4) : '';
      const rawArt = item.artworkUrl100 || '';
      const highResArt = rawArt ? rawArt.replace(/100x100bb/i, '600x600bb') : undefined;
      const genre = item.primaryGenreName || subCategory;
      const minutes = item.trackTimeMillis
        ? Math.max(1, Math.round(item.trackTimeMillis / 60000))
        : 3;
      const cardId = sanitizeId(`muz_${item.trackId || `${subCategory}_${idx}_${Date.now()}`}`);
      const safePreview =
        item.previewUrl && /^https:\/\//i.test(item.previewUrl) ? item.previewUrl : undefined;
      const safeLink =
        item.trackViewUrl && /^https:\/\//i.test(item.trackViewUrl) ? item.trackViewUrl : undefined;

      return {
        id: cardId,
        category: 'Müzik',
        subCategory,
        title: `${track} — ${artist}`,
        duration: '15-30 Dakika',
        summary: `Rastgele keşfedilen bağımsız müzisyen (${genre}${year ? `, ${year}` : ''}). Albüm: ${album}.`,
        backSummary: `Ana akım listelerin dışından senin için rastgele seçilen bir keşif: "${track}" (${artist}). "${album}" kaydından yaklaşık ${minutes} dakikalık bu parçayı 30 saniyelik önizlemeyle dinleyebilir, beğenirsen sanatçının diğer işlerine göz atabilirsin.`,
        steps: [
          'Aşağıdaki "Dinle" butonuyla 30 saniyelik önizlemeyi başlat.',
          'Parçanın atmosferini ve enstrüman kullanımını dinleyerek keşfet.',
          'Beğenirsen kartı favorilerine ekle ya da "Web’den Yeni Çek" ile başka bir bilinmeyen sanatçıya geç.',
        ],
        poster: highResArt,
        posterFit: 'poster',
        audioPreviewUrl: safePreview,
        externalUrl: safeLink,
        creatorName: artist,
        timerSeconds: Math.max(180, minutes * 60),
        metaNote: `${genre}${year ? ` · ${year}` : ''} · Rastgele Keşif`,
        webSourceLabel: 'Bağımsız Müzik',
        source: 'itunes_music',
      };
    });

    if (picked.length > 0) {
      return dedupeCards([...picked, ...curated]);
    }
  } catch (err) {
    console.warn('Rastgele müzik akışı alınamadı:', err);
  }

  return curated;
}

// ==========================================
// BİRLEŞİK CANLI DESTE GETİRİCİ & "BENİ ŞAŞIRT"
// ==========================================

export async function fetchRawDeckForSync(
  category: CategoryName,
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  let cards: ActivityCard[];
  if (category === 'Kitap') {
    cards = await fetchOpenLibraryBooks(subCategory, page, forceRefresh);
  } else if (category === 'Film') {
    cards = await fetchLiveMovies(subCategory, page, forceRefresh);
  } else if (category === 'Dizi') {
    cards = await fetchLiveTvShows(subCategory, page, forceRefresh);
  } else if (category === 'Yemek') {
    cards = await fetchTheMealDBRecipes(subCategory, page, forceRefresh);
  } else if (category === 'Anime & Manga') {
    cards = await fetchLiveAnimeManga(subCategory, page, forceRefresh);
  } else if (category === 'Müzik') {
    cards = await fetchObscureMusicFromWeb(subCategory, page, forceRefresh);
  } else if (category === 'Spor') {
    cards = generateWorkoutRecipes(subCategory, page);
  } else {
    cards = await fetchLiveHobbyCards(category, subCategory, page, forceRefresh);
  }
  return applySyncedPostersToDeck(cards);
}

export async function fetchDeckCards(
  category: CategoryName,
  subCategory: string,
  page = 0,
  forceRefresh = false
): Promise<ActivityCard[]> {
  const liveCards = await fetchRawDeckForSync(category, subCategory, page, forceRefresh);
  const discovered =
    category === 'Spor' ? [] : getDiscoveredCardsForDeck(category, subCategory);
  return applySyncedPostersToDeck(dedupeCards([...liveCards, ...discovered]));
}

export function getAllLoadedAndCuratedCards(): ActivityCard[] {
  const all: ActivityCard[] = [];
  for (const list of MEMORY_CACHE.values()) {
    all.push(...list);
  }
  for (const subMap of Object.values(STATIC_CATALOG)) {
    if (!subMap) continue;
    for (const list of Object.values(subMap)) {
      all.push(...list);
    }
  }
  const storedLib = loadDailyLibrary().filter(
    (c) =>
      c.category !== 'Spor' ||
      (c.source !== 'openlibrary' && c.source !== 'wikipedia')
  );
  all.push(...storedLib);
  for (const list of Object.values(OFFLINE_BOOK_FALLBACKS)) {
    all.push(...list);
  }
  for (const list of Object.values(OFFLINE_MEAL_FALLBACKS)) {
    all.push(...list);
  }
  return applySyncedPostersToDeck(dedupeCards(all));
}

export function pickSurpriseCard(preferredDuration?: string): ActivityCard {
  const pool = getAllLoadedAndCuratedCards();
  const withVisuals = pool.filter((c) => Boolean(c.poster));
  const basePool = withVisuals.length > 0 ? withVisuals : pool;
  const filtered =
    preferredDuration && preferredDuration !== 'Fark Etmez'
      ? basePool.filter((c) => c.duration === preferredDuration)
      : basePool;
  const source = filtered.length > 0 ? filtered : basePool;
  return source[Math.floor(Math.random() * source.length)];
}

// ==========================================
// OTOMATİK ÜRÜN FOTOĞRAFI ÇEKİCİ & SENKRONİZASYON
// (Film, Dizi, Kitap, Yemek ve Hobiler için eksik/bozuk kapakları webden otomatik bulur)
// ==========================================

const SYNCED_POSTERS_STORAGE_KEY = 'bosluk_synced_posters_v1';
const SYNCED_POSTER_CACHE = new Map<string, string>();
const FAILED_POSTER_LOOKUP = new Set<string>();
const INFLIGHT_POSTER_PROMISES = new Map<string, Promise<string | null>>();

function loadSyncedPosterCacheOnce(): void {
  if (SYNCED_POSTER_CACHE.size > 0) return;
  try {
    const raw = localStorage.getItem(SYNCED_POSTERS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (typeof v === 'string' && v.startsWith('http')) {
        SYNCED_POSTER_CACHE.set(k, v);
      }
    });
  } catch {
    // Ignore storage errors
  }
}

function persistSyncedPoster(cardId: string, url: string): void {
  SYNCED_POSTER_CACHE.set(cardId, url);
  try {
    const raw = localStorage.getItem(SYNCED_POSTERS_STORAGE_KEY);
    const parsed: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    parsed[cardId] = url;
    const keys = Object.keys(parsed);
    if (keys.length > 260) {
      delete parsed[keys[0]];
    }
    localStorage.setItem(SYNCED_POSTERS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore quota errors
  }
}

export function getSyncedPoster(cardId: string): string | undefined {
  loadSyncedPosterCacheOnce();
  return SYNCED_POSTER_CACHE.get(cardId);
}

export function applySyncedPostersToDeck(cards: ActivityCard[]): ActivityCard[] {
  loadSyncedPosterCacheOnce();
  return cards.map((card) => {
    const synced = SYNCED_POSTER_CACHE.get(card.id);
    if (synced && (!card.poster || card.poster.trim().length === 0)) {
      return { ...card, poster: synced };
    }
    return card;
  });
}

// Sequential polite queue to avoid Wikipedia anonymous rate limits
let lookupQueueTail: Promise<unknown> = Promise.resolve();

function enqueueLookup<T>(task: () => Promise<T>): Promise<T> {
  const next = lookupQueueTail.then(async () => {
    const result = await task();
    await new Promise((r) => window.setTimeout(r, 110));
    return result;
  });
  lookupQueueTail = next.catch(() => undefined);
  return next;
}

function extractSearchTerms(title: string): string[] {
  const candidates: string[] = [];

  // Extract parenthetical original English title if present, e.g. "Yıldızlararası (Interstellar, 2014)"
  const parenMatch = title.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inner = parenMatch[1]
      .replace(/,?\s*\d{4}$/, '')
      .replace(/\d+\s*Bölüm/i, '')
      .trim();
    if (inner.length >= 3 && !/^\d+$/.test(inner)) {
      candidates.push(inner);
    }
  }

  // Main title before " — Author" and without parenthetical notes
  const mainTitle = title
    .split(/\s+[—–-]\s+/)[0]
    .replace(/\([^)]*\)/g, '')
    .trim();

  if (mainTitle.length >= 2 && !candidates.includes(mainTitle)) {
    candidates.push(mainTitle);
  }

  return candidates.length > 0 ? candidates : [title.trim()];
}

async function fetchWikipediaImage(lang: 'tr' | 'en', query: string): Promise<string | null> {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?origin=*&action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=3&prop=pageimages&pilicense=any&pithumbsize=700&format=json`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6500);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      query?: { pages?: Record<string, { index?: number; thumbnail?: { source?: string } }> };
    };
    const pages = Object.values(json.query?.pages || {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    for (const p of pages) {
      const src = p.thumbnail?.source;
      if (src && !/\.svg(\?|$)/i.test(src) && !/question_book|flag_of|stub/i.test(src)) {
        return src;
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchTVMazeImageByTitle(query: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`
    );
    if (!res.ok) return null;
    const list = (await res.json()) as { show?: { image?: { original?: string; medium?: string } } }[];
    for (const item of list) {
      const img = item.show?.image?.original || item.show?.image?.medium;
      if (img) return img;
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchMealDBImageByTitle(query: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { meals?: { strMealThumb?: string }[] | null };
    return data.meals?.[0]?.strMealThumb || null;
  } catch {
    return null;
  }
}

export async function resolvePosterForCard(
  card: Pick<ActivityCard, 'id' | 'title' | 'category'>,
  forceRetry = false
): Promise<string | null> {
  loadSyncedPosterCacheOnce();

  if (!forceRetry && SYNCED_POSTER_CACHE.has(card.id)) {
    return SYNCED_POSTER_CACHE.get(card.id) || null;
  }
  if (!forceRetry && FAILED_POSTER_LOOKUP.has(card.id)) {
    return null;
  }
  if (INFLIGHT_POSTER_PROMISES.has(card.id)) {
    return INFLIGHT_POSTER_PROMISES.get(card.id)!;
  }

  const job = enqueueLookup(async () => {
    const terms = extractSearchTerms(card.title);
    let foundUrl: string | null = null;

    for (const term of terms) {
      if (card.category === 'Dizi') {
        foundUrl = await fetchTVMazeImageByTitle(term);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('tr', `${term} dizi`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} TV series`);
      } else if (card.category === 'Film') {
        foundUrl = await fetchWikipediaImage('tr', `${term} film`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} film`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', term);
      } else if (card.category === 'Kitap') {
        foundUrl = await fetchWikipediaImage('tr', term);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} novel`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} book`);
      } else if (card.category === 'Yemek') {
        foundUrl = await fetchMealDBImageByTitle(term);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('tr', term);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} dish`);
      } else if (card.category === 'Anime & Manga') {
        foundUrl = await fetchWikipediaImage('en', `${term} anime`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} manga`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', `${term} manhwa`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('tr', term);
      } else if (card.category === 'Müzik') {
        foundUrl = await fetchWikipediaImage('en', `${term} musician`);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('tr', `${term} müzik`);
      } else {
        foundUrl = await fetchWikipediaImage('tr', term);
        if (!foundUrl) foundUrl = await fetchWikipediaImage('en', term);
      }

      if (foundUrl) break;
    }

    if (foundUrl) {
      persistSyncedPoster(card.id, foundUrl);
      FAILED_POSTER_LOOKUP.delete(card.id);
      // Also update any cached deck entries in MEMORY_CACHE so future opens are instant
      for (const [key, list] of MEMORY_CACHE.entries()) {
        if (list.some((item) => item.id === card.id)) {
          MEMORY_CACHE.set(
            key,
            list.map((item) => (item.id === card.id ? { ...item, poster: foundUrl! } : item))
          );
        }
      }
      return foundUrl;
    }

    FAILED_POSTER_LOOKUP.add(card.id);
    return null;
  }).finally(() => {
    INFLIGHT_POSTER_PROMISES.delete(card.id);
  });

  INFLIGHT_POSTER_PROMISES.set(card.id, job);
  return job;
}

export function hydrateMissingPosters(
  cards: ActivityCard[],
  onPosterResolved: (cardId: string, posterUrl: string) => void
): () => void {
  let cancelled = false;
  const missing = cards.filter((c) => !c.poster || c.poster.trim().length === 0).slice(0, 24);

  void (async () => {
    for (const card of missing) {
      if (cancelled) return;
      const url = await resolvePosterForCard(card);
      if (!cancelled && url) {
        onPosterResolved(card.id, url);
      }
    }
  })();

  return () => {
    cancelled = true;
  };
}

// ==========================================
// CANLI OPENLIBRARY OKUR PUANI SERVİSİ
// ==========================================

const BOOK_RATING_STORAGE_KEY = 'bosluk_book_ratings_v1';
const BOOK_RATING_CACHE = new Map<string, number | null>();
const INFLIGHT_RATING_PROMISES = new Map<string, Promise<number | null>>();

function loadBookRatingCacheOnce(): void {
  if (BOOK_RATING_CACHE.size > 0) return;
  try {
    const raw = localStorage.getItem(BOOK_RATING_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, number | null>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (typeof v === 'number' || v === null) {
        BOOK_RATING_CACHE.set(k, v);
      }
    });
  } catch {
    // Ignore storage errors
  }
}

function persistBookRating(workId: string, avg: number | null): void {
  BOOK_RATING_CACHE.set(workId, avg);
  try {
    const raw = localStorage.getItem(BOOK_RATING_STORAGE_KEY);
    const parsed: Record<string, number | null> = raw
      ? (JSON.parse(raw) as Record<string, number | null>)
      : {};
    parsed[workId] = avg;
    const keys = Object.keys(parsed);
    if (keys.length > 300) {
      delete parsed[keys[0]];
    }
    localStorage.setItem(BOOK_RATING_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore quota errors
  }
}

function extractOpenLibraryWorkId(cardId: string): string | null {
  const match = cardId.match(/(?:ol|hguide)_(OL\d+W)/i);
  return match ? match[1].toUpperCase() : null;
}

export function getCachedBookRating(cardId: string): number | undefined {
  const workId = extractOpenLibraryWorkId(cardId);
  if (!workId) return undefined;
  loadBookRatingCacheOnce();
  const val = BOOK_RATING_CACHE.get(workId);
  return typeof val === 'number' ? val : undefined;
}

export async function fetchOpenLibraryRating(cardId: string): Promise<number | null> {
  const workId = extractOpenLibraryWorkId(cardId);
  if (!workId) return null;
  loadBookRatingCacheOnce();

  if (BOOK_RATING_CACHE.has(workId)) {
    return BOOK_RATING_CACHE.get(workId) ?? null;
  }
  if (INFLIGHT_RATING_PROMISES.has(workId)) {
    return INFLIGHT_RATING_PROMISES.get(workId)!;
  }

  const req = (async () => {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`https://openlibrary.org/works/${workId}/ratings.json`, {
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (!res.ok) {
        persistBookRating(workId, null);
        return null;
      }
      const data = (await res.json()) as {
        summary?: { average?: number | null; count?: number };
      };
      const avg = data.summary?.average;
      if (typeof avg === 'number' && Number.isFinite(avg) && avg > 0) {
        const rounded = Math.round(avg * 10) / 10;
        persistBookRating(workId, rounded);
        return rounded;
      }
      persistBookRating(workId, null);
      return null;
    } catch {
      return null;
    } finally {
      INFLIGHT_RATING_PROMISES.delete(workId);
    }
  })();

  INFLIGHT_RATING_PROMISES.set(workId, req);
  return req;
}

