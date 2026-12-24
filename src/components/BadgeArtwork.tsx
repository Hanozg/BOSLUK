import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type { BadgeTier } from '../types/bosluk';

export const GENERATED_BADGE_ART: Record<string, string> = {
  efsane_kasif: '/src/assets/images/badge_efsane_kasif_1797774107120.jpg',
  tum_dunyalar: '/src/assets/images/badge_tum_dunyalar_1797774107697.jpg',
  seviye_ustasi: '/src/assets/images/badge_seviye_ustasi_1797774107976.jpg',
  kitap_kurdu: '/src/assets/images/badge_kitap_kurdu_1797774109649.jpg',
  sinefil: '/src/assets/images/badge_sinefil_1797774109818.jpg',
  buyuk_usta: '/src/assets/images/badge_buyuk_usta_1797774109512.jpg',
};

export interface TierMetalStyle {
  rarityLabel: string;
  frameGradient: string;
  glowColor: string;
  accentHex: string;
}

export const TIER_METAL_STYLES: Record<BadgeTier, TierMetalStyle> = {
  Başlangıç: {
    rarityLabel: 'Bronz Başarım',
    frameGradient: 'linear-gradient(135deg, #f3c18c 0%, #b4692c 48%, #6d3b15 100%)',
    glowColor: 'rgba(217, 134, 66, 0.42)',
    accentHex: '#e29d5b',
  },
  Kategori: {
    rarityLabel: 'Gümüş Başarım',
    frameGradient: 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 50%, #475569 100%)',
    glowColor: 'rgba(148, 163, 184, 0.42)',
    accentHex: '#cbd5e1',
  },
  Keşif: {
    rarityLabel: 'Altın Başarım',
    frameGradient: 'linear-gradient(135deg, #fef08a 0%, #eab308 48%, #a16207 100%)',
    glowColor: 'rgba(234, 179, 8, 0.48)',
    accentHex: '#facc15',
  },
  Ustalık: {
    rarityLabel: 'Efsanevi Başarım',
    frameGradient: 'linear-gradient(135deg, #f5d0fe 0%, #c084fc 36%, #facc15 72%, #7e22ce 100%)',
    glowColor: 'rgba(192, 132, 252, 0.58)',
    accentHex: '#e879f9',
  },
};

interface SvgCrestPalette {
  bgInner: string;
  bgOuter: string;
  frameLight: string;
  frameMid: string;
  frameDark: string;
  rayColor: string;
}

