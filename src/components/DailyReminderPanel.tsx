import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  Check,
  Clock,
  Send,
  X,
} from 'lucide-react';
import {
  PRESET_REMINDER_TIMES,
  buildDailyReminderMessage,
  downloadDailyCalendarReminder,
  formatReminderTime,
  getNotificationPermissionState,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
  type BrowserPermissionState,
  type DailyReminderPrefs,
} from '../services/dailyNotifications';

interface DailyReminderPanelProps {
  prefs: DailyReminderPrefs;
  onUpdatePrefs: (next: DailyReminderPrefs) => void;
  addedTodayCount?: number;
  onOpenTab?: (tab: 'wordle' | 'explore') => void;
  onFeedback?: (message: string) => void;
}

export const DailyReminderPanel: React.FC<DailyReminderPanelProps> = ({
  prefs,
  onUpdatePrefs,
  addedTodayCount = 0,
  onOpenTab,
  onFeedback,
}) => {
  const [permission, setPermission] = useState<BrowserPermissionState>(() =>
    getNotificationPermissionState()
  );
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const announce = (msg: string) => {
    setStatusMsg(msg);
    onFeedback?.(msg);
  };

  const handleToggleEnabled = async () => {
    if (prefs.enabled) {
      onUpdatePrefs({ ...prefs, enabled: false });
      announce('Günlük tarayıcı bildirimleri kapatıldı.');
      return;
    }

    setBusy(true);
    try {
      let currentPerm = getNotificationPermissionState();
      if (currentPerm === 'default') {
        currentPerm = await requestBrowserNotificationPermission();
        setPermission(currentPerm);
      } else {
        setPermission(currentPerm);
      }

      if (currentPerm === 'granted') {
        const next: DailyReminderPrefs = { ...prefs, enabled: true };
        onUpdatePrefs(next);
        announce(
          `Günlük hatırlatıcı açıldı! Her gün ${formatReminderTime(
            next.hour,
            next.minute
          )} sonrası seni çağıracağız.`
        );
      } else if (currentPerm === 'denied') {
        announce(
          'Tarayıcı bildirim izni engelli. Tarayıcı ayarlarından izin verebilir veya aşağıdaki takvim dosyasını (.ics) kullanabilirsin.'
        );
      } else if (currentPerm === 'unsupported') {
        announce(
          'Bu tarayıcı penceresi anlık bildirimleri desteklemiyor. Aşağıdan günlük takvim hatırlatması (.ics) indirebilirsin.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setBusy(true);
    try {
      let currentPerm = getNotificationPermissionState();
      if (currentPerm === 'default') {
        currentPerm = await requestBrowserNotificationPermission();
        setPermission(currentPerm);
      }

      const preview = buildDailyReminderMessage(prefs, addedTodayCount);
      if (currentPerm === 'granted') {
        const res = await sendBrowserNotification({
          title: preview.title,
          body: preview.body,
          tab: preview.tab,
          onOpenTab,
        });
        if (res.delivered) {
          announce('Test bildirimi gönderildi! Bildirim çubuğunu kontrol et.');
          return;
        }
      }
      // Graceful in-app preview fallback when inside a sandboxed frame or denied
      announce(`Örnek bildirim: "${preview.title} — ${preview.body}"`);
    } finally {
      setBusy(false);
    }
  };

  const handleCalendarDownload = () => {
    downloadDailyCalendarReminder(prefs.hour, prefs.minute);
    announce(
      `Günlük ${formatReminderTime(
        prefs.hour,
        prefs.minute
      )} takvim hatırlatıcısı (.ics) indirildi.`
    );
  };

  const permissionBadge =
    permission === 'granted' && prefs.enabled
      ? { text: 'Aktif', color: 'var(--success)' }
      : permission === 'denied'
      ? { text: 'İzin Engelli', color: 'var(--danger, #dc2626)' }
      : permission === 'unsupported'
      ? { text: 'Sadece Takvim/Uygulama İçi', color: 'var(--text-muted)' }
      : { text: 'Kapalı', color: 'var(--text-muted)' };

  return (
    <div className="space-y-5">
      {/* Main Toggle Row */}
      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: prefs.enabled && permission === 'granted' ? 'var(--accent)' : 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: prefs.enabled && permission === 'granted' ? 'var(--accent)' : 'var(--bg-surface)',
              color: prefs.enabled && permission === 'granted' ? 'var(--accent-contrast)' : 'var(--accent)',
            }}
          >
            {prefs.enabled && permission === 'granted' ? (
              <BellRing className="w-5 h-5" />
            ) : (
              <Bell className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-display text-sm font-bold">Tarayıcı Günlük Bildirimleri</p>
              <span
                className="text-[11px] font-semibold"
                style={{ color: permissionBadge.color }}
              >
                · {permissionBadge.text}
              </span>
            </div>
            <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Günün 5 harfli kelimesi geldiğinde, serin risk altındayken ve yeni içerikler eklendiğinde
              sana haber verelim.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleToggleEnabled()}
          className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap disabled:opacity-60"
          style={{
            backgroundColor: prefs.enabled && permission === 'granted' ? 'var(--bg-surface)' : 'var(--accent)',
            color: prefs.enabled && permission === 'granted' ? 'var(--text-primary)' : 'var(--accent-contrast)',
            border: prefs.enabled && permission === 'granted' ? '1px solid var(--border-hairline)' : '1px solid transparent',
          }}
        >
          {prefs.enabled && permission === 'granted' ? (
            <>
              <BellOff className="w-4 h-4" />
              Bildirimleri Kapat
            </>
          ) : (
            <>
              <BellRing className="w-4 h-4" />
              Bildirimlere İzin Ver
            </>
          )}
        </button>
      </div>

      {/* Time Picker */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Günlük Hatırlatma Saati
          </span>
          <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent)' }}>
            {formatReminderTime(prefs.hour, prefs.minute)}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_REMINDER_TIMES.map((slot) => {
            const active = prefs.hour === slot.hour && prefs.minute === slot.minute;
            return (
              <button
                key={slot.label}
                type="button"
                onClick={() =>
                  onUpdatePrefs({ ...prefs, hour: slot.hour, minute: slot.minute })
                }
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {slot.label}
              </button>
            );
          })}
          <input
            type="time"
            aria-label="Özel hatırlatma saati"
            value={formatReminderTime(prefs.hour, prefs.minute)}
            onChange={(e) => {
              const [h, m] = e.target.value.split(':').map((v) => Number(v));
              if (Number.isFinite(h) && Number.isFinite(m)) {
                onUpdatePrefs({ ...prefs, hour: h, minute: m });
              }
            }}
            className="min-h-[38px] px-3 py-1 rounded-lg border text-xs font-mono-num focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      {/* Topic Checkboxes */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
          Hatırlatma Konuları
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                key: 'includeWordle',
                title: 'Günün Kelimesi',
                desc: '5 harfli yeni kelime geldiğinde',
              },
              {
                key: 'includeStreak',
                title: 'Seri Koruma',
                desc: 'Günlük serin bozulmadan önce',
              },
              {
                key: 'includeLibrary',
                title: 'Yeni İçerikler',
                desc: 'Kütüphaneye yeni kartlar eklendiğinde',
              },
            ] as const
          ).map((item) => {
            const checked = prefs[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onUpdatePrefs({ ...prefs, [item.key]: !checked })}
                className="text-left rounded-xl border p-3 cursor-pointer transition-colors"
                style={{
                  backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: checked ? 'var(--accent)' : 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">{item.title}</span>
                  <span
                    className="w-4 h-4 rounded border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: checked ? 'var(--accent)' : 'transparent',
                      borderColor: checked ? 'var(--accent)' : 'var(--border-hairline)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </div>
                <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Actions: Live Test + Recurring Calendar Reminder (.ics) */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSendTest()}
          className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          <Send className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          Test Bildirimi Gönder
        </button>

        <button
          type="button"
          onClick={handleCalendarDownload}
          className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          Takvime Günlük Ekle (.ics)
        </button>
      </div>

      <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Not: Tarayıcı kapalıyken uzaktan sunucu push bildirimi ayrı bir bildirim sunucusu
        gerektirir. Açık sekmede anlık tarayıcı bildirimleri otomatik çalışır; telefon veya
        bilgisayar kapalıyken bile her gün saatinde uyarı almak için{' '}
        <strong>Takvime Günlük Ekle (.ics)</strong> dosyasını tek tıkla takvimine kaydedebilirsin.
      </p>

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          {statusMsg}
        </div>
      )}
    </div>
  );
};

interface DailyReminderModalProps extends DailyReminderPanelProps {
  onClose: () => void;
}

export const DailyReminderModal: React.FC<DailyReminderModalProps> = ({
  onClose,
  ...panelProps
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border p-5 sm:p-6 max-h-[92vh] overflow-y-auto bosluk-scroll space-y-4"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-3 pb-3 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2 className="font-display text-lg font-bold">Günlük Bildirim Ayarları</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Günün kelimesini ve serini kaçırmamak için hatırlatıcını kur.
            </p>
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-xl border inline-flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <DailyReminderPanel {...panelProps} />
      </div>
    </div>
  );
};
