import { useEffect, useState } from 'react';
import type { ActivityCard } from '../types/bosluk';

const TR_CACHE_STORAGE_KEY = 'bosluk_tr_cache_v1';
const MEMORY_TR_CACHE = new Map<string, string>();
const INFLIGHT_TR = new Map<string, Promise<string>>();

let cacheLoaded = false;

function loadTrCacheOnce(): void {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = localStorage.getItem(TR_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (typeof v === 'string' && v.trim().length > 0) {
        MEMORY_TR_CACHE.set(k, v);
      }
    });
  } catch {
    // Ignore storage errors
  }
}

function hashKey(text: string): string {
  const trimmed = text.trim();
  let h = 2166136261;
  for (let i = 0; i < trimmed.length; i++) {
    h ^= trimmed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `t_${(h >>> 0).toString(36)}_${trimmed.length}`;
}

function persistTrCache(key: string, value: string): void {
  MEMORY_TR_CACHE.set(key, value);
  try {
    const raw = localStorage.getItem(TR_CACHE_STORAGE_KEY);
    const parsed: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    parsed[key] = value;
    const keys = Object.keys(parsed);
    if (keys.length > 420) {
      keys.slice(0, keys.length - 360).forEach((k) => delete parsed[k]);
    }
    localStorage.setItem(TR_CACHE_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore quota errors
  }
}

const ENGLISH_STOPWORDS = /\b(the|and|with|from|that|this|into|when|where|their|about|after|before|which|while|through|between|against|without|becomes?|discovers?|young|world|story|series|season|follow|follows|life|lives|years?|must|they|have|has|been|will|were|from|heat|cook|bake|minutes?|oven|sauce|water|add|stir|mix|pan|bowl|serving?|until|pepper|salt|garlic|onion|chicken|beef|sugar|flour|butter|oil|cream|tomato|cheese|lemon)\b/gi;
const TURKISH_STOPWORDS = /\b(ve|ile|bir|için|olan|gibi|daha|ama|ancak|olarak|sonra|önce|kadar|çok|her|bu|şu|ise|kendi|yılında|bölüm|tarif|pişirin|ekleyin|karıştırın|servis|fırın|dakika|malzeme|hikâye|hikaye|yolculuk|dünya)\b/gi;

export function looksEnglish(text: string | null | undefined): boolean {
  if (!text) return false;
  const clean = text.trim();
  if (clean.length < 10) return false;

  const enMatches = (clean.match(ENGLISH_STOPWORDS) || []).length;
  const trMatches = (clean.match(TURKISH_STOPWORDS) || []).length;
  const hasTurkishChars = /[çğıİöşüÇĞÖŞÜ]/.test(clean);

  // Clear English prose with minimal Turkish signals
  if (enMatches >= 2 && enMatches >= trMatches * 1.3) return true;
  if (!hasTurkishChars && enMatches >= 1 && trMatches === 0 && clean.split(/\s+/).length >= 3) {
    return true;
  }
  return false;
}

// Polite sequential queue to avoid throttling public translation endpoints
let translateQueueTail: Promise<unknown> = Promise.resolve();

function enqueueTranslate<T>(fn: () => Promise<T>): Promise<T> {
  const next = translateQueueTail.then(async () => {
    const res = await fn();
    await new Promise((r) => window.setTimeout(r, 70));
    return res;
  });
  translateQueueTail = next.catch(() => undefined);
  return next;
}

async function fetchGoogleGtx(text: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=tr&dt=t&q=${encodeURIComponent(
      text.slice(0, 1400)
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const combined = (data[0] as unknown[])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();
    return combined.length > 0 ? combined : null;
  } catch {
    return null;
  }
}

async function fetchMyMemory(text: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text.slice(0, 480)
    )}&langpair=en|tr`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    const translated = data.responseData?.translatedText?.trim();
    if (translated && data.responseStatus === 200 && !/MYMEMORY WARNING/i.test(translated)) {
      return translated;
    }
    return null;
  } catch {
    return null;
  }
}

export async function translateToTurkish(raw: string): Promise<string> {
  const clean = raw.trim();
  if (!clean) return raw;
  if (!looksEnglish(clean)) return clean;

  loadTrCacheOnce();
  const key = hashKey(clean);
  if (MEMORY_TR_CACHE.has(key)) {
    return MEMORY_TR_CACHE.get(key)!;
  }
  if (INFLIGHT_TR.has(key)) {
    return INFLIGHT_TR.get(key)!;
  }

  const job = enqueueTranslate(async () => {
    let translated = await fetchGoogleGtx(clean);
    if (!translated) {
      translated = await fetchMyMemory(clean);
    }
    if (translated && translated.trim().length > 0) {
      const normalized = translated.replace(/\s+/g, ' ').trim();
      persistTrCache(key, normalized);
      return normalized;
    }
    return clean;
  }).finally(() => {
    INFLIGHT_TR.delete(key);
  });

  INFLIGHT_TR.set(key, job);
  return job;
}

export async function translateListToTurkish(items: string[]): Promise<string[]> {
  if (!items || items.length === 0) return items;
  const anyEnglish = items.some((line) => looksEnglish(line));
  if (!anyEnglish) return items;

  // Join with a stable delimiter to translate the entire list in a single fast request
  const joined = items.map((s) => s.trim()).join('\n');
  const translated = await translateToTurkish(joined);
  const split = translated
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (split.length === items.length) {
    return split;
  }

  // Fallback per-line when delimiter count shifts
  const results: string[] = [];
  for (const item of items) {
    results.push(looksEnglish(item) ? await translateToTurkish(item) : item);
  }
  return results;
}

export function getCachedTurkish(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  loadTrCacheOnce();
  const key = hashKey(raw);
  return MEMORY_TR_CACHE.get(key);
}

/**
 * React hook that smoothly translates an ActivityCard's English summary,
 * backSummary, recipe steps, and ingredients into natural Turkish when needed.
 */
export function useTurkishCard(card: ActivityCard, translateDetails = false): {
  localizedCard: ActivityCard;
  translating: boolean;
} {
  const [summary, setSummary] = useState<string>(() => getCachedTurkish(card.summary) || card.summary);
  const [backSummary, setBackSummary] = useState<string>(
    () => getCachedTurkish(card.backSummary) || card.backSummary
  );
  const [steps, setSteps] = useState<string[] | undefined>(() => card.steps);
  const [ingredients, setIngredients] = useState<string[] | undefined>(() => card.ingredients);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    let active = true;
    const initSummary = getCachedTurkish(card.summary) || card.summary;
    const initBack = getCachedTurkish(card.backSummary) || card.backSummary;
    setSummary(initSummary);
    setBackSummary(initBack);
    setSteps(card.steps);
    setIngredients(card.ingredients);

    const needsSummary = looksEnglish(initSummary);
    const needsBack = translateDetails && looksEnglish(initBack);
    const needsSteps =
      translateDetails && Boolean(card.steps && card.steps.some((s) => looksEnglish(s)));
    const needsIngredients =
      translateDetails &&
      Boolean(card.ingredients && card.ingredients.some((i) => looksEnglish(i)));

    if (!needsSummary && !needsBack && !needsSteps && !needsIngredients) {
      setTranslating(false);
      return;
    }

    setTranslating(true);
    void (async () => {
      try {
        if (needsSummary) {
          const tr = await translateToTurkish(card.summary);
          if (active) setSummary(tr);
        }
        if (needsBack) {
          const tr = await translateToTurkish(card.backSummary);
          if (active) setBackSummary(tr);
        }
        if (needsIngredients && card.ingredients) {
          const trList = await translateListToTurkish(card.ingredients);
          if (active) setIngredients(trList);
        }
        if (needsSteps && card.steps) {
          const trSteps = await translateListToTurkish(card.steps);
          if (active) setSteps(trSteps);
        }
      } finally {
        if (active) setTranslating(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    card.id,
    card.summary,
    card.backSummary,
    card.steps,
    card.ingredients,
    translateDetails,
  ]);

  return {
    localizedCard: {
      ...card,
      summary,
      backSummary,
      steps,
      ingredients,
    },
    translating,
  };
}