const CREST_PALETTES: Record<string, SvgCrestPalette> = {
  ilk_adim: {
    bgInner: '#7c2d12',
    bgOuter: '#1c0f0a',
    frameLight: '#fed7aa',
    frameMid: '#c27438',
    frameDark: '#5b2d10',
    rayColor: '#fbbf24',
  },
  favori_avcisi: {
    bgInner: '#881337',
    bgOuter: '#200712',
    frameLight: '#fde68a',
    frameMid: '#d97706',
    frameDark: '#6b3207',
    rayColor: '#fb7185',
  },
  kasif: {
    bgInner: '#115e59',
    bgOuter: '#062022',
    frameLight: '#fef08a',
    frameMid: '#ca8a04',
    frameDark: '#5c3c05',
    rayColor: '#5eead4',
  },
  cok_yonlu: {
    bgInner: '#1e3a8a',
    bgOuter: '#0a1230',
    frameLight: '#e2e8f0',
    frameMid: '#94a3b8',
    frameDark: '#334155',
    rayColor: '#60a5fa',
  },
  istikrarli_seri: {
    bgInner: '#9a3412',
    bgOuter: '#220b05',
    frameLight: '#fef08a',
    frameMid: '#ea580c',
    frameDark: '#6b2207',
    rayColor: '#fde047',
  },
  dizi_maratoncusu: {
    bgInner: '#0c4a6e',
    bgOuter: '#071728',
    frameLight: '#bae6fd',
    frameMid: '#0284c7',
    frameDark: '#0f2b46',
    rayColor: '#38bdf8',
  },
  gurme_sef: {
    bgInner: '#7f1d1d',
    bgOuter: '#1f0808',
    frameLight: '#fde68a',
    frameMid: '#d97706',
    frameDark: '#5c2b08',
    rayColor: '#fb923c',
  },
  zinde_yasam: {
    bgInner: '#065f46',
    bgOuter: '#041f18',
    frameLight: '#d1fae5',
    frameMid: '#10b981',
    frameDark: '#064e3b',
    rayColor: '#34d399',
  },
  bulmaca_dehasi: {
    bgInner: '#312e81',
    bgOuter: '#0f0e2c',
    frameLight: '#e0e7ff',
    frameMid: '#818cf8',
    frameDark: '#312e81',
    rayColor: '#a5b4fc',
  },
  zanaatkar: {
    bgInner: '#831843',
    bgOuter: '#240718',
    frameLight: '#fecdd3',
    frameMid: '#e11d48',
    frameDark: '#6b102d',
    rayColor: '#fda4af',
  },
  anime_ustasi: {
    bgInner: '#5b214f',
    bgOuter: '#1a0c24',
    frameLight: '#fbcfe8',
    frameMid: '#db2777',
    frameDark: '#4a0d38',
    rayColor: '#f472b6',
  },
  ilk_damla: {
    bgInner: '#134e4a',
    bgOuter: '#06201f',
    frameLight: '#ccfbf1',
    frameMid: '#14b8a6',
    frameDark: '#0f766e',
    rayColor: '#5eead4',
  },
  kok_saldi: {
    bgInner: '#365314',
    bgOuter: '#142108',
    frameLight: '#ecfccb',
    frameMid: '#84cc16',
    frameDark: '#3f6212',
    rayColor: '#a3e635',
  },
  kendi_ritminde: {
    bgInner: '#14532d',
    bgOuter: '#052212',
    frameLight: '#fde68a',
    frameMid: '#d97706',
    frameDark: '#166534',
    rayColor: '#fbbf24',
  },
  dort_mevsim_90: {
    bgInner: '#166534',
    bgOuter: '#062514',
    frameLight: '#bbf7d0',
    frameMid: '#22c55e',
    frameDark: '#14532d',
    rayColor: '#86efac',
  },
  dort_mevsim_180: {
    bgInner: '#78350f',
    bgOuter: '#271104',
    frameLight: '#fef08a',
    frameMid: '#f59e0b',
    frameDark: '#78350f',
    rayColor: '#fcd34d',
  },
  dort_mevsim_270: {
    bgInner: '#7c2d12',
    bgOuter: '#220b05',
    frameLight: '#fed7aa',
    frameMid: '#ea580c',
    frameDark: '#7c2d12',
    rayColor: '#fb923c',
  },
  topragin_dostu: {
    bgInner: '#064e3b',
    bgOuter: '#021d15',
    frameLight: '#fef9c3',
    frameMid: '#eab308',
    frameDark: '#065f46',
    rayColor: '#facc15',
  },
  haftanin_ritmi: {
    bgInner: '#1e3a5f',
    bgOuter: '#091526',
    frameLight: '#fde68a',
    frameMid: '#d97706',
    frameDark: '#78350f',
    rayColor: '#fbbf24',
  },
};

