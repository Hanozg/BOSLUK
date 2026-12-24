import { getTodayIso } from '../utils/date';

const REMINDER_PREFS_KEY = 'bosluk_daily_reminders_v1';
const WORDLE_STORAGE_KEY = 'bosluk_wordle_state_v1';

export type BrowserPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface DailyReminderPrefs {
  enabled: boolean;
  hour: number;
  minute: number;
  includeWordle: boolean;
  includeStreak: boolean;
  includeLibrary: boolean;
  lastNotifiedDate: string;
  lastInAppDismissedDate: string;
}

export const DEFAULT_REMINDER_PREFS: DailyReminderPrefs = {
  enabled: false,
  hour: 10,
  minute: 0,
  includeWordle: true,
  includeStreak: true,
  includeLibrary: true,
  lastNotifiedDate: '',
  lastInAppDismissedDate: '',
};

export const PRESET_REMINDER_TIMES: Array<{ label: string; hour: number; minute: number }> = [
  { label: '09:00', hour: 9, minute: 0 },
  { label: '12:00', hour: 12, minute: 0 },
  { label: '18:00', hour: 18, minute: 0 },
  { label: '20:00', hour: 20, minute: 0 },
  { label: '21:30', hour: 21, minute: 30 },
];

export function formatReminderTime(hour: number, minute: number): string {
  return `${String(Math.max(0, Math.min(23, hour))).padStart(2, '0')}:${String(
    Math.max(0, Math.min(59, minute))
  ).padStart(2, '0')}`;
}

export function loadReminderPrefs(): DailyReminderPrefs {
  try {
    const raw = localStorage.getItem(REMINDER_PREFS_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_PREFS };
    const parsed = JSON.parse(raw) as Partial<DailyReminderPrefs>;
    return {
      ...DEFAULT_REMINDER_PREFS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_REMINDER_PREFS };
  }
}

export function saveReminderPrefs(prefs: DailyReminderPrefs): void {
  try {
    localStorage.setItem(REMINDER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors safely
  }
}

export function getNotificationPermissionState(): BrowserPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || 'default';
  }
}

let swRegistrationCache: ServiceWorkerRegistration | null = null;

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (swRegistrationCache) return swRegistrationCache;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    swRegistrationCache = reg;
    return reg;
  } catch {
    return null;
  }
}

export interface WordleTodayStatus {
  playedToday: boolean;
  wonToday: boolean;
  currentStreak: number;
}

export function getWordleTodayStatus(): WordleTodayStatus {
  const today = getTodayIso();
  try {
    const raw = localStorage.getItem(WORDLE_STORAGE_KEY);
    if (!raw) {
      return { playedToday: false, wonToday: false, currentStreak: 0 };
    }
    const parsed = JSON.parse(raw) as {
      lastDailyDate?: string;
      dailyStatus?: 'playing' | 'won' | 'lost';
      currentStreak?: number;
      lastWinDate?: string;
    };
    const isSameDay = parsed.lastDailyDate === today;
    const wonToday = isSameDay && parsed.dailyStatus === 'won';
    const playedToday =
      isSameDay && (parsed.dailyStatus === 'won' || parsed.dailyStatus === 'lost');
    return {
      playedToday,
      wonToday,
      currentStreak: typeof parsed.currentStreak === 'number' ? parsed.currentStreak : 0,
    };
  } catch {
    return { playedToday: false, wonToday: false, currentStreak: 0 };
  }
}

