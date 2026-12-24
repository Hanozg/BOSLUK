import React, { useState } from 'react';
import { Flame, HelpCircle, Plus, Trash2 } from 'lucide-react';
import {
  deleteCampfireQuestion,
  deleteDailyGuessQuestion,
  saveCampfireQuestion,
  saveDailyGuessQuestion,
} from '../services/ritualsService';
import {
  RITUAL_LIMITS,
  type CampfireQuestionRecord,
  type DailyGuessCategory,
  type DailyGuessQuestionRecord,
} from '../types/bosluk';
import { getTodayIso } from '../utils/date';

interface RitualsAdminSectionProps {
  adminUid: string;
  campfireQuestions: CampfireQuestionRecord[];
  dailyGuessQuestions: DailyGuessQuestionRecord[];
  onNotify: (msg: string) => void;
}

export const RitualsAdminSection: React.FC<RitualsAdminSectionProps> = ({
  adminUid,
  campfireQuestions,
  dailyGuessQuestions,
  onNotify,
}) => {
  const [campDate, setCampDate] = useState(getTodayIso());
  const [campText, setCampText] = useState('');
  const [campSaving, setCampSaving] = useState(false);

  const [guessCategory, setGuessCategory] = useState<DailyGuessCategory>('Müzik');
  const [guessTitle, setGuessTitle] = useState('');
  const [guessDate, setGuessDate] = useState('');
  const [clue1, setClue1] = useState('');
  const [clue2, setClue2] = useState('');
  const [clue3, setClue3] = useState('');
  const [aliasesRaw, setAliasesRaw] = useState('');
  const [guessSaving, setGuessSaving] = useState(false);

  const handleSaveCampfire = async () => {
    if (!campDate || campText.trim().length < 5) {
      onNotify('Lütfen geçerli bir tarih ve en az 5 karakterlik soru girin.');
      return;
    }
    setCampSaving(true);
    try {
      await saveCampfireQuestion(adminUid, campDate, campText);
      setCampText('');
      onNotify('Günün Gece Lambası sorusu kaydedildi.');
    } catch {
      onNotify('Soru kaydedilirken bir hata oluştu.');
    } finally {
      setCampSaving(false);
    }
  };

  const handleSaveGuess = async () => {
    if (!guessTitle.trim() || !clue1.trim() || !clue2.trim() || !clue3.trim()) {
      onNotify('Başlık ve 3 ipucu alanlarının tamamı doldurulmalı.');
      return;
    }
    setGuessSaving(true);
    try {
      const aliases = aliasesRaw
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
        .slice(0, 10);
      await saveDailyGuessQuestion(adminUid, {
        questionId: `dg_${Date.now()}`,
        category: guessCategory,
        title: guessTitle,
        clues: [clue1, clue2, clue3],
        aliases,
        dateKey: guessDate.trim(),
      });
      setGuessTitle('');
      setClue1('');
      setClue2('');
      setClue3('');
      setAliasesRaw('');
      setGuessDate('');
      onNotify('3 İpucunda Bil sorusu eklendi.');
    } catch {
      onNotify('Soru eklenirken bir hata oluştu.');
    } finally {
      setGuessSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Campfire daily prompt editor */}
      <div
        className="rounded-3xl border p-5 sm:p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-2.5">
          <Flame className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Gece Lambası (Günün Sorusu)
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Belirli bir tarih için özel soru tanımla; tanımlanmayan günlerde varsayılan soru havuzu döner.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-[170px_1fr_auto] gap-2.5">
          <input
            type="date"
            value={campDate}
            onChange={(e) => setCampDate(e.target.value)}
            className="px-3 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
          <input
            type="text"
            value={campText}
            onChange={(e) => setCampText(e.target.value)}
            maxLength={RITUAL_LIMITS.CAMPFIRE_QUESTION_MAX}
            placeholder="Sıcak, kısa bir günün sorusu yaz..."
            className="px-3.5 py-2.5 rounded-xl border text-sm outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            disabled={campSaving}
            onClick={() => void handleSaveCampfire()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            Kaydet
          </button>
        </div>

        {campfireQuestions.length > 0 && (
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            {campfireQuestions.map((item) => (
              <div
                key={item.dateKey}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="min-w-0">
                  <span className="font-bold mr-2" style={{ color: 'var(--accent)' }}>
                    {item.dateKey}
                  </span>
                  <span style={{ color: 'var(--text-primary)' }}>{item.question}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteCampfireQuestion(item.dateKey);
                      onNotify('Özel günün sorusu silindi.');
                    } catch {
                      onNotify('Silme işlemi başarısız oldu.');
                    }
                  }}
                  className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Soruyu sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3 İpucunda Bil question editor */}
      <div
        className="rounded-3xl border p-5 sm:p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-2.5">
          <HelpCircle className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              3 İpucunda Bil Havuzu
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Tarih boş bırakılırsa genel rotasyona eklenir; tarih seçilirse o gün sabit olarak gösterilir.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-2.5">
          <select
            value={guessCategory}
            onChange={(e) => setGuessCategory(e.target.value as DailyGuessCategory)}
            className="px-3 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          >
            <option value="Müzik">Türk Müziği (Şarkı Sözü)</option>
            <option value="Edebiyat">Türk Edebiyatı (Kitap)</option>
            <option value="Sinema & Dizi">Türk Sinema &amp; Dizi</option>
          </select>
          <input
            type="text"
            value={guessTitle}
            onChange={(e) => setGuessTitle(e.target.value)}
            maxLength={120}
            placeholder={guessCategory === 'Müzik' ? 'Şarkı adı (cevap)' : 'Eser adı (cevap)'}
            className="px-3.5 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
          <input
            type="date"
            value={guessDate}
            onChange={(e) => setGuessDate(e.target.value)}
            className="px-3 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
        </div>

        <div className="space-y-2">
          <input
            type="text"
            value={clue1}
            onChange={(e) => setClue1(e.target.value)}
            maxLength={220}
            placeholder={guessCategory === 'Müzik' ? '1. İpucu (şarkı sözü dizesi / +40 XP)' : '1. İpucu (en zor / +40 XP)'}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
          <input
            type="text"
            value={clue2}
            onChange={(e) => setClue2(e.target.value)}
            maxLength={220}
            placeholder="2. İpucu (orta / +25 XP)"
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
          <input
            type="text"
            value={clue3}
            onChange={(e) => setClue3(e.target.value)}
            maxLength={220}
            placeholder="3. İpucu (kolay / +15 XP)"
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
          />
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={aliasesRaw}
              onChange={(e) => setAliasesRaw(e.target.value)}
              placeholder="Alternatif yazımlar (virgülle: Inception, Baslangic)"
              className="flex-1 px-3.5 py-2.5 rounded-xl border text-xs outline-none"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
            />
            <button
              type="button"
              disabled={guessSaving}
              onClick={() => void handleSaveGuess()}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Soru Ekle
            </button>
          </div>
        </div>

        {dailyGuessQuestions.length > 0 && (
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            {dailyGuessQuestions.map((item) => (
              <div
                key={item.questionId}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="min-w-0">
                  <span className="font-bold mr-2" style={{ color: 'var(--accent)' }}>
                    {item.category}
                    {item.dateKey ? ` · ${item.dateKey}` : ''}
                  </span>
                  <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    {item.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteDailyGuessQuestion(item.questionId);
                      onNotify('3 İpucunda Bil sorusu silindi.');
                    } catch {
                      onNotify('Silme işlemi başarısız oldu.');
                    }
                  }}
                  className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Soruyu sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
