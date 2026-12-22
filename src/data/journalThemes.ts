import coverOrijinalKrem from '../assets/images/journal_cover_orijinal_krem.jpg';
import coverCyberpunk from '../assets/images/journal_cover_cyberpunk.jpg';
import coverAnimeSakura from '../assets/images/journal_cover_anime_sakura.jpg';
import coverSavasCelik from '../assets/images/journal_cover_savas_celik.jpg';
import coverCozyLofi from '../assets/images/journal_cover_cozy_lofi.jpg';
import coverAskRomantik from '../assets/images/journal_cover_ask_romantik.jpg';
import coverGeceMoru from '../assets/images/journal_cover_gece_moru.jpg';
import coverSiberMavi from '../assets/images/journal_cover_siber_mavi.jpg';
import coverYilbasi from '../assets/images/journal_cover_yilbasi.jpg';
import type { ThemeName } from '../types/bosluk';

export type JournalPaperPattern = 'lined' | 'dotted' | 'grid';

export interface JournalThemeStyle {
  name: ThemeName;
  coverImage: string;
  coverTitle: string;
  coverOverlay: string;
  spineColor: string;
  monogramColor: string;
  monogramGlow: string;
  ribbonColor: string;
  endpaperBg: string;
  paperBg: string;
  paperEdgeColor: string;
  paperAltBg: string;
  paperPattern: JournalPaperPattern;
  paperKindLabel: string;
  paperGrainOverlay: string;
  paperDotColor: string;
  ruleLineColor: string;
  marginLineColor: string;
  inkColor: string;
  inkMutedColor: string;
  stampBg: string;
  stampBorder: string;
  stampText: string;
  penBarrel: string;
  penBarrelShade: string;
  penTrim: string;
  penNib: string;
  penInk: string;
  isDarkPaper: boolean;
}

/**
 * Generates an eye-friendly CSS background-image matching the book's paper type:
 * - 'lined': classic horizontal writing lines synced precisely to lineHeightPx
 * - 'dotted': calm bullet-journal dots aligned with writing rows
 * - 'grid': delicate field/drafting graph paper
 */