function renderSteamCrestMotif(badgeId: string): React.ReactNode {
  switch (badgeId) {
    case 'ilk_adim':
      return (
        <g>
          {/* Radiant sunrise horizon & golden trail */}
          <circle cx="100" cy="108" r="36" fill="url(#goldGlow)" opacity="0.88" />
          <path d="M 38 144 Q 100 112 162 144 L 162 168 L 38 168 Z" fill="#431407" />
          <path d="M 88 166 Q 98 134 108 112 Q 112 134 126 166 Z" fill="#fbbf24" opacity="0.82" />
          {/* Sculpted wing-boot / first step crest */}
          <path
            d="M 68 122 C 66 96, 86 78, 100 66 C 114 78, 134 96, 132 122 C 122 134, 108 138, 100 138 C 92 138, 78 134, 68 122 Z"
            fill="url(#metalGold)"
            stroke="#fff7ed"
            strokeWidth="2.5"
          />
          <polygon
            points="100,76 106,94 124,94 110,105 115,122 100,111 85,122 90,105 76,94 94,94"
            fill="#7c2d12"
          />
          <polygon
            points="100,82 104,95 117,95 107,103 111,115 100,107 89,115 93,103 83,95 96,95"
            fill="#fef08a"
          />
        </g>
      );

    case 'favori_avcisi':
      return (
        <g>
          {/* Ornate collector's golden locket & faceted ruby heart */}
          <circle cx="100" cy="104" r="46" fill="none" stroke="url(#metalGold)" strokeWidth="7" />
          <circle cx="100" cy="104" r="38" fill="#3b0719" stroke="#fde68a" strokeWidth="1.5" opacity="0.8" />
          <path
            d="M 100 136 C 68 114, 58 92, 72 78 C 82 68, 96 74, 100 84 C 104 74, 118 68, 128 78 C 142 92, 132 114, 100 136 Z"
            fill="url(#rubyGem)"
            stroke="#fef3c7"
            strokeWidth="2.5"
          />
          {/* Facet cuts */}
          <polygon points="100,88 80,84 88,108 100,130" fill="#fda4af" opacity="0.38" />
          <polygon points="100,88 120,84 112,108 100,130" fill="#881337" opacity="0.45" />
          <polygon points="100,88 88,108 112,108" fill="#ffffff" opacity="0.35" />
          {/* Crown clasp at top */}
          <polygon points="86,58 93,46 100,54 107,46 114,58" fill="url(#metalGold)" />
        </g>
      );

    case 'kasif':
      return (
        <g>
          {/* Vintage brass explorer compass & spyglass */}
          <circle cx="100" cy="100" r="48" fill="#042f2e" stroke="url(#metalGold)" strokeWidth="6" />
          <circle cx="100" cy="100" r="39" fill="none" stroke="#5eead4" strokeWidth="1.5" strokeDasharray="4 4" />
          {/* 4 cardinal golden compass points */}
          <polygon points="100,48 110,92 100,100 90,92" fill="#fef08a" />
          <polygon points="100,152 110,108 100,100 90,108" fill="#ca8a04" />
          <polygon points="152,100 108,110 100,100 108,90" fill="#fde047" />
          <polygon points="48,100 92,110 100,100 92,90" fill="#a16207" />
          {/* Diagonal minor points */}
          <polygon points="134,66 107,93 100,100 107,107" fill="#5eead4" opacity="0.8" />
          <polygon points="66,134 93,107 100,100 93,93" fill="#14b8a6" opacity="0.8" />
          <polygon points="66,66 93,93 100,100 93,107" fill="#5eead4" opacity="0.7" />
          <polygon points="134,134 107,107 100,100 107,93" fill="#0d9488" opacity="0.7" />
          <circle cx="100" cy="100" r="10" fill="url(#metalGold)" stroke="#ffffff" strokeWidth="2" />
        </g>
      );

    case 'cok_yonlu':
      return (
        <g>
          {/* Four-quadrant stained-glass elemental prism shield */}
          <polygon
            points="100,42 154,100 100,158 46,100"
            fill="#0f172a"
            stroke="url(#metalGold)"
            strokeWidth="6"
          />
          <polygon points="100,50 146,100 100,100" fill="#38bdf8" opacity="0.85" />
          <polygon points="100,50 54,100 100,100" fill="#a78bfa" opacity="0.85" />
          <polygon points="100,150 146,100 100,100" fill="#34d399" opacity="0.85" />
          <polygon points="100,150 54,100 100,100" fill="#fb923c" opacity="0.85" />
          <line x1="100" y1="46" x2="100" y2="154" stroke="#fef08a" strokeWidth="3" />
          <line x1="50" y1="100" x2="150" y2="100" stroke="#fef08a" strokeWidth="3" />
          <polygon
            points="100,82 118,100 100,118 82,100"
            fill="url(#metalGold)"
            stroke="#ffffff"
            strokeWidth="2"
          />
        </g>
      );

    case 'istikrarli_seri':
      return (
        <g>
          {/* Blazing triple phoenix flame in golden chalice */}
          <path
            d="M 100 44 C 122 68, 140 88, 134 118 C 128 142, 114 152, 100 154 C 86 152, 72 142, 66 118 C 60 88, 78 68, 100 44 Z"
            fill="#f97316"
            stroke="#fef08a"
            strokeWidth="2.5"
          />
          <path
            d="M 100 66 C 116 84, 126 102, 120 124 C 115 140, 107 146, 100 148 C 93 146, 85 140, 80 124 C 74 102, 84 84, 100 66 Z"
            fill="#facc15"
          />
          <path
            d="M 100 90 C 110 104, 113 118, 108 134 C 105 140, 102 143, 100 144 C 98 143, 95 140, 92 134 C 87 118, 90 104, 100 90 Z"
            fill="#fffbeb"
          />
          {/* Winged laurel base */}
          <path d="M 60 140 Q 100 162 140 140" fill="none" stroke="url(#metalGold)" strokeWidth="7" strokeLinecap="round" />
          <circle cx="100" cy="148" r="7" fill="#fef08a" stroke="#9a3412" strokeWidth="2" />
        </g>
      );

    case 'dizi_maratoncusu':
      return (
        <g>
          {/* Glowing armored retro screen + golden marathon lightning */}
          <rect
            x="48"
            y="64"
            width="104"
            height="76"
            rx="16"
            fill="#082f49"
            stroke="url(#metalGold)"
            strokeWidth="6"
          />
          <rect x="58" y="74" width="84" height="56" rx="9" fill="#0ea5e9" opacity="0.32" />
          {/* Antennas */}
          <line x1="84" y1="64" x2="66" y2="42" stroke="url(#metalGold)" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="116" y1="64" x2="134" y2="42" stroke="url(#metalGold)" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="66" cy="42" r="5" fill="#fef08a" />
          <circle cx="134" cy="42" r="5" fill="#fef08a" />
          {/* Play shield + electric bolt */}
          <polygon points="88,84 122,102 88,120" fill="url(#metalGold)" stroke="#ffffff" strokeWidth="2" />
          <path d="M 74 148 L 126 148" stroke="url(#metalGold)" strokeWidth="6" strokeLinecap="round" />
        </g>
      );

    case 'gurme_sef':
      return (
        <g>
          {/* Crossed golden chef blades + crowned golden toque */}
          <line x1="58" y1="146" x2="142" y2="62" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
          <line x1="142" y1="146" x2="58" y2="62" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
          <path
            d="M 66 102 C 54 96, 54 74, 72 72 C 76 54, 124 54, 128 72 C 146 74, 146 96, 134 102 L 130 132 L 70 132 Z"
            fill="#fffbeb"
            stroke="url(#metalGold)"
            strokeWidth="5"
          />
          <rect x="68" y="124" width="64" height="14" rx="4" fill="url(#metalGold)" />
          <polygon points="100,74 104,84 115,84 106,90 109,101 100,94 91,101 94,90 85,84 96,84" fill="#ea580c" />
        </g>
      );

    case 'zinde_yasam':
      return (
        <g>
          {/* Sculpted emerald-gold winged shield & vitality lightning */}
          <path
            d="M 100 44 L 146 64 L 140 118 C 136 138, 118 152, 100 160 C 82 152, 64 138, 60 118 L 54 64 Z"
            fill="#064e3b"
            stroke="url(#metalGold)"
            strokeWidth="6"
          />
          <path
            d="M 100 54 L 136 70 L 131 114 C 128 130, 114 142, 100 148 C 86 142, 72 130, 69 114 L 64 70 Z"
            fill="#10b981"
            opacity="0.35"
          />
          <polygon
            points="108,66 78,106 98,106 90,140 124,96 103,96"
            fill="url(#metalGold)"
            stroke="#ffffff"
            strokeWidth="2"
          />
        </g>
      );

    case 'bulmaca_dehasi':
      return (
        <g>
          {/* Arcane 3x3 gilded cipher grid with illuminated X-Wing diagonals */}
          <rect
            x="54"
            y="54"
            width="92"
            height="92"
            rx="12"
            fill="#1e1b4b"
            stroke="url(#metalGold)"
            strokeWidth="5.5"
          />
          <line x1="85" y1="56" x2="85" y2="144" stroke="#818cf8" strokeWidth="2.5" />
          <line x1="115" y1="56" x2="115" y2="144" stroke="#818cf8" strokeWidth="2.5" />
          <line x1="56" y1="85" x2="144" y2="85" stroke="#818cf8" strokeWidth="2.5" />
          <line x1="56" y1="115" x2="144" y2="115" stroke="#818cf8" strokeWidth="2.5" />
          {/* Glowing X-Wing connection */}
          <line x1="70" y1="70" x2="130" y2="130" stroke="#fef08a" strokeWidth="3.5" opacity="0.85" />
          <line x1="130" y1="70" x2="70" y2="130" stroke="#fef08a" strokeWidth="3.5" opacity="0.85" />
          <circle cx="70" cy="70" r="8" fill="url(#metalGold)" />
          <circle cx="130" cy="70" r="8" fill="url(#metalGold)" />
          <circle cx="70" cy="130" r="8" fill="url(#metalGold)" />
          <circle cx="130" cy="130" r="8" fill="url(#metalGold)" />
          <circle cx="100" cy="100" r="11" fill="#facc15" stroke="#ffffff" strokeWidth="2.5" />
        </g>
      );

    case 'anime_ustasi':
      return (
        <g>
          {/* Moonlit sakura rising disc & stylized torii silhouette */}
          <circle cx="100" cy="96" r="40" fill="#fbcfe8" opacity="0.92" />
          <circle cx="100" cy="96" r="33" fill="#f472b6" opacity="0.45" />
          {/* Torii gate crest */}
          <rect x="64" y="76" width="72" height="8" rx="4" fill="#3b0764" stroke="url(#metalGold)" strokeWidth="2" />
          <rect x="70" y="90" width="60" height="6" rx="2" fill="#3b0764" />
          <rect x="78" y="80" width="8" height="58" rx="2" fill="#3b0764" stroke="#fbcfe8" strokeWidth="1.5" />
          <rect x="114" y="80" width="8" height="58" rx="2" fill="#3b0764" stroke="#fbcfe8" strokeWidth="1.5" />
          {/* Golden star spark & falling sakura petals */}
          <polygon points="100,46 104,58 116,62 104,66 100,78 96,66 84,62 96,58" fill="#fef08a" />
          <ellipse cx="62" cy="118" rx="6" ry="3.5" transform="rotate(-25 62 118)" fill="#fce7f3" />
          <ellipse cx="140" cy="108" rx="6" ry="3.5" transform="rotate(30 140 108)" fill="#fce7f3" />
          <ellipse cx="132" cy="138" rx="5" ry="3" transform="rotate(-15 132 138)" fill="#fbcfe8" />
        </g>
      );

    case 'ilk_damla':
      return (
        <g>
          <path
            d="M 100 44 C 122 80, 140 104, 140 124 A 40 40 0 1 1 60 124 C 60 104, 78 80, 100 44 Z"
            fill="#14b8a6"
            stroke="#ccfbf1"
            strokeWidth="3"
          />
          <path d="M 88 112 C 88 128, 96 138, 104 142" fill="none" stroke="#99f6e4" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
        </g>
      );

    case 'kok_saldi':
      return (
        <g>
          <path d="M 100 130 L 100 72" stroke="url(#metalGold)" strokeWidth="7" strokeLinecap="round" />
          <path d="M 100 96 C 72 90, 58 68, 66 56 C 84 62, 98 76, 100 96 Z" fill="#84cc16" stroke="#ecfccb" strokeWidth="2.5" />
          <path d="M 100 84 C 128 78, 142 56, 134 44 C 116 50, 102 64, 100 84 Z" fill="#a3e635" stroke="#ecfccb" strokeWidth="2.5" />
          <path d="M 60 142 Q 100 122 140 142" fill="none" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />
        </g>
      );

    case 'kendi_ritminde':
    case 'dort_mevsim_90':
    case 'dort_mevsim_180':
    case 'dort_mevsim_270':
      return (
        <g>
          <circle cx="100" cy="100" r="46" fill="none" stroke="url(#metalGold)" strokeWidth="5" opacity="0.88" />
          <path d="M 100 140 L 100 74" stroke="#78350f" strokeWidth="8" strokeLinecap="round" />
          <circle cx="76" cy="86" r="22" fill={badgeId === 'dort_mevsim_270' ? '#ea580c' : badgeId === 'dort_mevsim_180' ? '#eab308' : '#22c55e'} opacity="0.92" />
          <circle cx="124" cy="86" r="22" fill={badgeId === 'dort_mevsim_270' ? '#f97316' : badgeId === 'dort_mevsim_180' ? '#f59e0b' : '#16a34a'} opacity="0.92" />
          <circle cx="100" cy="68" r="24" fill={badgeId === 'dort_mevsim_270' ? '#fb923c' : badgeId === 'dort_mevsim_180' ? '#fde047' : '#86efac'} />
        </g>
      );

    case 'topragin_dostu':
      return (
        <g>
          <circle cx="100" cy="100" r="54" fill="none" stroke="#facc15" strokeWidth="4" strokeDasharray="8 6" opacity="0.9" />
          <path d="M 90 146 L 100 92 L 110 146 Z" fill="#5b3a29" />
          <circle cx="68" cy="92" r="24" fill="#15803d" />
          <circle cx="132" cy="92" r="24" fill="#15803d" />
          <circle cx="100" cy="70" r="32" fill="#22c55e" stroke="#fef08a" strokeWidth="2.5" />
          <polygon points="100,48 104,58 114,58 106,64 109,74 100,68 91,74 94,64 86,58 96,58" fill="#fef08a" />
        </g>
      );

    case 'haftanin_ritmi':
      return (
        <g>
          <circle cx="100" cy="100" r="46" fill="#0f2942" stroke="url(#metalGold)" strokeWidth="6" />
          <circle cx="100" cy="100" r="33" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="24 8" />
          <path d="M 74 108 L 90 92 L 104 104 L 128 76" fill="none" stroke="#fef08a" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="74" cy="108" r="6" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
          <circle cx="104" cy="104" r="6" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
          <circle cx="128" cy="76" r="7" fill="#fef08a" stroke="#b45309" strokeWidth="2" />
        </g>
      );

    case 'zanaatkar':
    default:
      return (
        <g>
          {/* Crossed golden knitting needles & sculpted rose yarn crest */}
          <line x1="52" y1="146" x2="148" y2="52" stroke="url(#metalGold)" strokeWidth="7" strokeLinecap="round" />
          <line x1="148" y1="146" x2="52" y2="52" stroke="url(#metalGold)" strokeWidth="7" strokeLinecap="round" />
          <circle cx="148" cy="52" r="9" fill="#fef08a" stroke="#be123c" strokeWidth="2" />
          <circle cx="52" cy="52" r="9" fill="#fef08a" stroke="#be123c" strokeWidth="2" />
          <circle cx="100" cy="104" r="38" fill="url(#rubyGem)" stroke="#fde68a" strokeWidth="4" />
          <path d="M 68 92 Q 100 76 132 94" fill="none" stroke="#ffe4e6" strokeWidth="5" strokeLinecap="round" opacity="0.82" />
          <path d="M 66 108 Q 100 92 134 110" fill="none" stroke="#fda4af" strokeWidth="5" strokeLinecap="round" opacity="0.82" />
          <path d="M 74 124 Q 100 112 126 124" fill="none" stroke="#ffe4e6" strokeWidth="4.5" strokeLinecap="round" opacity="0.72" />
        </g>
      );
  }
}

