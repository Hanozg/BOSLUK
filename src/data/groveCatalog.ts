import type { GroveSpeciesId, GroveStage, GroveXpSource } from '../types/bosluk';

export const GROVE_TARGET_XP = 3650;
export const GROVE_TARGET_DAYS = 365;
export const GROVE_WATER_BASE_XP = 15;
export const GROVE_REST_DAYS_THRESHOLD = 3;

export interface GroveSpeciesMeta {
  id: GroveSpeciesId;
  name: string;
  tagline: string;
  description: string;
  traitLabel: string;
  primaryLabel: string;
  supportLabel: string;
  primarySources: GroveXpSource[];
  supportSources: GroveXpSource[];
  foliageLight: string;
  foliageMid: string;
  foliageDark: string;
  accentHex: string;
  trunkHex: string;
  blossomHex?: string;
}

export const GROVE_SPECIES_LIST: GroveSpeciesMeta[] = [
  {
    id: 'zeytin',
    name: 'Zeytin',
    tagline: 'Huzur & Denge',
    description:
      'Yüzyıllar boyu kök salan, telaşsız ama sarsılmaz bir sükûnetin ağacı. Kendi hızında büyümeyi sevenlere.',
    traitLabel: 'Sakin & Köklü',
    primaryLabel: 'Günlük yazma ve sakinlik/dinlenme kartları',
    supportLabel: 'Film & Dizi',
    primarySources: ['journal', 'calm'],
    supportSources: ['Film', 'Dizi'],
    foliageLight: '#8ea88b',
    foliageMid: '#587458',
    foliageDark: '#2e4131',
    accentHex: '#d4b46a',
    trunkHex: '#5b4b3e',
  },
  {
    id: 'mese',
    name: 'Meşe',
    tagline: 'Bilgelik & Sabır',
    description:
      'Derin kökleri ve geniş gölgesiyle bilgi biriktirenlerin dostu. Her sayfa ona yeni bir halka ekler.',
    traitLabel: 'Derin & Sabırlı',
    primaryLabel: 'Kitap kartları',
    supportLabel: 'Günün Kelimesi',
    primarySources: ['Kitap'],
    supportSources: ['wordle'],
    foliageLight: '#6f9c5e',
    foliageMid: '#3d6b3c',
    foliageDark: '#1f3e24',
    accentHex: '#e2a94d',
    trunkHex: '#4f3a2a',
  },
  {
    id: 'cinar',
    name: 'Çınar',
    tagline: 'Zihin & Strateji',
    description:
      'Heybetli dalları ve berrak yapraklarıyla zihin oyunlarını ve akıl yürütmeyi sevenler için.',
    traitLabel: 'Keskin & Ulu',
    primaryLabel: 'Satranç ve Günün Kelimesi',
    supportLabel: 'Kitap kartları',
    primarySources: ['Satranç', 'wordle'],
    supportSources: ['Kitap'],
    foliageLight: '#97b462',
    foliageMid: '#587937',
    foliageDark: '#2d4420',
    accentHex: '#e5b857',
    trunkHex: '#6c5a4a',
  },
  {
    id: 'badem',
    name: 'Badem',
    tagline: 'Enerji & Özen',
    description:
      'İlkbaharı ilk müjdeleyen canlılığıyla hareketi, emeği ve kendine özen göstermeyi ödüllendirir.',
    traitLabel: 'Canlı & Zarif',
    primaryLabel: 'Spor ve Yemek tarifleri',
    supportLabel: 'Günlük giriş (sulama)',
    primarySources: ['Spor', 'Yemek'],
    supportSources: ['water'],
    foliageLight: '#7ab076',
    foliageMid: '#45764c',
    foliageDark: '#25432c',
    accentHex: '#f1c27d',
    trunkHex: '#5a4337',
    blossomHex: '#f4c7cc',
  },
  {
    id: 'ihlamur',
    name: 'Ihlamur',
    tagline: 'Keyif & Sanat',
    description:
      'Gölgesinde hikâyeler dinlenen, kokusuyla dinlendiren şefkatli bir ağaç. Keyifli molaları çok sever.',
    traitLabel: 'Sıcak & Yaratıcı',
    primaryLabel: 'Film, Dizi ve uzun dinlenme kartları',
    supportLabel: 'Yemek & Günlük',
    primarySources: ['Film', 'Dizi', 'calm'],
    supportSources: ['Yemek', 'journal'],
    foliageLight: '#85b37e',
    foliageMid: '#49794c',
    foliageDark: '#23422a',
    accentHex: '#ecc96b',
    trunkHex: '#564538',
    blossomHex: '#f6e29c',
  },
];

