import React from 'react';
import { GROVE_SPECIES_MAP, isWinterSeason } from '../data/groveCatalog';
import type { GroveSpeciesId, GroveStage, GroveStatus } from '../types/bosluk';

interface GroveTreeArtworkProps {
  speciesId: GroveSpeciesId;
  stage: GroveStage;
  status?: GroveStatus;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-14 h-14',
  sm: 'w-24 h-24',
  md: 'w-40 h-40',
  lg: 'w-64 h-64 sm:w-72 sm:h-72',
};

function renderCanopyBySpecies(
  speciesId: GroveSpeciesId,
  stage: GroveStage,
  palette: {
    foliageLight: string;
    foliageMid: string;
    foliageDark: string;
    accentHex: string;
    blossomHex?: string;
  }
) {
  const scale = stage === 3 ? 0.68 : stage === 4 ? 0.88 : 1;
  const cx = 100;
  const cy = stage === 3 ? 114 : stage === 4 ? 96 : 84;

  // Distinct botanical silhouettes per species
  if (speciesId === 'zeytin') {
    // Silver-sage wide Mediterranean olive clusters
    return (
      <g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
        <ellipse cx="68" cy="96" rx="34" ry="20" fill={palette.foliageDark} />
        <ellipse cx="132" cy="96" rx="34" ry="20" fill={palette.foliageDark} />
        <ellipse cx="100" cy="82" rx="46" ry="26" fill={palette.foliageMid} />
        <ellipse cx="76" cy="86" rx="26" ry="16" fill={palette.foliageLight} opacity="0.82" />
        <ellipse cx="122" cy="80" rx="24" ry="14" fill={palette.foliageLight} opacity="0.72" />
        <ellipse cx="100" cy="68" rx="30" ry="15" fill={palette.foliageLight} opacity="0.62" />
        {/* Tiny golden olives on stage 4–5 */}
        {stage >= 4 && (
          <g fill={palette.accentHex} opacity="0.92">
            <circle cx="72" cy="98" r="3" />
            <circle cx="114" cy="92" r="2.8" />
            <circle cx="132" cy="88" r="2.6" />
            <circle cx="88" cy="76" r="2.5" />
          </g>
        )}
      </g>
    );
  }

  if (speciesId === 'mese') {
    // Broad majestic rounded oak crown
    return (
      <g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
        <circle cx="64" cy="100" r="28" fill={palette.foliageDark} />
        <circle cx="136" cy="100" r="28" fill={palette.foliageDark} />
        <circle cx="100" cy="86" r="42" fill={palette.foliageMid} />
        <circle cx="74" cy="78" r="26" fill={palette.foliageMid} />
        <circle cx="128" cy="78" r="26" fill={palette.foliageMid} />
        <circle cx="100" cy="60" r="28" fill={palette.foliageLight} opacity="0.88" />
        <circle cx="78" cy="86" r="18" fill={palette.foliageLight} opacity="0.45" />
        <circle cx="124" cy="84" r="16" fill={palette.foliageLight} opacity="0.42" />
        {/* Subtle acorns on stage 4–5 */}
        {stage >= 4 && (
          <g fill={palette.accentHex} opacity="0.9">
            <ellipse cx="82" cy="106" rx="2.8" ry="3.6" />
            <ellipse cx="122" cy="102" rx="2.8" ry="3.6" />
            <ellipse cx="102" cy="96" rx="2.6" ry="3.4" />
          </g>
        )}
      </g>
    );
  }

  if (speciesId === 'cinar') {
    // Tall architectural tiered plane tree silhouette
    return (
      <g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
        <path
          d="M 46 108 L 76 74 L 100 40 L 124 74 L 154 108 Q 100 122 46 108 Z"
          fill={palette.foliageDark}
        />
        <ellipse cx="64" cy="94" rx="28" ry="18" fill={palette.foliageMid} />
        <ellipse cx="136" cy="94" rx="28" ry="18" fill={palette.foliageMid} />
        <ellipse cx="100" cy="70" rx="38" ry="24" fill={palette.foliageMid} />
        <polygon points="100,42 126,74 74,74" fill={palette.foliageLight} opacity="0.86" />
        <ellipse cx="82" cy="86" rx="20" ry="13" fill={palette.foliageLight} opacity="0.58" />
        <ellipse cx="120" cy="84" rx="18" ry="12" fill={palette.foliageLight} opacity="0.54" />
        {stage >= 4 && (
          <g fill={palette.accentHex} opacity="0.88">
            <circle cx="96" cy="56" r="2.6" />
            <circle cx="118" cy="80" r="2.4" />
            <circle cx="72" cy="92" r="2.4" />
          </g>
        )}
      </g>
    );
  }

  if (speciesId === 'badem') {
    // Airy blossoming almond canopy with soft rose petals
    return (
      <g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
        <circle cx="68" cy="96" r="25" fill={palette.foliageDark} />
        <circle cx="132" cy="96" r="25" fill={palette.foliageDark} />
        <circle cx="100" cy="80" r="36" fill={palette.foliageMid} />
        <circle cx="74" cy="78" r="20" fill={palette.foliageLight} opacity="0.78" />
        <circle cx="124" cy="78" r="22" fill={palette.foliageLight} opacity="0.78" />
        <circle cx="100" cy="62" r="24" fill={palette.foliageLight} opacity="0.86" />
        {/* Delicate blossoms */}
        <g fill={palette.blossomHex || '#f4c7cc'}>
          <circle cx="72" cy="74" r={stage >= 5 ? 5.2 : 4} opacity="0.92" />
          <circle cx="92" cy="56" r={stage >= 5 ? 4.8 : 3.8} opacity="0.9" />
          <circle cx="118" cy="66" r={stage >= 5 ? 5.4 : 4.2} opacity="0.94" />
          <circle cx="132" cy="88" r={stage >= 5 ? 4.4 : 3.5} opacity="0.88" />
          <circle cx="84" cy="96" r={stage >= 5 ? 4.5 : 3.5} opacity="0.86" />
          <circle cx="108" cy="86" r={stage >= 5 ? 4.8 : 3.6} opacity="0.9" />
        </g>
        {stage >= 4 && (
          <g fill="#fde68a" opacity="0.95">
            <circle cx="72" cy="74" r="1.4" />
            <circle cx="118" cy="66" r="1.4" />
            <circle cx="108" cy="86" r="1.3" />
          </g>
        )}
      </g>
    );
  }

  // Ihlamur: Lush heart-shaped golden-scented linden tree
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
      <path
        d="M 100 38 C 138 42, 158 72, 148 102 C 138 122, 114 122, 100 118 C 86 122, 62 122, 52 102 C 42 72, 62 42, 100 38 Z"
        fill={palette.foliageDark}
      />
      <path
        d="M 100 44 C 132 48, 148 74, 140 98 C 132 114, 112 114, 100 112 C 88 114, 68 114, 60 98 C 52 74, 68 48, 100 44 Z"
        fill={palette.foliageMid}
      />
      <ellipse cx="86" cy="74" rx="22" ry="18" fill={palette.foliageLight} opacity="0.72" />
      <ellipse cx="116" cy="76" rx="20" ry="16" fill={palette.foliageLight} opacity="0.62" />
      <ellipse cx="100" cy="60" rx="22" ry="14" fill={palette.foliageLight} opacity="0.75" />
      {/* Golden linden flower clusters */}
      <g fill={palette.blossomHex || '#f6e29c'} opacity="0.92">
        <circle cx="76" cy="86" r="3.4" />
        <circle cx="104" cy="68" r="3.6" />
        <circle cx="128" cy="82" r="3.2" />
        <circle cx="90" cy="100" r="3" />
        <circle cx="116" cy="98" r="3.1" />
      </g>
    </g>
  );
}