function SteamSvgCrest({ badgeId, name }: { badgeId: string; name: string }) {
  const palette = CREST_PALETTES[badgeId] || CREST_PALETTES.ilk_adim;

  return (
    <svg
      viewBox="0 0 200 200"
      className="w-full h-full block"
      role="img"
      aria-label={`${name} Steam başarım rozeti`}
    >
      <defs>
        <radialGradient id={`bg-${badgeId}`} cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor={palette.bgInner} />
          <stop offset="100%" stopColor={palette.bgOuter} />
        </radialGradient>
        <linearGradient id={`frame-${badgeId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.frameLight} />
          <stop offset="48%" stopColor={palette.frameMid} />
          <stop offset="100%" stopColor={palette.frameDark} />
        </linearGradient>
        <linearGradient id="metalGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <radialGradient id="goldGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="rubyGem" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fda4af" />
          <stop offset="45%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#6b0724" />
        </radialGradient>
        <linearGradient id={`sheen-${badgeId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="42%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {/* Deep enamel background */}
      <rect width="200" height="200" fill={`url(#bg-${badgeId})`} />

      {/* Subtle sunburst achievement rays */}
      <g opacity="0.18" stroke={palette.rayColor} strokeWidth="6">
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          return (
            <line
              key={i}
              x1="100"
              y1="100"
              x2={100 + Math.cos(angle) * 115}
              y2={100 + Math.sin(angle) * 115}
            />
          );
        })}
      </g>

      {/* Ornate engraved inner square & filigree corners */}
      <rect
        x="14"
        y="14"
        width="172"
        height="172"
        rx="16"
        fill="none"
        stroke={`url(#frame-${badgeId})`}
        strokeWidth="12"
      />
      <rect
        x="24"
        y="24"
        width="152"
        height="152"
        rx="10"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.3"
        strokeWidth="1.5"
      />

      {/* Corner metallic rivets */}
      {[
        [24, 24],
        [176, 24],
        [24, 176],
        [176, 176],
      ].map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy} r="6.5" fill={`url(#frame-${badgeId})`} />
          <circle cx={cx - 1.5} cy={cy - 1.5} r="2" fill="#ffffff" fillOpacity="0.7" />
        </g>
      ))}

      {/* Bespoke badge centerpiece illustration */}
      {renderSteamCrestMotif(badgeId)}

      {/* Subtle glossy diagonal enamel sheen */}
      <rect width="200" height="200" fill={`url(#sheen-${badgeId})`} />
    </svg>
  );
}

