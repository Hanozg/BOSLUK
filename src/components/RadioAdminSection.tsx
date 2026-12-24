import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  HardDrive,
  Headphones,
  Link2,
  Plus,
  Power,
  Trash2,
  Upload,
} from 'lucide-react';
import { uploadRadioAudioFile } from '../services/radioService';
import {
  RADIO_LIMITS,
  type RadioSettingsData,
  type RadioTrackRecord,
} from '../types/bosluk';
import { isLocalAudioPath, parseAudioUrl, validateAudioFile } from '../utils/audio';

interface RadioAdminSectionProps {
  settings: RadioSettingsData;
  tracks: RadioTrackRecord[];
  onToggleEnabled: (enabled: boolean) => Promise<void>;
  onSelectActiveTrack: (trackId: string) => Promise<void>;
  onAddTrack: (payload: {
    title: string;
    audioUrl: string;
    storagePath: string;
  }) => Promise<void>;
  onReorderTracks: (orderedTracks: RadioTrackRecord[]) => Promise<void>;
  onDeleteTrack: (trackId: string, storagePath?: string) => Promise<void>;
}

export const RadioAdminSection: React.FC<RadioAdminSectionProps> = ({
  settings,
  tracks,
  onToggleEnabled,
  onSelectActiveTrack,
  onAddTrack,
  onReorderTracks,
  onDeleteTrack,
}) => {
  const [inputMode, setInputMode] = useState<'upload' | 'url'>('url');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const liveUrlPreview = useMemo(() => {
    if (inputMode !== 'url' || !url.trim()) return null;
    return parseAudioUrl(url);
  }, [url, inputMode]);

  const handleToggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onToggleEnabled(!settings.enabled);
    } finally {
      setBusy(false);
    }
  };

  const handlePickFile = (file: File | null) => {
    setFormError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validation = validateAudioFile(file);
    if (!validation.ok) {
      setSelectedFile(null);
      setFormError(validation.error);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
    if (!title.trim() && validation.suggestedTitle) {
      setTitle(validation.suggestedTitle);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFormError(null);

    const safeTitle = title.trim();
    if (!safeTitle) {
      setFormError('Lütfen parça için bir başlık gir.');
      return;
    }

    if (tracks.length >= RADIO_LIMITS.MAX_TRACKS) {
      setFormError(`En fazla ${RADIO_LIMITS.MAX_TRACKS} parça eklenebilir. Önce eski bir parçayı sil.`);
      return;
    }

    if (inputMode === 'upload') {
      if (!selectedFile) {
        setFormError('Lütfen bilgisayarından bir .mp3, .ogg veya .m4a dosyası seç.');
        return;
      }
      const validation = validateAudioFile(selectedFile);
      if (!validation.ok) {
        setFormError(validation.error);
        return;
      }

      setBusy(true);
      setUploadProgress(0);
      try {
        const uploaded = await uploadRadioAudioFile(selectedFile, (pct) => {
          setUploadProgress(pct);
        });
        await onAddTrack({
          title: safeTitle,
          audioUrl: uploaded.audioUrl,
          storagePath: uploaded.storagePath,
        });
        setTitle('');
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setUploadProgress(null);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        setUploadProgress(null);
        if (code.includes('unauthorized') || code.includes('permission')) {
          setFormError('Bu planda Firebase Storage yükleme izni kapalı. Doğrudan URL veya yerel /audio/... yolunu kullanabilirsin.');
        } else {
          setFormError('Bu planda Firebase Storage kapalı; doğrudan URL / yerel /audio/... yolunu kullanabilirsin.');
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    const parsed = parseAudioUrl(url);
    if (!parsed.ok || !parsed.normalizedUrl) {
      setFormError(parsed.error || 'Geçersiz ses URL adresi veya yerel /audio/... yolu.');
      return;
    }

    setBusy(true);
    try {
      await onAddTrack({
        title: safeTitle,
        audioUrl: parsed.normalizedUrl,
        storagePath: '',
      });
      setTitle('');
      setUrl('');
    } catch {
      setFormError('Ses parçası eklenemedi. Admin yetkini ve bağlantıyı kontrol et.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectActive = async (trackId: string) => {
    if (busy || settings.activeTrackId === trackId) return;
    setBusy(true);
    try {
      await onSelectActiveTrack(trackId);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (busy || target < 0 || target >= tracks.length) return;
    const next = [...tracks];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setBusy(true);
    try {
      await onReorderTracks(next);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (track: RadioTrackRecord) => {
    if (busy) return;
    setBusy(true);
    try {
      await onDeleteTrack(track.trackId, track.storagePath);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="radio-admin-section"
      className="rounded-2xl border p-5 sm:p-6 space-y-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--accent)',
      }}
    >
      {/* Header + Global Enable Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-base font-display font-bold">
            <Headphones className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Müzik / MP3 Lo-Fi Radyo (Admin)</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Doğrudan HTTPS ses linki veya yerel <strong>/audio/parca.mp3</strong> yolu ekle (Firebase
            Storage aktifse dosya da yükleyebilirsin). Yalnızca ses olarak görüntüsüz çalar ve tüm
            sayfalarda kesintisiz devam eder.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleToggle()}
          className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          style={{
            backgroundColor: settings.enabled ? 'var(--accent)' : 'var(--bg-subtle)',
            borderColor: settings.enabled ? 'var(--accent)' : 'var(--border-hairline)',
            color: settings.enabled ? 'var(--accent-contrast)' : 'var(--text-primary)',
          }}
        >
          <Power className="w-3.5 h-3.5" />
          {settings.enabled ? 'Radyo Açık' : 'Radyo Kapalı'}
        </button>
      </div>

      {/* Add / Upload Track Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border p-4 space-y-4"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold">Yeni Ses Parçası Ekle</p>

          <div
            className="inline-flex items-center gap-1 p-0.5 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setInputMode('url');
                setFormError(null);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: inputMode === 'url' ? 'var(--accent)' : 'transparent',
                color: inputMode === 'url' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <Link2 className="w-3 h-3" />
              URL / Yerel Yol
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setInputMode('upload');
                setFormError(null);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: inputMode === 'upload' ? 'var(--accent)' : 'transparent',
                color: inputMode === 'upload' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
              }}
            >
              <Upload className="w-3 h-3" />
              MP3 Yükle
            </button>
          </div>
        </div>

        {inputMode === 'upload' && (
          <div
            className="rounded-lg border px-3.5 py-2.5 text-[11px] flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>
                Bu planda Firebase Storage kapalı; doğrudan URL / yerel <strong>/audio/...</strong> yolunu kullanabilirsin.
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                setInputMode('url');
                setFormError(null);
              }}
              className="font-semibold underline cursor-pointer shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              URL / Yerel Yola Geç
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 space-y-1">
            <label htmlFor="radio-track-title" className="text-[11px] font-medium block" style={{ color: 'var(--text-muted)' }}>
              Parça Başlığı
            </label>
            <input
              id="radio-track-title"
              type="text"
              maxLength={RADIO_LIMITS.TITLE_MAX}
              placeholder="Örn: Gece Yağmuru Lo-Fi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-lg border text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="md:col-span-6 space-y-1">
            {inputMode === 'upload' ? (
              <>
                <label htmlFor="radio-file-input" className="text-[11px] font-medium block" style={{ color: 'var(--text-muted)' }}>
                  Ses Dosyası (.mp3, .ogg, .m4a · maks 20 MB)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="radio-file-input"
                    type="file"
                    accept=".mp3,.ogg,.m4a,audio/mpeg,audio/ogg,audio/mp4"
                    disabled={busy}
                    onChange={(e) => handlePickFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-dashed text-xs inline-flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: selectedFile ? 'var(--accent)' : 'var(--border-strong)',
                      color: selectedFile ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Upload className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                      <span className="truncate">
                        {selectedFile ? selectedFile.name : 'Dosya seçmek için tıkla'}
                      </span>
                    </span>
                    {selectedFile && (
                      <span className="font-mono-num text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                      </span>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <>
                <label htmlFor="radio-track-url" className="text-[11px] font-medium block" style={{ color: 'var(--text-muted)' }}>
                  HTTPS Ses URL veya Yerel Yol (ör. /audio/kucuk_lofibos.mp3)
                </label>
                <input
                  id="radio-track-url"
                  type="text"
                  maxLength={RADIO_LIMITS.URL_MAX}
                  placeholder="/audio/kucuk_lofibos.mp3 veya https://ornek-site.com/lofi.mp3"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full min-h-[40px] px-3 rounded-lg border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: liveUrlPreview && !liveUrlPreview.ok ? '#ef4444' : 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </>
            )}
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {inputMode === 'upload' ? <Upload className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {uploadProgress !== null ? `%${uploadProgress}` : inputMode === 'upload' ? 'Yükle' : 'Ekle'}
            </button>
          </div>
        </div>

        {/* Upload progress bar */}
        {uploadProgress !== null && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              <span>Firebase Storage üzerine yükleniyor...</span>
              <span className="font-mono-num font-semibold" style={{ color: 'var(--accent)' }}>
                %{uploadProgress}
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{ width: `${uploadProgress}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          </div>
        )}

        {/* Inline validation feedback */}
        {formError ? (
          <p role="alert" className="text-xs flex items-center gap-1.5 text-rose-500">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{formError}</span>
          </p>
        ) : inputMode === 'url' && liveUrlPreview?.ok ? (
          <p className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--success)' }}>
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>
              {liveUrlPreview.isLocal
                ? 'Geçerli yerel /audio/... ses yolu algılandı.'
                : 'Geçerli HTTPS ses bağlantısı algılandı.'}
            </span>
          </p>
        ) : inputMode === 'url' && liveUrlPreview && !liveUrlPreview.ok ? (
          <p className="text-[11px] flex items-center gap-1.5 text-rose-500">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{liveUrlPreview.error}</span>
          </p>
        ) : null}
      </form>

      {/* Track Queue List with Reorder, Active Switch & Delete */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>Çalma Listesi ({tracks.length}/{RADIO_LIMITS.MAX_TRACKS})</span>
          {!settings.enabled && tracks.length > 0 && (
            <span>Radyo şu an ziyaretçilere kapalı</span>
          )}
        </div>

        {tracks.length === 0 ? (
          <div
            className="rounded-xl border border-dashed p-5 text-center text-xs"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            Henüz MP3 parçası eklenmedi. Yukarıdan doğrudan HTTPS ses bağlantısı veya yerel <strong>/audio/...</strong> yolu ekleyebilirsin.
          </div>
        ) : (
          <div className="space-y-2">
            {tracks.map((track, idx) => {
              const isActive =
                settings.activeTrackId === track.trackId ||
                (!settings.activeTrackId && tracks[0]?.trackId === track.trackId);
              const isStored = Boolean(track.storagePath);
              return (
                <div
                  key={track.trackId}
                  className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: isActive ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className="w-8 h-8 rounded-lg border inline-flex items-center justify-center shrink-0 font-mono-num text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{track.title}</p>
                      <p className="text-[11px] truncate flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        {isStored ? (
                          <>
                            <HardDrive className="w-3 h-3 shrink-0" />
                            <span>Firebase Storage</span>
                          </>
                        ) : isLocalAudioPath(track.audioUrl) ? (
                          <>
                            <Headphones className="w-3 h-3 shrink-0" />
                            <span>Yerel Dosya ({track.audioUrl})</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3 h-3 shrink-0" />
                            <span>Harici HTTPS Ses Bağlantısı</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {/* Reorder Up / Down */}
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      aria-label="Yukarı taşı"
                      title="Yukarı taşı"
                      onClick={() => void handleMove(idx, -1)}
                      className="w-[32px] h-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === tracks.length - 1}
                      aria-label="Aşağı taşı"
                      title="Aşağı taşı"
                      onClick={() => void handleMove(idx, 1)}
                      className="w-[32px] h-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={busy || isActive}
                      onClick={() => void handleSelectActive(track.trackId)}
                      className="min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:cursor-default whitespace-nowrap"
                      style={{
                        backgroundColor: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                        borderColor: isActive ? 'var(--accent)' : 'var(--border-hairline)',
                        color: isActive ? 'var(--accent-contrast)' : 'var(--text-primary)',
                      }}
                    >
                      {isActive && <Check className="w-3 h-3" />}
                      {isActive ? 'Aktif' : 'Aktif Yap'}
                    </button>

                    <a
                      href={track.audioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${track.title} ses dosyasını aç`}
                      className="w-[32px] h-[32px] rounded-lg border inline-flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`${track.title} parçasını sil`}
                      onClick={() => void handleDelete(track)}
                      className="w-[32px] h-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer text-rose-500 disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
