import React, { useState } from 'react';
import { Bell, Check, Keyboard, Palette, Trash2 } from 'lucide-react';
import { clearApiCache } from '../services/apiServices';
import type { DailyReminderPrefs } from '../services/dailyNotifications';
import { THEME_OPTIONS, type ThemeName } from '../types/bosluk';
import { DailyReminderPanel } from './DailyReminderPanel';

interface SettingsViewProps {
  activeTheme: ThemeName;
  onSelectTheme: (theme: ThemeName) => Promise<void>;
  reminderPrefs: DailyReminderPrefs;
  onUpdateReminderPrefs: (next: DailyReminderPrefs) => void;
  addedTodayCount?: number;
  onOpenTab?: (tab: 'wordle' | 'explore') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeTheme,
  onSelectTheme,
  reminderPrefs,
  onUpdateReminderPrefs,
  addedTodayCount = 0,
  onOpenTab,
}) => {
  const [cacheMessage, setCacheMessage] = useState('');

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
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="font-display text-lg font-bold">Tema Paleti</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {THEME_OPTIONS.map((theme) => {
            const selected = activeTheme === theme.name;
            return (
              <button
                key={theme.name}
                type="button"
                onClick={() => void onSelectTheme(theme.name)}
                className="text-left rounded-2xl border p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                  boxShadow: selected ? '0 0 0 1px var(--accent)' : 'none',
                }}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display font-bold text-base">{theme.name}</span>
                    {selected && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-semibold"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Aktif
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {theme.subtitle}
                  </p>
                </div>

                {/* Color Swatch Strip */}
                <div className="flex items-center gap-2">
                  {theme.swatches.map((hex, i) => (
                    <span
                      key={`${theme.name}-sw-${i}`}
                      className="h-6 flex-1 rounded-lg border"
                      style={{
                        backgroundColor: hex,
                        borderColor: 'rgba(128,128,128,0.25)',
                      }}
                    />
                  ))}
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
