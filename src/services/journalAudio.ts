const JOURNAL_SOUND_PREF_KEY = 'bosluk_journal_sound_v1';

let sharedAudioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function getPaperNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }

  const length = Math.floor(ctx.sampleRate * 0.9);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Softly pink-weighted noise feels warmer and more paper-like than harsh white noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    const pink = b0 + b1 + b2 + white * 0.18;
    data[i] = Math.max(-1, Math.min(1, pink * 0.65));
  }

  cachedNoiseBuffer = buffer;
  return buffer;
}

export function loadJournalSoundPref(): boolean {
  try {
    const raw = localStorage.getItem(JOURNAL_SOUND_PREF_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveJournalSoundPref(enabled: boolean): void {
  try {
    localStorage.setItem(JOURNAL_SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Synthesizes a whisper-soft parchment page-flip sound via Web Audio API.
 * Zero external assets required; gracefully no-ops when muted or unavailable.
 */
export function playPageFlipSound(
  direction: 'forward' | 'backward' = 'forward',
  enabled = true
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const buffer = getPaperNoiseBuffer(ctx);

    // Primary gliding sheet whoosh
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.15, now);

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.setValueAtTime(3400, now);
    highShelf.gain.setValueAtTime(-5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);

    if (direction === 'forward') {
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(2150, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(780, now + 0.36);

      gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.39);
    } else {
      filter.frequency.setValueAtTime(500, now);
      filter.frequency.exponentialRampToValueAtTime(1750, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.38);

      gain.gain.linearRampToValueAtTime(0.095, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.41);
    }

    src.connect(filter);
    filter.connect(highShelf);
    highShelf.connect(gain);
    gain.connect(ctx.destination);

    src.start(now, Math.random() * 0.25, 0.45);

    // Subtle soft settle pat as the turned sheet comes to rest
    const settleSrc = ctx.createBufferSource();
    settleSrc.buffer = buffer;

    const settleFilter = ctx.createBiquadFilter();
    settleFilter.type = 'lowpass';
    settleFilter.frequency.setValueAtTime(direction === 'forward' ? 980 : 820, now + 0.28);

    const settleGain = ctx.createGain();
    settleGain.gain.setValueAtTime(0.0001, now + 0.26);
    settleGain.gain.linearRampToValueAtTime(0.032, now + 0.31);
    settleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

    settleSrc.connect(settleFilter);
    settleFilter.connect(settleGain);
    settleGain.connect(ctx.destination);

    settleSrc.start(now + 0.26, 0.4 + Math.random() * 0.15, 0.26);
  } catch {
    // Ignore autoplay or Web Audio errors silently
  }
}

/**
 * Soft deeper linen-and-paper hush when opening the closed hardcover diary.
 */
export function playBookOpenSound(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const buffer = getPaperNoiseBuffer(ctx);

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(0.85, now);
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.34);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.72);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now, 0.05, 0.8);
  } catch {
    // Ignore silently
  }
}
