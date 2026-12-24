import React, { useEffect, useState } from 'react';
import { Bell, Check, Keyboard, Palette, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { clearApiCache } from '../services/apiServices';
import type { DailyReminderPrefs } from '../services/dailyNotifications';
import {
  THEME_OPTIONS,
  type RadioSettingsData,
  type RadioTrackRecord,
  type ThemeName,
} from '../types/bosluk';
import { DailyReminderPanel } from './DailyReminderPanel';
import { RadioAdminSection } from './RadioAdminSection';

interface SettingsViewProps {
  activeTheme: ThemeName;
  defaultTheme: ThemeName;
  hasCustomTheme: boolean;
  isAdmin: boolean;
  onSelectTheme: (theme: ThemeName) => Promise<void>;
  onResetToDefaultTheme: () => Promise<void>;
  onSaveDefaultTheme: (theme: ThemeName) => Promise<void>;
  reminderPrefs: DailyReminderPrefs;
  onUpdateReminderPrefs: (next: DailyReminderPrefs) => void;
  addedTodayCount?: number;
  onOpenTab?: (tab: 'wordle' | 'explore') => void;
  radioSettings: RadioSettingsData;
  radioTracks: RadioTrackRecord[];
  onToggleRadioEnabled: (enabled: boolean) => Promise<void>;
  onSelectActiveRadioTrack: (trackId: string) => Promise<void>;
  onAddRadioTrack: (payload: {
    title: string;
    audioUrl: string;
    storagePath: string;
  }) => Promise<void>;
  onReorderRadioTracks: (orderedTracks: RadioTrackRecord[]) => Promise<void>;
  onDeleteRadioTrack: (trackId: string, storagePath?: string) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeTheme,
  defaultTheme,
  hasCustomTheme,
  isAdmin,
  onSelectTheme,
  onResetToDefaultTheme,
  onSaveDefaultTheme,
  reminderPrefs,
  onUpdateReminderPrefs,
  addedTodayCount = 0,
  onOpenTab,
  radioSettings,
  radioTracks,
  onToggleRadioEnabled,
  onSelectActiveRadioTrack,
  onAddRadioTrack,
  onReorderRadioTracks,
  onDeleteRadioTrack,
}) => {
  const [cacheMessage, setCacheMessage] = useState('');
  const [defaultDraft, setDefaultDraft] = useState<ThemeName>(defaultTheme);
  const [savingDefault, setSavingDefault] = useState(false);

  useEffect(() => {
    setDefaultDraft(defaultTheme);
  }, [defaultTheme]);

  const handleApplyDefault = async () => {
    if (!isAdmin || savingDefault) return;
    setSavingDefault(true);
    try {
      await onSaveDefaultTheme(defaultDraft);
    } finally {
      setSavingDefault(false);
    }
  };

  const handleClearCache = () => {
    clearApiCache();
    setCacheMessage('OpenLibrary ve TheMealDB önbelleği temizlendi; sonraki açılışta taze veriler çekilecek.');
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Ayarlar</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Görünüm temasını özelleştir, önbelleği yönet ve klavye kısayollarını incele.
        </p>
      </div>

      {/* Theme Selector */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-lg font-bold">Tema & Atmosfer Galerisi</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {hasCustomTheme && (
              <button
                type="button"
                onClick={() => void onResetToDefaultTheme()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer underline underline-offset-4 transition-opacity hover:opacity-80"
                style={{ color: 'var(--accent)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Varsayılana Dön ({defaultTheme})
              </button>
            )}
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {THEME_OPTIONS.length} tema · Arka plan, kategori görselleri & sohbet anında değişir
            </span>
          </div>
        </div>

        {/* Admin-Only Global Starting Theme Control */}
        {isAdmin && (
          <div
            className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--accent)' }}>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Ana Sayfa Başlangıç Teması (Admin Yetkisi)</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Üye olmayan ziyaretçiler ve henüz kendi temasını kaydetmemiş kullanıcılar siteyi bu temayla görür. Kendi temasını seçip kaydeden kullanıcıların tercihi korunur.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Varsayılan başlangıç teması"
                value={defaultDraft}
                onChange={(e) => setDefaultDraft(e.target.value as ThemeName)}
                className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {THEME_OPTIONS.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={savingDefault || defaultDraft === defaultTheme}
                onClick={() => void handleApplyDefault()}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Check className="w-3.5 h-3.5" />
                {savingDefault
                  ? 'Kaydediliyor...'
                  : defaultDraft === defaultTheme
                  ? 'Aktif Varsayılan'
                  : 'Varsayılan Yap'}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {THEME_OPTIONS.map((theme) => {
            const selected = activeTheme === theme.name;
            const isDefault = defaultTheme === theme.name;
            return (
              <button
                key={theme.name}
                type="button"
                onClick={() => void onSelectTheme(theme.name)}
                className="group text-left rounded-2xl border overflow-hidden flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-0.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                  boxShadow: selected ? '0 0 0 1.5px var(--accent)' : 'var(--card-shadow)',
                }}
              >
                {/* Live Mini Backdrop + Chat Button Preview */}
                <div
                  className="relative h-24 w-full overflow-hidden"
                  style={{
                    background: theme.backdropImage
                      ? theme.swatches[0]
                      : `radial-gradient(circle at 82% 24%, ${theme.swatches[2]}55 0%, transparent 48%), radial-gradient(circle at 18% 82%, ${theme.swatches[3]}44 0%, transparent 52%), linear-gradient(135deg, ${theme.swatches[0]} 0%, ${theme.swatches[1]} 100%)`,
                  }}
                >
                  {theme.backdropImage && (
                    <img
                      src={theme.backdropImage}
                      alt={`${theme.name} arka plan önizlemesi`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
                  />
                  <span
                    className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold text-white backdrop-blur-sm"
                    style={{ backgroundColor: 'rgba(12, 12, 18, 0.58)' }}
                  >
                    {isDefault ? 'Varsayılan Açılış' : theme.vibeLabel}
                  </span>
                  {selected && (
                    <span
                      className="absolute top-2 right-2 w-6 h-6 rounded-full inline-flex items-center justify-center shadow"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                  {/* Mini floating chat pill preview */}
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg text-[9px] font-bold text-white shadow"
                    style={{ background: theme.chatPreviewGradient }}
                  >
                    Sohbet
                  </span>
                </div>

                {/* Details */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-sm leading-snug">{theme.name}</p>
                    <p
                      className="text-[11px] leading-relaxed mt-1 line-clamp-2"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {theme.subtitle}
                    </p>
                  </div>

                  {/* Color Swatch Strip */}
                  <div className="flex items-center gap-1.5">
                    {theme.swatches.map((hex, i) => (
                      <span
                        key={`${theme.name}-sw-${i}`}
                        className="h-4 flex-1 rounded-md border"
                        style={{
                          backgroundColor: hex,
                          borderColor: 'rgba(128,128,128,0.28)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Notifications & Reminder Settings */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="font-display text-lg font-bold">Günlük Bildirimler & Hatırlatıcı</h2>
        </div>
        <DailyReminderPanel
          prefs={reminderPrefs}
          onUpdatePrefs={onUpdateReminderPrefs}
          addedTodayCount={addedTodayCount}
          onOpenTab={onOpenTab}
        />
      </section>

      {/* Admin-Only Music / Lo-Fi Radio Management */}
      {isAdmin && (
        <RadioAdminSection
          settings={radioSettings}
          tracks={radioTracks}
          onToggleEnabled={onToggleRadioEnabled}
          onSelectActiveTrack={onSelectActiveRadioTrack}
          onAddTrack={onAddRadioTrack}
          onReorderTracks={onReorderRadioTracks}
          onDeleteTrack={onDeleteRadioTrack}
        />
      )}

      {/* Keyboard Shortcuts & API Cache */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div
          className="rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-lg font-bold">Klavye Kısayolları</h2>
          </div>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Kartı Ön / Arka Çevir</span>
              <kbd
                className="font-mono-num text-xs px-2.5 py-1 rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                Boşluk (Space)
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Önceki Kart</span>
              <kbd
                className="font-mono-num text-xs px-2.5 py-1 rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                ← Sol Ok
              </kbd>
            </li>
            <li className="flex items-center justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Sonraki Kart</span>
              <kbd
                className="font-mono-num text-xs px-2.5 py-1 rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                → Sağ Ok
              </kbd>
            </li>
          </ul>
        </div>

        <div
          className="rounded-2xl border p-6 flex flex-col justify-between gap-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <h2 className="font-display text-lg font-bold mb-2">Canlı API Önbelleği</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Kitap (OpenLibrary) ve Yemek (TheMealDB) desteleri hızlı geçiş için oturum boyunca
              önbellekte tutulur. Yeni sonuçlar çekmek istersen önbelleği sıfırlayabilirsin.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={handleClearCache}
              className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Trash2 className="w-4 h-4" />
              API Önbelleğini Temizle
            </button>
            {cacheMessage && (
              <p className="text-xs mt-2.5" style={{ color: 'var(--success)' }}>
                {cacheMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