export function buildDailyReminderMessage(
  prefs: DailyReminderPrefs,
  addedTodayCount = 0
): { title: string; body: string; tab: 'wordle' | 'explore' } {
  const wordle = getWordleTodayStatus();

  if (prefs.includeWordle && !wordle.playedToday) {
    if (prefs.includeStreak && wordle.currentStreak > 0) {
      return {
        title: `BOŞLUK · ${wordle.currentStreak} günlük serini koru!`,
        body: 'Günün 5 harfli Türkçe kelimesi geldi. 6 denemede bul, serin bozulmasın.',
        tab: 'wordle',
      };
    }
    return {
      title: 'BOŞLUK · Günün kelimesi hazır!',
      body: 'Bugünkü 5 harfli kelimen geldi. Hemen gir, tahminini yap ve sıralamaya katıl.',
      tab: 'wordle',
    };
  }

  if (prefs.includeLibrary && addedTodayCount > 0) {
    return {
      title: `BOŞLUK · Kütüphaneye ${addedTodayCount} yeni içerik eklendi`,
      body: 'Film, dizi, kitap ve yeni kart destelerinde keşfedilmeyi bekleyen taze öneriler var.',
      tab: 'explore',
    };
  }

  return {
    title: 'BOŞLUK · Kısa bir mola vakti',
    body: 'Bugün kendin için keyifli bir kart çevirmeye veya günlük kelimeyi çözmeye ne dersin?',
    tab: prefs.includeWordle ? 'wordle' : 'explore',
  };
}

export async function sendBrowserNotification(payload: {
  title: string;
  body: string;
  tab?: 'wordle' | 'explore';
  onOpenTab?: (tab: 'wordle' | 'explore') => void;
}): Promise<{ delivered: boolean; mode: 'sw' | 'notification' | 'none' }> {
  const perm = getNotificationPermissionState();
  if (perm !== 'granted') {
    return { delivered: false, mode: 'none' };
  }

  const targetTab = payload.tab || 'wordle';
  const targetUrl = `/?tab=${targetTab}`;
  const options: NotificationOptions = {
    body: payload.body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: `bosluk-daily-${getTodayIso()}-${targetTab}`,
    data: { url: targetUrl, tab: targetTab },
  };

  try {
    const reg = swRegistrationCache || (await registerNotificationServiceWorker());
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(payload.title, options);
      return { delivered: true, mode: 'sw' };
    }
  } catch {
    // Fall back to direct Notification constructor below
  }

  try {
    const n = new Notification(payload.title, options);
    n.onclick = () => {
      window.focus();
      payload.onOpenTab?.(targetTab);
      n.close();
    };
    return { delivered: true, mode: 'notification' };
  } catch {
    return { delivered: false, mode: 'none' };
  }
}

export function shouldFireScheduledNotification(prefs: DailyReminderPrefs): boolean {
  if (!prefs.enabled) return false;
  if (getNotificationPermissionState() !== 'granted') return false;
  const today = getTodayIso();
  if (prefs.lastNotifiedDate === today) return false;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = prefs.hour * 60 + prefs.minute;
  return currentMinutes >= targetMinutes;
}

/**
 * Generates a recurring daily calendar reminder (.ics) pointing straight to the app.
 * Works reliably on iOS, Android, macOS, and Windows even when the browser is closed.
 */
export function downloadDailyCalendarReminder(hour: number, minute: number): void {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0
  );
  if (start.getTime() < now.getTime()) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + 15 * 60 * 1000);

  const pad = (v: number) => String(v).padStart(2, '0');
  const formatLocalIcs = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(
      d.getHours()
    )}${pad(d.getMinutes())}00`;

  const appUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?tab=wordle` : 'https://bosluk.app';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BOSLUK//Gunluk Hatirlatici//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:bosluk-daily-wordle-${Date.now()}@bosluk`,
    `DTSTAMP:${formatLocalIcs(now)}`,
    `DTSTART:${formatLocalIcs(start)}`,
    `DTEND:${formatLocalIcs(end)}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:BOŞLUK — Günün kelimesi geldi!',
    `DESCRIPTION:Günün 5 harfli Türkçe kelimesini çözüp serini korumak için tıkla: ${appUrl}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    'DESCRIPTION:BOŞLUK günün kelimesi seni bekliyor!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'bosluk-gunluk-hatirlatici.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
