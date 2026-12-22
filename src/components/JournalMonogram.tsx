import React from 'react';

interface JournalMonogramProps {
  className?: string;
  color?: string;
  glowColor?: string;
  ornate?: boolean;
}

/**
 * Ornate calligraphic "G" monogram for the Günlük (Diary / Agenda) emblem.
 * Scales crisply from navigation icon size (22px) to embossed book-cover size (120px).
 */
export const JournalMonogram: React.FC<JournalMonogramProps> = ({
  className = 'w-6 h-6',
  color = 'currentColor',
  glowColor,
  ornate = true,
}) => {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      style={
        glowColor
          ? { filter: `drop-shadow(0 2px 10px ${glowColor})` }
          : undefined
      }
    >
      {ornate && (
        <>
          {/* Outer delicate diamond/oval hairline frame */}
          <path
            d="M60 8C87 8 110 29 110 60C110 91 87 112 60 112C33 112 10 91 10 60C10 29 33 8 60 8Z"
            stroke={color}
            strokeWidth="1.6"
            strokeOpacity="0.45"
          />
          {/* Corner botanical ticks */}
          <path
            d="M60 2V11M60 109V118M2 60H11M109 60H118"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
          <circle cx="60" cy="11" r="2.2" fill={color} fillOpacity="0.65" />
          <circle cx="60" cy="109" r="2.2" fill={color} fillOpacity="0.65" />
        </>
      )}

      {/* Main sculptural calligraphic G stroke */}
      <path
        d="M84.5 34.5C80.2 26.8 71.2 22.5 59.5 22.5C39.2 22.5 25.5 38.2 25.5 60.5C25.5 82.8 39.5 97.5 59.5 97.5C73.8 97.5 84.8 90.2 88.2 77.5C89.2 73.8 89.6 68.5 89.6 63.2H63.5"
        stroke={color}
        strokeWidth="7.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Thin secondary calligraphic double-hairline inside left arc */}
      <path
        d="M52 29C39.5 32.5 33.2 44.5 33.2 60.5C33.2 76.5 40.5 88.5 53.5 91.2"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />

      {/* Graceful serif finial curl at top-right */}
      <path
        d="M81 26C86.5 24 91.5 27.8 90.5 33.8C89.6 38.8 85 41.2 81.8 39.2"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Crossbar serif flourish */}
      <path
        d="M58.5 63.2H95.5"
        stroke={color}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M59.5 63.2C56.5 63.2 54.5 60.8 54.5 58.2"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Lower descending ink flourish */}
      <path
        d="M88.5 65.5C88.5 81.5 81.5 94 70.5 99.5C61.5 104 51.5 104.2 43.5 101"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />

      {/* Tiny fountain-ink accent diamond on left */}
      <path
        d="M19 60L22 57L25 60L22 63Z"
        fill={color}
        fillOpacity="0.72"
      />
    </svg>
  );
};
