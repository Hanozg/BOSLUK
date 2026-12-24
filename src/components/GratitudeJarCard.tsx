import React, { useMemo, useState } from 'react';
import { Gift, Send, Sparkles, Trash2 } from 'lucide-react';
import { RITUAL_LIMITS, type GratitudeJarNoteRecord } from '../types/bosluk';

interface GratitudeJarCardProps {
  notes: GratitudeJarNoteRecord[];
  todayKey: string;
  onAddNote: (text: string) => Promise<void> | void;
  onDeleteNote?: (noteId: string) => Promise<void> | void;
}

const SLIP_POSITIONS = [
  { x: 64, y: 132, r: -14 },
  { x: 88, y: 135, r: 9 },
  { x: 112, y: 130, r: -6 },
  { x: 74, y: 120, r: 16 },
  { x: 98, y: 121, r: -18 },
  { x: 122, y: 119, r: 11 },
  { x: 68, y: 108, r: -8 },
  { x: 92, y: 106, r: 12 },
  { x: 115, y: 107, r: -15 },
  { x: 80, y: 94, r: 6 },
  { x: 105, y: 93, r: -10 },
  { x: 88, y: 82, r: 14 },
];

export const GratitudeJarCard: React.FC<GratitudeJarCardProps> = ({
  notes,
  todayKey,
  onAddNote,
  onDeleteNote,
}) => {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [drawnNote, setDrawnNote] = useState<GratitudeJarNoteRecord | null>(null);

  const hasNoteToday = useMemo(
    () => notes.some((n) => n.dateKey === todayKey),
    [notes, todayKey]
  );

  const visibleSlips = Math.min(notes.length, SLIP_POSITIONS.length);

  const handleSave = async () => {
    const clean = text.trim();
    if (!clean || saving) return;
    setSaving(true);
    try {
      await onAddNote(clean);
      setText('');
    } finally {
      setSaving(false);
    }
  };

  const handleDrawRandom = () => {
    if (notes.length === 0) return;
    if (notes.length === 1) {
      setDrawnNote(notes[0]);
      return;
    }
    const pool = drawnNote ? notes.filter((n) => n.noteId !== drawnNote.noteId) : notes;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setDrawnNote(pick);
  };

  return (
    <div
      className="rounded-3xl border p-6 sm:p-8 space-y-6"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="grid md:grid-cols-[200px_1fr] gap-6 items-center">
        {/* Minimal SVG Glass Jar */}
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 200 170" className="w-44 h-40">
            {/* Lid */}
            <rect x="66" y="16" width="68" height="14" rx="5" fill="var(--accent)" opacity="0.88" />
            <rect x="72" y="30" width="56" height="8" rx="2" fill="var(--border-hairline)" opacity="0.7" />
            {/* Glass body */}
            <path
              d="M66 38 L134 38 C144 48, 148 64, 148 84 L148 134 C148 148, 138 156, 122 156 L78 156 C62 156, 52 148, 52 134 L52 84 C52 64, 56 48, 66 38 Z"
              fill="var(--bg-subtle)"
              stroke="var(--border-hairline)"
              strokeWidth="2.5"
            />
            {/* Glass highlight */}
            <path
              d="M66 56 C62 72, 62 114, 66 138"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Folded paper slips */}
            {SLIP_POSITIONS.slice(0, visibleSlips).map((pos, idx) => (
              <g key={idx} transform={`translate(${pos.x} ${pos.y}) rotate(${pos.r})`}>
                <rect
                  x="-11"
                  y="-6"
                  width="22"
                  height="12"
                  rx="2.5"
                  fill={idx % 2 === 0 ? '#D4A373' : '#E7C896'}
                  stroke="#9C6F3F"
                  strokeWidth="0.9"
                />
                <line x1="-6" y1="0" x2="6" y2="0" stroke="#8B5E34" strokeWidth="0.8" opacity="0.5" />
              </g>
            ))}
          </svg>
          <span className="text-xs font-medium mt-1" style={{ color: 'var(--text-muted)' }}>
            Kavanozda <strong style={{ color: 'var(--accent)' }}>{notes.length}</strong> anı notu
          </span>
        </div>

        {/* Form & Random draw */}
        <div className="space-y-4">
          <div>
            <h3 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              Mutluluk Kavanozu
            </h3>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Bugün sana iyi gelen küçücük bir şeyi tek cümleyle bırak.{' '}
              {hasNoteToday ? (
                <span style={{ color: 'var(--accent)' }}>Bugünkü +10 XP ödülünü aldın.</span>
              ) : (
                <span>Günün ilk notu <strong>+10 XP</strong> kazandırır.</span>
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              maxLength={RITUAL_LIMITS.JAR_NOTE_MAX}
              placeholder="Bugün bana iyi gelen küçük bir şey..."
              className="flex-1 px-4 py-3 rounded-2xl border text-sm outline-none"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              disabled={!text.trim() || saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Send className="w-4 h-4" />
              {saving ? 'Atılıyor...' : 'Kavanoza At'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={notes.length === 0}
              onClick={handleDrawRandom}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-45"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--accent)',
              }}
            >
              <Gift className="w-4 h-4" />
              Kavanozdan Bir Not Çek
            </button>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {text.length}/{RITUAL_LIMITS.JAR_NOTE_MAX} karakter
            </span>
          </div>
        </div>
      </div>

      {drawnNote && (
        <div
          className="rounded-2xl border p-4 sm:p-5 flex items-start gap-3"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <Sparkles className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--accent)' }}>
              Kavanozdan Çıkan Not · {drawnNote.dateKey}
            </div>
            <p className="font-display text-lg leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              “{drawnNote.text}”
            </p>
          </div>
        </div>
      )}

      {notes.length > 0 && (
        <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Son Bıraktığın Notlar
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {notes.slice(0, 4).map((note) => (
              <div
                key={note.noteId}
                className="rounded-2xl border px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <div className="min-w-0">
                  <p className="leading-snug break-words" style={{ color: 'var(--text-primary)' }}>
                    {note.text}
                  </p>
                  <span className="text-[10px] mt-1 block" style={{ color: 'var(--text-muted)' }}>
                    {note.dateKey}
                  </span>
                </div>
                {onDeleteNote && (
                  <button
                    type="button"
                    onClick={() => void onDeleteNote(note.noteId)}
                    className="p-1 opacity-50 hover:opacity-100 cursor-pointer shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Notu sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