interface BadgeArtworkProps {
  badgeId: string;
  name: string;
  tier: BadgeTier;
  unlocked: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-14 h-14 rounded-xl p-[2px]',
  md: 'w-20 h-20 sm:w-22 sm:h-22 rounded-2xl p-[2.5px]',
  lg: 'w-28 h-28 sm:w-32 sm:h-32 rounded-2xl p-[3px]',
};

export const BadgeArtwork: React.FC<BadgeArtworkProps> = ({
  badgeId,
  name,
  tier,
  unlocked,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);
  const generatedSrc = GENERATED_BADGE_ART[badgeId];
  const metal = TIER_METAL_STYLES[tier];

  return (
    <div
      className={`relative shrink-0 select-none transition-transform duration-200 ${SIZE_CLASSES[size]} ${
        unlocked ? 'group-hover:scale-[1.04]' : 'group-hover:scale-[1.02]'
      }`}
      style={{
        background: unlocked
          ? metal.frameGradient
          : 'linear-gradient(135deg, rgba(148,163,184,0.45) 0%, rgba(51,65,85,0.65) 100%)',
        boxShadow: unlocked
          ? `0 10px 26px -10px ${metal.glowColor}, inset 0 1px 1px rgba(255,255,255,0.45)`
          : 'inset 0 1px 1px rgba(255,255,255,0.12)',
      }}
    >
      <div className="relative w-full h-full rounded-[inherit] overflow-hidden bg-slate-950">
        {generatedSrc && !imgError ? (
          <img
            src={generatedSrc}
            alt={`${name} başarım rozeti`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgError(true)}
            className={`w-full h-full object-cover scale-[1.09] transition-all duration-300 ${
              unlocked
                ? 'grayscale-0 brightness-105 contrast-[1.04]'
                : 'grayscale brightness-[0.58] contrast-[1.15] opacity-80 group-hover:grayscale-[45%] group-hover:brightness-[0.82] group-hover:opacity-95'
            }`}
          />
        ) : (
          <div
            className={`w-full h-full transition-all duration-300 ${
              unlocked
                ? 'grayscale-0 brightness-105'
                : 'grayscale brightness-[0.6] contrast-[1.15] opacity-80 group-hover:grayscale-[45%] group-hover:brightness-[0.84] group-hover:opacity-95'
            }`}
          >
            <SteamSvgCrest badgeId={badgeId} name={name} />
          </div>
        )}

        {/* Unlocked diagonal specular sheen on hover */}
        {unlocked && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
        )}

        {/* Locked subtle corner seal (Steam-style locked indicator without hiding artwork) */}
        {!unlocked && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 right-1 w-5 h-5 rounded-md bg-black/75 border border-white/20 flex items-center justify-center text-slate-300"
          >
            <Lock className="w-3 h-3" />
          </div>
        )}
      </div>
    </div>
  );
};
