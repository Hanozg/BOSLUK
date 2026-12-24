import coverOrijinalKrem from '../assets/images/journal_cover_orijinal_krem.jpg';
import coverAnimeSakura from '../assets/images/journal_cover_anime_sakura.jpg';
import coverCozyLofi from '../assets/images/journal_cover_cozy_lofi.jpg';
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
  'Eski Sahaf': {
    name: 'Eski Sahaf',
    coverImage: coverOrijinalKrem,
    coverTitle: 'Sahaf Meşe Günlüğü',
    coverOverlay: 'linear-gradient(160deg, rgba(127,45,56,0.28) 0%, rgba(27,18,14,0.52) 100%)',
    spineColor: '#3a1f19',
    monogramColor: '#e5b974',
    monogramGlow: 'rgba(212, 162, 89, 0.45)',
    ribbonColor: '#8c3340',
    endpaperBg: 'radial-gradient(circle at 30% 25%, #3a231c 0%, #261611 65%, #190e0a 100%)',
    paperBg: '#f3ead6',
    paperEdgeColor: '#d4c3a3',
    paperAltBg: '#eadec5',
    paperPattern: 'lined',
    paperKindLabel: 'Eski sahaf parşömeni',
    paperGrainOverlay:
      'radial-gradient(circle at 90% 10%, rgba(212, 162, 89, 0.14) 0%, transparent 45%), radial-gradient(circle at 12% 90%, rgba(127, 45, 56, 0.08) 0%, transparent 46%), repeating-radial-gradient(circle at 42% 48%, rgba(82, 54, 32, 0.018) 0px, transparent 2px, transparent 5px)',
    paperDotColor: 'rgba(130, 92, 52, 0.22)',
    ruleLineColor: 'rgba(128, 88, 52, 0.16)',
    marginLineColor: 'rgba(140, 51, 64, 0.26)',
    inkColor: '#2d1d14',
    inkMutedColor: '#765c45',
    stampBg: 'rgba(140, 51, 64, 0.08)',
    stampBorder: 'rgba(140, 51, 64, 0.3)',
    stampText: '#7a2733',
    penBarrel: '#59232c',
    penBarrelShade: '#2e1116',
    penTrim: '#d4a259',
    penNib: '#ecc785',
    penInk: '#3d1f18',
    isDarkPaper: false,
  },
  "90'lar Kaset": {
    name: "90'lar Kaset",
    coverImage: coverCozyLofi,
    coverTitle: 'Analog Kayıt Defteri',
    coverOverlay: 'linear-gradient(160deg, rgba(223,132,72,0.16) 0%, rgba(29,25,23,0.42) 100%)',
    spineColor: '#3a2c25',
    monogramColor: '#f3d7b0',
    monogramGlow: 'rgba(223, 132, 72, 0.44)',
    ribbonColor: '#df8448',
    endpaperBg: 'linear-gradient(145deg, #2b2320 0%, #3a2d26 60%, #1f1916 100%)',
    paperBg: '#f1e6d5',
    paperEdgeColor: '#d3c2a8',
    paperAltBg: '#e7dac6',
    paperPattern: 'dotted',
    paperKindLabel: 'Krem kaset etiketi noktalı',
    paperGrainOverlay:
      'radial-gradient(circle at 86% 14%, rgba(223, 132, 72, 0.12) 0%, transparent 45%), radial-gradient(circle at 14% 88%, rgba(217, 176, 106, 0.1) 0%, transparent 44%), repeating-radial-gradient(circle at 52% 48%, rgba(74, 58, 46, 0.015) 0px, transparent 2px, transparent 6px)',
    paperDotColor: 'rgba(138, 98, 66, 0.3)',
    ruleLineColor: 'rgba(128, 92, 62, 0.15)',
    marginLineColor: 'rgba(205, 110, 52, 0.28)',
    inkColor: '#2e221b',
    inkMutedColor: '#756051',
    stampBg: 'rgba(223, 132, 72, 0.1)',
    stampBorder: 'rgba(190, 104, 48, 0.32)',
    stampText: '#9a4d22',
    penBarrel: '#4d362c',
    penBarrelShade: '#281b15',
    penTrim: '#df8448',
    penNib: '#f0c492',
    penInk: '#3d281e',
    isDarkPaper: false,
  },
  'Ege Akşamı': {
    name: 'Ege Akşamı',
    coverImage: coverOrijinalKrem,
    coverTitle: 'Zeytinlik Defteri',
    coverOverlay: 'linear-gradient(160deg, rgba(95,115,80,0.22) 0%, rgba(184,86,57,0.22) 100%)',
    spineColor: '#556648',
    monogramColor: '#f7efe2',
    monogramGlow: 'rgba(184, 86, 57, 0.35)',
    ribbonColor: '#b85639',
    endpaperBg: 'radial-gradient(circle at 25% 25%, #e6dfd0 0%, #d4cbba 60%, #c4b8a2 100%)',
    paperBg: '#f4eee2',
    paperEdgeColor: '#d7cebc',
    paperAltBg: '#ebe3d4',
    paperPattern: 'lined',
    paperKindLabel: 'Taş kremi çizgili',
    paperGrainOverlay:
      'radial-gradient(circle at 88% 12%, rgba(184, 86, 57, 0.1) 0%, transparent 46%), radial-gradient(circle at 12% 90%, rgba(95, 115, 80, 0.09) 0%, transparent 44%), repeating-radial-gradient(circle at 46% 52%, rgba(74, 82, 62, 0.014) 0px, transparent 2px, transparent 5px)',
    paperDotColor: 'rgba(95, 115, 80, 0.24)',
    ruleLineColor: 'rgba(95, 110, 82, 0.15)',
    marginLineColor: 'rgba(184, 86, 57, 0.26)',
    inkColor: '#2a3023',
    inkMutedColor: '#666e58',
    stampBg: 'rgba(184, 86, 57, 0.08)',
    stampBorder: 'rgba(184, 86, 57, 0.28)',
    stampText: '#964028',
    penBarrel: '#516344',
    penBarrelShade: '#303b28',
    penTrim: '#b85639',
    penNib: '#e6b89c',
    penInk: '#34402b',
    isDarkPaper: false,
  },
  'Sisli Orman': {
    name: 'Sisli Orman',
    coverImage: coverYilbasi,
    coverTitle: 'Çam & Sis Defteri',
    coverOverlay: 'linear-gradient(160deg, rgba(112,144,125,0.2) 0%, rgba(18,28,24,0.44) 100%)',
    spineColor: '#1d2d26',
    monogramColor: '#e6b97a',
    monogramGlow: 'rgba(217, 153, 82, 0.42)',
    ribbonColor: '#5c7a69',
    endpaperBg: 'radial-gradient(circle at 30% 25%, #24362e 0%, #17231e 65%, #0f1714 100%)',
    paperBg: '#eff1eb',
    paperEdgeColor: '#ccd2c6',
    paperAltBg: '#e5e9e0',
    paperPattern: 'dotted',
    paperKindLabel: 'Sis grisi pamuk noktalı',
    paperGrainOverlay:
      'radial-gradient(circle at 88% 12%, rgba(217, 153, 82, 0.1) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(112, 144, 125, 0.12) 0%, transparent 44%), repeating-radial-gradient(circle at 48% 52%, rgba(30, 48, 40, 0.014) 0px, transparent 2px, transparent 6px)',
    paperDotColor: 'rgba(72, 102, 86, 0.3)',
    ruleLineColor: 'rgba(64, 92, 78, 0.14)',
    marginLineColor: 'rgba(196, 128, 60, 0.28)',
    inkColor: '#1f2b25',
    inkMutedColor: '#5b6f64',
    stampBg: 'rgba(92, 122, 105, 0.12)',
    stampBorder: 'rgba(72, 102, 86, 0.32)',
    stampText: '#355244',
    penBarrel: '#2a4236',
    penBarrelShade: '#15221c',
    penTrim: '#d99952',
    penNib: '#eed0a1',
    penInk: '#1f362c',
    isDarkPaper: false,
  },
};

export function getJournalThemeStyle(theme: ThemeName): JournalThemeStyle {
  return JOURNAL_THEME_STYLES[theme] || JOURNAL_THEME_STYLES['Orijinal Krem'];
}
