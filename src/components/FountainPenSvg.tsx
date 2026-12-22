import React from 'react';
import type { JournalThemeStyle } from '../data/journalThemes';

interface FountainPenSvgProps {
  style: JournalThemeStyle;
  isWriting: boolean;
  className?: string;
}

/**
 * Fairytale vintage calligraphic fountain pen with ornate engraved nib,
 * subtle lacquer sheen, feathered finial hint, and soft wet-ink halo.
 * Nib tip rests precisely at local coordinate (x=4, y=132).
 */
export const FountainPenSvg: React.FC<FountainPenSvgProps> = ({
  style,
  isWriting,
  className = '',
}) => {
  return (
    <div
      className={`pointer-events-none select-none relative ${
        isWriting ? 'journal-pen-writing' : 'journal-pen-idle'
      } ${className}`}
      style={{
        width: '136px',
        height: '136px',
        transformOrigin: '4px 132px',
      }}
      aria-hidden="true"
    >
      {/* Whisper-soft ink ripple radiating gently from the nib tip while writing */}
      {isWriting && (
        <span
          className="journal-ink-drop absolute rounded-full"
          style={{
            left: '0px',
            top: '128px',
            width: '8px',
            height: '8px',
            backgroundColor: style.penInk,
            boxShadow: `0 0 8px ${style.penInk}`,
          }}
        />
      )}

      {/* Soft grounded shadow right beneath the nib on paper */}
      <span
        className="absolute rounded-full pointer-events-none"
        style={{
          left: '4px',
          top: '131px',
          width: '26px',
          height: '5px',
          background: 'radial-gradient(ellipse at left, rgba(0,0,0,0.22), transparent 72%)',
          transform: 'rotate(-8deg)',
          transformOrigin: 'left center',
        }}
      />

      <svg
        width="136"
        height="136"
        viewBox="0 0 136 136"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="fp-body-luxury" x1="28" y1="108" x2="120" y2="16" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={style.penBarrelShade} />
            <stop offset="35%" stopColor={style.penBarrel} />
            <stop offset="62%" stopColor={style.penBarrel} />
            <stop offset="100%" stopColor={style.penBarrelShade} />
          </linearGradient>
          <linearGradient id="fp-nib-gold" x1="4" y1="132" x2="32" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={style.penNib} />
            <stop offset="50%" stopColor={style.penTrim} />
            <stop offset="100%" stopColor={style.penNib} />
          </linearGradient>
        </defs>

        {/* Anchored exactly at nib tip (4, 132), sweeping gracefully up-right */}
        <g transform="translate(4, 132) rotate(-46)">
          {/* Engraved scalloped gold nib */}
          <path
            d="M0 0 C8 -4, 17 -8.5, 25 -8 L31 -5.2 L31 5.2 L25 8 C17 8.5, 8 4, 0 0 Z"
            fill="url(#fp-nib-gold)"
            stroke={style.penBarrelShade}
            strokeWidth="0.7"
          />
          {/* Decorative filigree curves on nib shoulders */}
          <path
            d="M11 -3.8 C15 -5, 19 -5, 22 -3.4 M11 3.8 C15 5, 19 5, 22 3.4"
            stroke={style.penBarrelShade}
            strokeWidth="0.65"
            strokeOpacity="0.65"
            fill="none"
          />
          {/* Slit & heart-shaped breather hole */}
          <line x1="1" y1="0" x2="16.8" y2="0" stroke={style.penBarrelShade} strokeWidth="0.95" />
          <circle cx="17.8" cy="0" r="1.55" fill={style.penBarrelShade} />
          {/* Fresh ink bead glistening at nib tip */}
          <circle cx="1.2" cy="0" r="1.35" fill={style.penInk} />

          {/* Tapered ebonite grip section */}
          <path
            d="M30 -5.6 L48 -6.9 L48 6.9 L30 5.6 Z"
            fill={style.penBarrelShade}
          />
          {/* Double engraved collar rings */}
          <rect x="46.2" y="-7.3" width="3.8" height="14.6" rx="1.2" fill={style.penTrim} />
          <rect x="51" y="-6.6" width="1.8" height="13.2" fill={style.penNib} opacity="0.7" />

          {/* Sculpted cigar-profile barrel */}
          <path
            d="M53 -6.8 C85 -7.5, 118 -6, 138 -3.6 C144 -2.8, 148 -1.5, 148 0 C148 1.5, 144 2.8, 138 3.6 C118 6, 85 7.5, 53 6.8 Z"
            fill="url(#fp-body-luxury)"
          />
          {/* Subtle pearl/lacquer specular ribbon */}
          <path
            d="M56 -3.2 C88 -3.8, 116 -2.8, 136 -1.4"
            stroke="#ffffff"
            strokeOpacity="0.32"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          {/* Ornamental center band */}
          <rect x="86" y="-6.8" width="2.8" height="13.6" fill={style.penTrim} />
          <rect x="90" y="-6.5" width="1.2" height="13" fill={style.penNib} opacity="0.65" />

          {/* Delicate antique swan-neck clip */}
          <path
            d="M100 -6.4 L132 -5.8 C135.5 -5.8, 136 -3.8, 132.5 -3.8 L101 -4.2"
            fill={style.penTrim}
          />
          {/* Tiny diamond finial bead at tail */}
          <circle cx="147.5" cy="0" r="3" fill={style.penTrim} />
          <circle cx="147.5" cy="0" r="1.4" fill={style.penNib} />
        </g>
      </svg>
    </div>
  );
};