export const GROVE_SPECIES_MAP: Record<GroveSpeciesId, GroveSpeciesMeta> =
  GROVE_SPECIES_LIST.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<GroveSpeciesId, GroveSpeciesMeta>);

export interface GroveStageMeta {
  stage: GroveStage;
  name: string;
  rangeLabel: string;
  minPct: number;
  maxPct: number;
  subtitle: string;
}

export const GROVE_STAGES: GroveStageMeta[] = [
  {
    stage: 1,
    name: 'Tohum',
    rangeLabel: '%0–10',
    minPct: 0,
    maxPct: 10,
    subtitle: 'Toprağın altında yumuşak altın ışıkla uyanmayı bekliyor.',
  },
  {
    stage: 2,
    name: 'Filiz',
    rangeLabel: '%10–30',
    minPct: 10,
    maxPct: 30,
    subtitle: 'İlk yapraklar gün ışığına doğru uzandı.',
  },
  {
    stage: 3,
    name: 'Fidan',
    rangeLabel: '%30–60',
    minPct: 30,
    maxPct: 60,
    subtitle: 'Gövdesi güçleniyor, etrafında hafif bir rüzgâr esiyor.',
  },
  {
    stage: 4,
    name: 'Genç Ağaç',
    rangeLabel: '%60–90',
    minPct: 60,
    maxPct: 90,
    subtitle: 'Dolgun tacıyla mevsimlerin izlerini üzerinde taşıyor.',
  },
  {
    stage: 5,
    name: 'Ulu Ağaç',
    rangeLabel: '%90–100',
    minPct: 90,
    maxPct: 100,
    subtitle: 'Altın halkalı görkemli bir ağaç; koruluğun kalbi.',
  },
];

export function getGroveProgressPercent(totalXp: number): number {
  const safe = Math.max(0, Number.isFinite(totalXp) ? totalXp : 0);
  return Math.min(100, Math.floor((safe / GROVE_TARGET_XP) * 100));
}

export function getGroveStage(totalXp: number): GroveStage {
  const pct = getGroveProgressPercent(totalXp);
  if (pct >= 90) return 5;
  if (pct >= 60) return 4;
  if (pct >= 30) return 3;
  if (pct >= 10) return 2;
  return 1;
}

export function getGroveStageMeta(stage: GroveStage): GroveStageMeta {
  return GROVE_STAGES.find((s) => s.stage === stage) || GROVE_STAGES[0];
}

export function getTreeXpMultiplier(
  speciesId: GroveSpeciesId,
  source: GroveXpSource
): { multiplier: number; tier: 'primary' | 'support' | 'base' } {
  const meta = GROVE_SPECIES_MAP[speciesId];
  if (meta.primarySources.includes(source)) {
    return { multiplier: 2, tier: 'primary' };
  }
  if (meta.supportSources.includes(source)) {
    return { multiplier: 1.5, tier: 'support' };
  }
  return { multiplier: 1, tier: 'base' };
}

export function computeDaysBetweenIso(fromDateIso: string, toDateIso: string): number {
  const [fy, fm, fd] = fromDateIso.split('-').map(Number);
  const [ty, tm, td] = toDateIso.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.round((toUtc - fromUtc) / 86_400_000));
}

export function getDaysSincePlanted(plantedAtMs: number, nowMs: number = Date.now()): number {
  if (!plantedAtMs || plantedAtMs <= 0) return 0;
  return Math.max(1, Math.floor((nowMs - plantedAtMs) / 86_400_000) + 1);
}

export function isTreeResting(lastWateredDate: string, todayIso: string): boolean {
  if (!lastWateredDate) return false;
  return computeDaysBetweenIso(lastWateredDate, todayIso) >= GROVE_REST_DAYS_THRESHOLD;
}

export interface GroveQuizQuestion {
  id: string;
  question: string;
  options: {
    id: string;
    label: string;
    hint: string;
    scores: Partial<Record<GroveSpeciesId, number>>;
  }[];
}

