import { RADIO_LIMITS } from '../types/bosluk';

export interface AudioUrlParseResult {
  ok: boolean;
  normalizedUrl: string | null;
  isLocal: boolean;
  error: string | null;
}

export interface AudioFileValidationResult {
  ok: boolean;
  error: string | null;
  suggestedTitle: string;
}

const ALLOWED_EXTENSIONS = ['.mp3', '.ogg', '.m4a', '.wav', '.aac', '.flac'];
const ALLOWED_MIME_PREFIXES = ['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/flac'];
const LOCAL_AUDIO_PATH_REGEX = /^\/audio\/[a-zA-Z0-9._/-]+\.(mp3|ogg|m4a|wav|aac|flac)$/i;

export function isLocalAudioPath(rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('/audio/')) return false;
  if (trimmed.includes('..') || trimmed.includes('//')) return false;
  return LOCAL_AUDIO_PATH_REGEX.test(trimmed);
}

/**
 * Validates either a direct HTTPS audio URL or a safe local relative path (/audio/parca.mp3).
 */
export function parseAudioUrl(rawInput: string): AudioUrlParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      normalizedUrl: null,
      isLocal: false,
      error: 'Lütfen bir HTTPS ses bağlantısı veya yerel /audio/... yolu gir.',
    };
  }

  if (trimmed.length > RADIO_LIMITS.URL_MAX || /\s/.test(trimmed)) {
    return {
      ok: false,
      normalizedUrl: null,
      isLocal: false,
      error: `Ses yolu boşluk içermemeli ve ${RADIO_LIMITS.URL_MAX} karakteri geçmemeli.`,
    };
  }

  // Local relative path served from public/audio/ (e.g., /audio/kucuk_lofibos.mp3)
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('\\')) {
      return {
        ok: false,
        normalizedUrl: null,
        isLocal: true,
        error: 'Geçersiz yerel yol. Örnek: /audio/kucuk_lofibos.mp3',
      };
    }
    if (!isLocalAudioPath(trimmed)) {
      return {
        ok: false,
        normalizedUrl: null,
        isLocal: true,
        error: 'Yerel yol /audio/ ile başlamalı ve .mp3, .ogg, .m4a, .wav, .aac veya .flac ile bitmelidir.',
      };
    }
    return {
      ok: true,
      normalizedUrl: trimmed,
      isLocal: true,
      error: null,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      normalizedUrl: null,
      isLocal: false,
      error: 'Geçerli bir URL veya yerel yol değil. Örnek: https://.../parca.mp3 veya /audio/parca.mp3',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      normalizedUrl: null,
      isLocal: false,
      error: 'Tarayıcı güvenliği için yalnızca HTTPS bağlantıları veya yerel /audio/... yolları kabul edilir.',
    };
  }

  return {
    ok: true,
    normalizedUrl: parsed.toString(),
    isLocal: false,
    error: null,
  };
}

/**
 * Validates a locally selected audio file before uploading to Firebase Storage.
 */
export function validateAudioFile(file: File): AudioFileValidationResult {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime =
    file.type.startsWith('audio/') ||
    ALLOWED_MIME_PREFIXES.some((mime) => file.type.toLowerCase().includes(mime));

  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const suggestedTitle = baseName.slice(0, RADIO_LIMITS.TITLE_MAX);

  if (!hasAllowedExt && !hasAllowedMime) {
    return {
      ok: false,
      error: 'Yalnızca .mp3, .ogg veya .m4a formatındaki ses dosyaları yüklenebilir.',
      suggestedTitle,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: 'Seçilen dosya boş görünüyor.',
      suggestedTitle,
    };
  }

  if (file.size > RADIO_LIMITS.MAX_FILE_BYTES) {
    const mb = (RADIO_LIMITS.MAX_FILE_BYTES / (1024 * 1024)).toFixed(0);
    return {
      ok: false,
      error: `Dosya boyutu çok büyük (${(file.size / (1024 * 1024)).toFixed(1)} MB). En fazla ${mb} MB yükleyebilirsin.`,
      suggestedTitle,
    };
  }

  return {
    ok: true,
    error: null,
    suggestedTitle,
  };
}

export function sanitizeStorageFileName(fileName: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  const rawExt = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '.mp3';
  const ext = /^\.(mp3|ogg|m4a|wav|aac|flac)$/.test(rawExt) ? rawExt : '.mp3';
  const base = (dotIdx >= 0 ? fileName.slice(0, dotIdx) : fileName)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'lofi-track'}${ext}`;
}
