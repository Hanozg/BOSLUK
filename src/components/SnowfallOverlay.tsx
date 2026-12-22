import React, { useMemo } from 'react';

interface Flake {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  driftPx: number;
}

/**
 * Whisper-soft GPU-composited snowfall overlay shown strictly during the Yılbaşı theme.
 * Non-interactive (pointer-events-none) and honors prefers-reduced-motion.
 */
export const SnowfallOverlay: React.FC = () => {
  const flakes = useMemo<Flake[]>(() => {
    const out: Flake[] = [];
    const count = 34;
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random spread so flakes never flicker on re-render
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425 + 4.2) * 19384.2341;
      const r3 = s3 - Math.floor(s3);

      out.push({
        id: i,
        leftPct: Math.round(r1 * 1000) / 10,
        sizePx: Math.round((2 + r2 * 3.8) * 10) / 10,
        durationSec: Math.round((10 + r3 * 12) * 10) / 10,
        delaySec: Math.round(-r2 * 18 * 10) / 10,
        opacity: Math.round((0.25 + r1 * 0.45) * 100) / 100,
        driftPx: Math.round((r3 - 0.5) * 64),
      });
    }
    return out;
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[5] overflow-hidden"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowfall-flake absolute top-0 rounded-full bg-white"
          style={
            {
              left: `${f.leftPct}%`,
              width: `${f.sizePx}px`,
              height: `${f.sizePx}px`,
              animationDuration: `${f.durationSec}s`,
              animationDelay: `${f.delaySec}s`,
              boxShadow: f.sizePx > 4 ? '0 0 6px rgba(255,255,255,0.65)' : 'none',
              '--flake-opacity': f.opacity,
              '--flake-drift': `${f.driftPx}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