export const GROVE_QUIZ_QUESTIONS: GroveQuizQuestion[] = [
  {
    id: 'rest',
    question: 'Sana en iyi gelen dinlenme biçimi hangisi?',
    options: [
      {
        id: 'calm',
        label: 'Sessiz bir köşede yazmak ya da düşünmek',
        hint: 'Huzurlu ve dengeli bir tempo',
        scores: { zeytin: 3, ihlamur: 1 },
      },
      {
        id: 'read',
        label: 'İyi bir kitabın sayfalarında kaybolmak',
        hint: 'Derin ve sabırlı bir okuma',
        scores: { mese: 3, cinar: 1 },
      },
      {
        id: 'play',
        label: 'Satranç veya kelime bulmacasıyla zihnimi açmak',
        hint: 'Stratejik ve odaklı oyun',
        scores: { cinar: 3, mese: 1 },
      },
      {
        id: 'move',
        label: 'Hareket etmek, esnemek ya da bir şeyler pişirmek',
        hint: 'Canlı ve üretken enerji',
        scores: { badem: 3, zeytin: 1 },
      },
      {
        id: 'watch',
        label: 'Güzel bir film ya da diziyle uzun bir mola',
        hint: 'Sanat ve keyif odaklı',
        scores: { ihlamur: 3, zeytin: 1 },
      },
    ],
  },
  {
    id: 'evening',
    question: 'Günü genelde nasıl kapatırsın?',
    options: [
      {
        id: 'journal',
        label: 'Günün notlarını alıp zihnimi sakinleştirerek',
        hint: 'Günlük & nefes alanı',
        scores: { zeytin: 3, ihlamur: 1 },
      },
      {
        id: 'chapter',
        label: 'Uyumadan önce birkaç bölüm kitap okuyarak',
        hint: 'Klasik bir gece ritüeli',
        scores: { mese: 3, zeytin: 1 },
      },
      {
        id: 'puzzle',
        label: 'Günün bulmacasını ya da kısa bir oyunu bitirerek',
        hint: 'Berrak bir kapanış',
        scores: { cinar: 3, badem: 1 },
      },
      {
        id: 'tea',
        label: 'Sıcak bir içecekle sevdiğim bir yapımı izleyerek',
        hint: 'Yumuşak ve rahatlatıcı',
        scores: { ihlamur: 3, badem: 1 },
      },
      {
        id: 'prep',
        label: 'Mutfağa uğrayıp yarını düzenli planlayarak',
        hint: 'Özenli ve planlı',
        scores: { badem: 3, mese: 1 },
      },
    ],
  },
  {
    id: 'learn',
    question: 'Yeni bir şey öğrenirken nasıl ilerlersin?',
    options: [
      {
        id: 'steady',
        label: 'Acele etmeden, içselleştirerek ve not tutarak',
        hint: 'Kendi ritmimde',
        scores: { zeytin: 2, mese: 2 },
      },
      {
        id: 'deep',
        label: 'Kaynağına inip uzun uzun okuyarak',
        hint: 'Temelden kurmak',
        scores: { mese: 3, cinar: 1 },
      },
      {
        id: 'analyze',
        label: 'Mantığını çözüp pratik ve hamlelerle deneyerek',
        hint: 'Stratejik yaklaşım',
        scores: { cinar: 3, badem: 1 },
      },
      {
        id: 'hands_on',
        label: 'Doğrudan yaparak, uygulayarak ve hareketle',
        hint: 'Eylemde öğrenmek',
        scores: { badem: 3, cinar: 1 },
      },
      {
        id: 'story',
        label: 'Hikâyeler, görseller ve örnekler üzerinden',
        hint: 'İlham alarak',
        scores: { ihlamur: 3, zeytin: 1 },
      },
    ],
  },
];

export function recommendSpeciesFromAnswers(answers: Record<string, string>): GroveSpeciesId {
  const totals: Record<GroveSpeciesId, number> = {
    zeytin: 0,
    mese: 0,
    cinar: 0,
    badem: 0,
    ihlamur: 0,
  };

  for (const q of GROVE_QUIZ_QUESTIONS) {
    const selectedId = answers[q.id];
    const opt = q.options.find((o) => o.id === selectedId);
    if (!opt) continue;
    for (const [sp, pts] of Object.entries(opt.scores) as [GroveSpeciesId, number][]) {
      totals[sp] = (totals[sp] || 0) + pts;
    }
  }

  let best: GroveSpeciesId = 'zeytin';
  let bestScore = -1;
  for (const meta of GROVE_SPECIES_LIST) {
    if (totals[meta.id] > bestScore) {
      bestScore = totals[meta.id];
      best = meta.id;
    }
  }
  return best;
}

export function isWinterSeason(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0=Jan, 11=Dec
  return month === 11 || month === 0 || month === 1;
}