export const GroveTreeArtwork: React.FC<GroveTreeArtworkProps> = ({
  speciesId,
  stage,
  status = 'active',
  size = 'lg',
  className = '',
}) => {
  const meta = GROVE_SPECIES_MAP[speciesId];
  const resting = status === 'resting';
  const winter = isWinterSeason();
  const uid = `${speciesId}-${stage}-${size}`;

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={`${meta.name} ağacı - Aşama ${stage}`}
      className={`${SIZE_CLASSES[size]} ${resting ? 'opacity-70 saturate-[0.55]' : ''} transition-all duration-700 select-none ${className}`}
    >
      <defs>
        <radialGradient id={`halo-${uid}`} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor={meta.accentHex} stopOpacity={stage === 5 ? 0.42 : 0.22} />
          <stop offset="60%" stopColor={meta.foliageLight} stopOpacity={stage === 5 ? 0.14 : 0.06} />
          <stop offset="100%" stopColor={meta.accentHex} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`ground-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3c3426" />
          <stop offset="100%" stopColor="#1b1812" />
        </linearGradient>
        <radialGradient id={`seed-${uid}`} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor={meta.accentHex} />
          <stop offset="100%" stopColor="#6d4c2d" />
        </radialGradient>
      </defs>

      {/* Soft ambient aura halo */}
      <circle
        cx="100"
        cy={stage === 1 ? 148 : 96}
        r={stage === 5 ? 86 : stage === 4 ? 76 : stage === 3 ? 62 : 44}
        fill={`url(#halo-${uid})`}
        className={resting ? '' : 'grove-halo'}
      />

      {/* Stage 5 Ulu Ağaç: Majestic golden halo ring */}
      {stage === 5 && (
        <circle
          cx="100"
          cy="94"
          r="76"
          fill="none"
          stroke={meta.accentHex}
          strokeWidth="1.5"
          strokeDasharray="6 6"
          opacity={resting ? 0.25 : 0.65}
          className={resting ? '' : 'grove-halo'}
        />
      )}

      {/* Rich mossy soil mound */}
      <ellipse cx="100" cy="170" rx="68" ry="16" fill={`url(#ground-${uid})`} />
      <ellipse cx="100" cy="166" rx="58" ry="10" fill={meta.foliageDark} opacity="0.58" />
      <ellipse cx="100" cy="165" rx="40" ry="6" fill={meta.foliageMid} opacity="0.34" />

      {/* STAGE 1: TOHUM — Warm glowing golden seed nestled in soil */}
      {stage === 1 && (
        <g>
          <ellipse
            cx="100"
            cy="157"
            rx="22"
            ry="14"
            fill={meta.accentHex}
            opacity="0.28"
            className={resting ? '' : 'grove-seed-glow'}
          />
          <path
            d="M 100 143 C 109 148, 111 161, 100 166 C 89 161, 91 148, 100 143 Z"
            fill={`url(#seed-${uid})`}
            stroke="#fef3c7"
            strokeWidth="1"
            strokeOpacity="0.65"
          />
          <path
            d="M 100 148 C 102 152, 102 158, 100 162"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="1.2"
            opacity="0.55"
          />
        </g>
      )}

      {/* STAGE 2: FİLİZ — Tender sprout with 2–3 gently swaying leaves */}
      {stage === 2 && (
        <g className={resting ? '' : 'grove-sway'}>
          <path
            d="M 100 164 Q 98 144 100 124"
            fill="none"
            stroke={meta.foliageMid}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M 99 142 C 82 140, 74 128, 82 118 C 92 122, 97 132, 99 142 Z"
            fill={meta.foliageLight}
          />
          <path
            d="M 101 136 C 118 134, 126 122, 118 112 C 108 116, 103 126, 101 136 Z"
            fill={meta.foliageMid}
          />
          <path
            d="M 100 124 C 94 114, 96 102, 104 98 C 110 106, 106 118, 100 124 Z"
            fill={meta.blossomHex || meta.foliageLight}
          />
        </g>
      )}

      {/* STAGES 3–5: FİDAN / GENÇ AĞAÇ / ULU AĞAÇ */}
      {stage >= 3 && (
        <g className={resting ? '' : 'grove-sway'}>
          {/* Strong tapered trunk + root buttresses */}
          <path
            d={
              stage === 3
                ? 'M 93 166 Q 96 138 97 118 L 103 118 Q 104 138 107 166 Z'
                : stage === 4
                ? 'M 86 168 Q 92 136 94 106 L 106 106 Q 108 136 114 168 Z'
                : 'M 80 169 Q 88 132 92 98 L 108 98 Q 112 132 120 169 Z'
            }
            fill={meta.trunkHex}
          />
          {/* Subtle trunk highlight bark line */}
          <path
            d={
              stage === 3
                ? 'M 99 162 Q 100 140 100 122'
                : 'M 96 162 Q 98 136 98 108'
            }
            fill="none"
            stroke="#d6c5a3"
            strokeWidth={stage >= 5 ? 2.2 : 1.4}
            opacity="0.24"
            strokeLinecap="round"
          />
          {/* Reaching branches for mature trees */}
          {stage >= 4 && (
            <g stroke={meta.trunkHex} strokeLinecap="round" fill="none">
              <path d="M 96 122 Q 82 112 72 104" strokeWidth={stage === 5 ? 6 : 4.5} />
              <path d="M 104 120 Q 118 110 128 102" strokeWidth={stage === 5 ? 6 : 4.5} />
            </g>
          )}
          {renderCanopyBySpecies(speciesId, stage, meta)}
        </g>
      )}

      {/* Stage 3+ Ambient Particles: Fireflies / gentle wind motes */}
      {stage >= 3 && !resting && (
        <g>
          <circle
            cx="54"
            cy="112"
            r="2.4"
            fill="#fde68a"
            className="grove-firefly"
            style={{ animationDelay: '0s' }}
          />
          <circle
            cx="148"
            cy="104"
            r="2.1"
            fill="#fde68a"
            className="grove-firefly"
            style={{ animationDelay: '1.4s' }}
          />
          <circle
            cx="134"
            cy="138"
            r="1.8"
            fill={meta.accentHex}
            className="grove-firefly"
            style={{ animationDelay: '2.6s' }}
          />
          {stage >= 4 && (
            <>
              <circle
                cx={winter ? '66' : '62'}
                cy={winter ? '62' : '82'}
                r={winter ? 2.2 : 2.6}
                fill={winter ? '#f8fafc' : '#fef08a'}
                className="grove-firefly"
                style={{ animationDelay: '0.8s' }}
              />
              <circle
                cx={winter ? '138' : '152'}
                cy={winter ? '56' : '74'}
                r={winter ? 2.1 : 2.4}
                fill={winter ? '#e2e8f0' : '#fef08a'}
                className="grove-firefly"
                style={{ animationDelay: '2.1s' }}
              />
            </>
          )}
          {stage === 5 && (
            <>
              <circle
                cx="42"
                cy="80"
                r="2.2"
                fill="#fef08a"
                className="grove-firefly"
                style={{ animationDelay: '3.2s' }}
              />
              <circle
                cx="160"
                cy="126"
                r="2.2"
                fill={meta.accentHex}
                className="grove-firefly"
                style={{ animationDelay: '1.9s' }}
              />
            </>
          )}
        </g>
      )}
    </svg>
  );
};