export function buildJournalPaperPatternCss(
  style: JournalThemeStyle,
  lineHeightPx: number
): { backgroundImage: string; backgroundSize: string; backgroundPosition: string } {
  if (style.paperPattern === 'dotted') {
    return {
      backgroundImage: `radial-gradient(circle, ${style.paperDotColor} 1.05px, transparent 1.25px)`,
      backgroundSize: `24px ${lineHeightPx}px`,
      backgroundPosition: '10px 6px',
    };
  }
  if (style.paperPattern === 'grid') {
    return {
      backgroundImage: `linear-gradient(to right, ${style.paperDotColor} 1px, transparent 1px), linear-gradient(to bottom, transparent 0px, transparent ${
        lineHeightPx - 1
      }px, ${style.ruleLineColor} ${lineHeightPx - 1}px, ${style.ruleLineColor} ${lineHeightPx}px)`,
      backgroundSize: `${lineHeightPx}px ${lineHeightPx}px, 100% ${lineHeightPx}px`,
      backgroundPosition: '0 8px, 0 8px',
    };
  }
  return {
    backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent ${
      lineHeightPx - 1
    }px, ${style.ruleLineColor} ${lineHeightPx - 1}px, ${style.ruleLineColor} ${lineHeightPx}px)`,
    backgroundSize: `100% ${lineHeightPx}px`,
    backgroundPosition: '0 8px',
  };
}

export const JOURNAL_THEME_STYLES: Record<ThemeName, JournalThemeStyle> = {
  'Orijinal Krem': {
    name: 'Orijinal Krem',
    coverImage: coverOrijinalKrem,
    coverTitle: 'Klasik Deri Ajanda',
    coverOverlay: 'linear-gradient(160deg, rgba(255,248,236,0.12) 0%, rgba(78,46,28,0.22) 100%)',
    spineColor: '#8d4f28',
    monogramColor: '#6d3b1e',
    monogramGlow: 'rgba(217, 169, 98, 0.35)',
    ribbonColor: '#8e2d25',
    endpaperBg: 'radial-gradient(circle at 25% 25%, #ede1cf 0%, #dcc8ad 60%, #cdb391 100%)',
    paperBg: '#f8f1e4',
    paperEdgeColor: '#dfd0b8',
    paperAltBg: '#f1e8d8',
    paperPattern: 'lined',
    paperKindLabel: 'Krem pamuk çizgili',
    paperGrainOverlay:
      'radial-gradient(circle at 92% 8%, rgba(196, 152, 98, 0.11) 0%, transparent 46%), radial-gradient(circle at 12% 94%, rgba(141, 79, 40, 0.08) 0%, transparent 42%), repeating-radial-gradient(circle at 40% 50%, rgba(92, 62, 38, 0.015) 0px, transparent 2px, transparent 5px)',
    paperDotColor: 'rgba(130, 92, 65, 0.22)',
    ruleLineColor: 'rgba(132, 96, 68, 0.16)',
    marginLineColor: 'rgba(168, 78, 56, 0.22)',
    inkColor: '#322219',
    inkMutedColor: '#7e6353',
    stampBg: 'rgba(109, 76, 65, 0.07)',
    stampBorder: 'rgba(109, 76, 65, 0.28)',
    stampText: '#5e3b2e',
    penBarrel: '#5f3723',
    penBarrelShade: '#3b2114',
    penTrim: '#d8a956',
    penNib: '#e6c57a',
    penInk: '#4a2a1a',
    isDarkPaper: false,
  },
  Cyberpunk: {
    name: 'Cyberpunk',
    coverImage: coverCyberpunk,
    coverTitle: 'Neon Kayıt Defteri',
    coverOverlay: 'linear-gradient(160deg, rgba(0,240,255,0.08) 0%, rgba(255,42,133,0.14) 100%)',
    spineColor: '#0e0a20',
    monogramColor: '#00f0ff',
    monogramGlow: 'rgba(0, 240, 255, 0.55)',
    ribbonColor: '#ff2a85',
    endpaperBg: 'linear-gradient(145deg, #130b28 0%, #1c103b 50%, #0d1c2e 100%)',
    paperBg: '#171528',
    paperEdgeColor: '#272042',
    paperAltBg: '#1c1931',
    paperPattern: 'dotted',
    paperKindLabel: 'Mat gece noktalı',
    paperGrainOverlay:
      'radial-gradient(circle at 90% 10%, rgba(0, 240, 255, 0.07) 0%, transparent 44%), radial-gradient(circle at 12% 90%, rgba(255, 42, 133, 0.06) 0%, transparent 46%)',
    paperDotColor: 'rgba(103, 232, 249, 0.22)',
    ruleLineColor: 'rgba(0, 240, 255, 0.11)',
    marginLineColor: 'rgba(255, 42, 133, 0.26)',
    inkColor: '#e6f0f8',
    inkMutedColor: '#8ea8be',
    stampBg: 'rgba(0, 240, 255, 0.08)',
    stampBorder: 'rgba(0, 240, 255, 0.34)',
    stampText: '#7ee6f5',
    penBarrel: '#1f1538',
    penBarrelShade: '#0d0919',
    penTrim: '#ff2a85',
    penNib: '#00f0ff',
    penInk: '#00f0ff',
    isDarkPaper: true,
  },
  'Anime Sakura': {
    name: 'Anime Sakura',
    coverImage: coverAnimeSakura,
    coverTitle: 'Sakura Keten Defter',
    coverOverlay: 'linear-gradient(160deg, rgba(255,244,248,0.08) 0%, rgba(219,39,119,0.12) 100%)',
    spineColor: '#d98ea9',
    monogramColor: '#9d174d',
    monogramGlow: 'rgba(244, 114, 182, 0.45)',
    ribbonColor: '#be185d',
    endpaperBg: 'radial-gradient(circle at 70% 20%, #fff0f6 0%, #fad6e6 60%, #f5bdd6 100%)',
    paperBg: '#fbf4f6',
    paperEdgeColor: '#ecd2dc',
    paperAltBg: '#f6ecf0',
    paperPattern: 'lined',
    paperKindLabel: 'Sakura washi çizgili',
    paperGrainOverlay:
      'radial-gradient(circle at 88% 12%, rgba(244, 114, 182, 0.11) 0%, transparent 45%), radial-gradient(circle at 14% 88%, rgba(251, 207, 232, 0.22) 0%, transparent 42%), repeating-radial-gradient(circle at 60% 30%, rgba(190, 24, 93, 0.012) 0px, transparent 2px, transparent 6px)',
    paperDotColor: 'rgba(219, 39, 119, 0.2)',
    ruleLineColor: 'rgba(196, 98, 134, 0.14)',
    marginLineColor: 'rgba(219, 39, 119, 0.2)',
    inkColor: '#3f1e30',
    inkMutedColor: '#945b78',
    stampBg: 'rgba(219, 39, 119, 0.06)',
    stampBorder: 'rgba(219, 39, 119, 0.26)',
    stampText: '#a8225e',
    penBarrel: '#f4a8c4',
    penBarrelShade: '#c96f91',
    penTrim: '#e8b98a',
    penNib: '#f5d2b0',
    penInk: '#9d174d',
    isDarkPaper: false,
  },
  'Savaş & Çelik': {
    name: 'Savaş & Çelik',
    coverImage: coverSavasCelik,
    coverTitle: 'Bronz Saha Ajandası',
    coverOverlay: 'linear-gradient(160deg, rgba(217,119,6,0.08) 0%, rgba(16,18,15,0.28) 100%)',
    spineColor: '#2a2218',
    monogramColor: '#f59e0b',
    monogramGlow: 'rgba(217, 119, 6, 0.45)',
    ribbonColor: '#b91c1c',
    endpaperBg: 'linear-gradient(150deg, #1d1e19 0%, #2c271f 60%, #171612 100%)',
    paperBg: '#eee8da',
    paperEdgeColor: '#cdc2ac',
    paperAltBg: '#e5ddcb',
    paperPattern: 'grid',
    paperKindLabel: 'Saha parşömeni kareli',
    paperGrainOverlay:
      'radial-gradient(circle at 90% 10%, rgba(180, 120, 42, 0.08) 0%, transparent 45%), radial-gradient(circle at 10% 90%, rgba(62, 56, 42, 0.07) 0%, transparent 44%), repeating-radial-gradient(circle at 30% 40%, rgba(60, 52, 36, 0.016) 0px, transparent 2px, transparent 5px)',
    paperDotColor: 'rgba(104, 92, 68, 0.1)',
    ruleLineColor: 'rgba(92, 80, 58, 0.15)',
    marginLineColor: 'rgba(170, 56, 42, 0.24)',
    inkColor: '#26221b',
    inkMutedColor: '#6d6250',
    stampBg: 'rgba(180, 83, 9, 0.08)',
    stampBorder: 'rgba(146, 64, 14, 0.32)',
    stampText: '#78350f',
    penBarrel: '#3b3c35',
    penBarrelShade: '#1c1d18',
    penTrim: '#d97706',
    penNib: '#e5a93c',
    penInk: '#3d2c1e',
    isDarkPaper: false,
  },
  'Cozy Lo-Fi': {
    name: 'Cozy Lo-Fi',
    coverImage: coverCozyLofi,
    coverTitle: 'Yosun Keten Günlük',
    coverOverlay: 'linear-gradient(160deg, rgba(212,163,115,0.08) 0%, rgba(28,24,20,0.24) 100%)',
    spineColor: '#3f3d29',
    monogramColor: '#f4d3a1',
    monogramGlow: 'rgba(212, 163, 115, 0.42)',
    ribbonColor: '#c68f59',
    endpaperBg: 'linear-gradient(145deg, #27251d 0%, #373124 60%, #222018 100%)',
    paperBg: '#f2eadc',
    paperEdgeColor: '#d7cab4',
    paperAltBg: '#e8dfd0',
    paperPattern: 'dotted',
    paperKindLabel: 'Yulaf keten noktalı',
    paperGrainOverlay:
      'radial-gradient(circle at 86% 14%, rgba(212, 163, 115, 0.12) 0%, transparent 46%), radial-gradient(circle at 14% 88%, rgba(132, 169, 140, 0.1) 0%, transparent 44%), repeating-radial-gradient(circle at 50% 50%, rgba(92, 82, 64, 0.015) 0px, transparent 2px, transparent 6px)',
    paperDotColor: 'rgba(110, 108, 84, 0.34)',
    ruleLineColor: 'rgba(107, 112, 85, 0.15)',
    marginLineColor: 'rgba(182, 128, 78, 0.28)',
    inkColor: '#302820',
    inkMutedColor: '#756856',
    stampBg: 'rgba(132, 169, 140, 0.12)',
    stampBorder: 'rgba(92, 128, 100, 0.34)',
    stampText: '#3f5a44',
    penBarrel: '#594230',
    penBarrelShade: '#36261b',
    penTrim: '#d4a373',
    penNib: '#edd1a6',
    penInk: '#433326',
    isDarkPaper: false,
  },
  'Aşk & Romantik': {
    name: 'Aşk & Romantik',
    coverImage: coverAskRomantik,
    coverTitle: 'Bordo Kadife Günlük',
    coverOverlay: 'linear-gradient(160deg, rgba(245,194,139,0.08) 0%, rgba(41,10,20,0.28) 100%)',
    spineColor: '#4c0d20',
    monogramColor: '#f5c28b',
    monogramGlow: 'rgba(245, 194, 139, 0.48)',
    ribbonColor: '#fb7185',
    endpaperBg: 'radial-gradient(circle at 30% 30%, #3d1122 0%, #2b0916 65%, #1c050e 100%)',
    paperBg: '#faf1f0',
    paperEdgeColor: '#e4ccd0',
    paperAltBg: '#f3e7e8',
    paperPattern: 'lined',
    paperKindLabel: 'Gül fildişi çizgili',
    paperGrainOverlay:
      'radial-gradient(circle at 90% 10%, rgba(245, 194, 139, 0.14) 0%, transparent 45%), radial-gradient(circle at 12% 90%, rgba(225, 29, 72, 0.06) 0%, transparent 46%)',
    paperDotColor: 'rgba(190, 62, 92, 0.2)',
    ruleLineColor: 'rgba(168, 72, 92, 0.14)',
    marginLineColor: 'rgba(190, 56, 86, 0.22)',
    inkColor: '#421b27',
    inkMutedColor: '#8d5869',
    stampBg: 'rgba(190, 18, 60, 0.06)',
    stampBorder: 'rgba(190, 18, 60, 0.26)',
    stampText: '#9a1f42',
    penBarrel: '#7c1a36',
    penBarrelShade: '#450c1d',
    penTrim: '#f0b884',
    penNib: '#f7d5ad',
    penInk: '#6b122d',
    isDarkPaper: false,
  },
  'Gece Moru': {
    name: 'Gece Moru',
    coverImage: coverGeceMoru,
    coverTitle: 'Yıldızlı Gece Defteri',
    coverOverlay: 'linear-gradient(160deg, rgba(192,132,252,0.06) 0%, rgba(19,16,38,0.24) 100%)',
    spineColor: '#1e1938',
    monogramColor: '#e9d5ff',
    monogramGlow: 'rgba(192, 132, 252, 0.5)',
    ribbonColor: '#c084fc',
    endpaperBg: 'radial-gradient(circle at 75% 20%, #2c2154 0%, #1b1636 65%, #110d24 100%)',
    paperBg: '#1c1b2f',
    paperEdgeColor: '#2d2a49',
    paperAltBg: '#222138',
    paperPattern: 'dotted',
    paperKindLabel: 'Yıldız tozu noktalı',
    paperGrainOverlay:
      'radial-gradient(circle at 86% 12%, rgba(192, 132, 252, 0.09) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(232, 121, 249, 0.06) 0%, transparent 44%)',
    paperDotColor: 'rgba(216, 180, 254, 0.26)',
    ruleLineColor: 'rgba(192, 132, 252, 0.12)',
    marginLineColor: 'rgba(232, 121, 249, 0.22)',
    inkColor: '#ebe7f7',
    inkMutedColor: '#a49fc4',
    stampBg: 'rgba(192, 132, 252, 0.09)',
    stampBorder: 'rgba(192, 132, 252, 0.32)',
    stampText: '#d8b4fe',
    penBarrel: '#312352',
    penBarrelShade: '#18102d',
    penTrim: '#d8b4fe',
    penNib: '#e2e8f0',
    penInk: '#e9d5ff',
    isDarkPaper: true,
  },
  'Siber Mavi': {
    name: 'Siber Mavi',
    coverImage: coverSiberMavi,
    coverTitle: 'Safir Eskiz Ajandası',
    coverOverlay: 'linear-gradient(160deg, rgba(56,189,248,0.08) 0%, rgba(11,17,32,0.24) 100%)',
    spineColor: '#0e2547',
    monogramColor: '#7dd3fc',
    monogramGlow: 'rgba(56, 189, 248, 0.48)',
    ribbonColor: '#38bdf8',
    endpaperBg: 'linear-gradient(145deg, #102442 0%, #163057 60%, #0b1830 100%)',
    paperBg: '#141e30',
    paperEdgeColor: '#22324f',
    paperAltBg: '#19253b',
    paperPattern: 'grid',
    paperKindLabel: 'Eskiz arduvaz kareli',
    paperGrainOverlay:
      'radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.08) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(129, 140, 248, 0.07) 0%, transparent 46%)',
    paperDotColor: 'rgba(125, 211, 252, 0.07)',
    ruleLineColor: 'rgba(56, 189, 248, 0.12)',
    marginLineColor: 'rgba(129, 140, 248, 0.24)',
    inkColor: '#e4eef8',
    inkMutedColor: '#8eaac8',
    stampBg: 'rgba(56, 189, 248, 0.09)',
    stampBorder: 'rgba(56, 189, 248, 0.34)',
    stampText: '#8cd4f8',
    penBarrel: '#1a355b',
    penBarrelShade: '#0d1c33',
    penTrim: '#7dd3fc',
    penNib: '#cbd5e1',
    penInk: '#7dd3fc',
    isDarkPaper: true,
  },
  Yılbaşı: {
    name: 'Yılbaşı',
    coverImage: coverYilbasi,
    coverTitle: 'Zümrüt Yılbaşı Defteri',
    coverOverlay: 'linear-gradient(160deg, rgba(245,196,81,0.08) 0%, rgba(10,24,20,0.28) 100%)',
    spineColor: '#0f2b22',
    monogramColor: '#f5d47a',
    monogramGlow: 'rgba(245, 196, 81, 0.48)',
    ribbonColor: '#b91c1c',
    endpaperBg: 'radial-gradient(circle at 30% 25%, #163d30 0%, #0d241c 65%, #071611 100%)',
    paperBg: '#f6f0e3',
    paperEdgeColor: '#d6ccb7',
    paperAltBg: '#eee7d9',
    paperPattern: 'lined',
    paperKindLabel: 'Kış fildişi çizgili',
    paperGrainOverlay:
      'radial-gradient(circle at 90% 10%, rgba(245, 196, 81, 0.12) 0%, transparent 45%), radial-gradient(circle at 12% 90%, rgba(22, 78, 56, 0.07) 0%, transparent 46%), repeating-radial-gradient(circle at 45% 55%, rgba(22, 78, 56, 0.012) 0px, transparent 2px, transparent 5px)',
    paperDotColor: 'rgba(22, 78, 56, 0.22)',
    ruleLineColor: 'rgba(28, 78, 58, 0.14)',
    marginLineColor: 'rgba(170, 42, 42, 0.24)',
    inkColor: '#1d2f27',
    inkMutedColor: '#587065',
    stampBg: 'rgba(185, 28, 28, 0.06)',
    stampBorder: 'rgba(185, 28, 28, 0.26)',
    stampText: '#922222',
    penBarrel: '#144533',
    penBarrelShade: '#0a241b',
    penTrim: '#e5b94d',
    penNib: '#f5d47a',
    penInk: '#123a2c',
    isDarkPaper: false,
  },
};

export function getJournalThemeStyle(theme: ThemeName): JournalThemeStyle {
  return JOURNAL_THEME_STYLES[theme] || JOURNAL_THEME_STYLES['Orijinal Krem'];
}
