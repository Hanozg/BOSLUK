import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Droplets,
  Edit3,
  Flame,
  Info,
  Leaf,
  Moon,
  Sparkles,
  Sprout,
  TreePine,
  Users,
  X,
} from 'lucide-react';
import {
  GROVE_QUIZ_QUESTIONS,
  GROVE_SPECIES_LIST,
  GROVE_SPECIES_MAP,
  GROVE_STAGES,
  GROVE_TARGET_DAYS,
  GROVE_TARGET_XP,
  GROVE_WATER_BASE_XP,
  getDaysSincePlanted,
  getGroveProgressPercent,
  getGroveStageMeta,
  getTreeXpMultiplier,
  recommendSpeciesFromAnswers,
} from '../data/groveCatalog';
import {
  GROVE_LIMITS,
  type GrovePublicRecord,
  type GroveSpeciesId,
  type GroveTreeData,
} from '../types/bosluk';
import { getTodayIso } from '../utils/date';
import { GroveTreeArtwork } from './GroveTreeArtwork';

interface GroveViewProps {
  tree: GroveTreeData | null;
  publicGrove: GrovePublicRecord[];
  currentUserId: string | null;
  onPlantTree: (speciesId: GroveSpeciesId, nickname: string) => Promise<void>;
  onWaterTree: () => Promise<void>;
  onRenameTree: (nickname: string) => Promise<void>;
  onRequestTemaClaim: () => Promise<void>;
  onOpenAbout: () => void;
  busy?: boolean;
  isGuest?: boolean;
  onSignIn?: () => Promise<void>;
}

const TEMA_EXACT_COPY =
  'Bu ağacı 365 gün boyunca büyütüp %100 seviyesine ulaştırdığında, senin adına TEMA Vakfı üzerinden 1 gerçek fidan bağışı yapılır ve dijital sertifikan profiline eklenir. Katılım ve bağış koşulları Hakkında sayfasındadır.';

function formatShortDate(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export const GroveView: React.FC<GroveViewProps> = ({
  tree,
  publicGrove,
  currentUserId,
  onPlantTree,
  onWaterTree,
  onRenameTree,
  onRequestTemaClaim,
  onOpenAbout,
  busy = false,
  isGuest = false,
  onSignIn,
}) => {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [innerTab, setInnerTab] = useState<'my-tree' | 'community'>('my-tree');

  // Onboarding states
  const [onboardMode, setOnboardMode] = useState<'welcome' | 'quiz' | 'manual'>('welcome');
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [selectedSpecies, setSelectedSpecies] = useState<GroveSpeciesId | null>(null);
  const [plantNickname, setPlantNickname] = useState('');

  // Rename state
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  const handleConfirmPlant = async (speciesId: GroveSpeciesId) => {
    await onPlantTree(speciesId, plantNickname.trim());
    setPlantNickname('');
    setSelectedSpecies(null);
    setOnboardMode('welcome');
    setQuizStep(0);
    setQuizAnswers({});
    setInnerTab('my-tree');
  };

  const handleStartRename = () => {
    setDraftName(tree?.nickname || '');
    setEditingName(true);
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRenameTree(draftName.trim());
    setEditingName(false);
  };

  const recommendedSpeciesId = useMemo(
    () => recommendSpeciesFromAnswers(quizAnswers),
    [quizAnswers]
  );

  const quizFinished = quizStep >= GROVE_QUIZ_QUESTIONS.length;

  // Derived metrics for active tree
  const activeMeta = tree ? GROVE_SPECIES_MAP[tree.speciesId] : null;
  const stageMeta = tree ? getGroveStageMeta(tree.stage) : null;
  const growthPct = tree ? getGroveProgressPercent(tree.totalXp) : 0;
  const daysSince = tree ? getDaysSincePlanted(tree.plantedAtMs) : 0;
  const daysPct = Math.min(100, Math.round((daysSince / GROVE_TARGET_DAYS) * 100));
  const wateredToday = tree ? tree.lastWateredDate === todayIso : false;
  const waterInfo = tree ? getTreeXpMultiplier(tree.speciesId, 'water') : { multiplier: 1, tier: 'base' as const };
  const waterXp = Math.round(GROVE_WATER_BASE_XP * waterInfo.multiplier);
  const temaReady = Boolean(tree && (tree.temaEligible || (daysSince >= GROVE_TARGET_DAYS && growthPct >= 100)));

  return (
    <div className="space-y-7 max-w-5xl">
      {/* Page Header & Sub-tab Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--accent)' }}>
            <Sprout className="w-3.5 h-3.5" />
            <span>Boşluk Korusu</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {tree ? tree.nickname || `${activeMeta?.name} Ağacım` : 'Kendi Ağacını Yetiştir'}
          </h1>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Günlük küçük alışkanlıklarınla 1 yıl boyunca büyüyen sakin bir dijital ağaç. Hiç
            kurumaz, hiç ceza kesmez; kendi ritminde kök salar.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={() => setInnerTab('my-tree')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: innerTab === 'my-tree' ? 'var(--bg-surface)' : 'transparent',
              color: innerTab === 'my-tree' ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: innerTab === 'my-tree' ? 'var(--card-shadow)' : 'none',
            }}
          >
            <Leaf className="w-3.5 h-3.5" />
            <span>Ağacım</span>
          </button>
          <button
            type="button"
            onClick={() => setInnerTab('community')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: innerTab === 'community' ? 'var(--bg-surface)' : 'transparent',
              color: innerTab === 'community' ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: innerTab === 'community' ? 'var(--card-shadow)' : 'none',
            }}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Ortak Koru ({publicGrove.length})</span>
          </button>
        </div>
      </div>

      {/* Guest Info Banner */}
      {isGuest && (
        <div
          className="rounded-2xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Misafir modundasın
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>
              Ağacını bu tarayıcıda büyütebilirsin; Ortak Koru&apos;da görünmek ve TEMA fidan
              takibi için Google ile giriş yapman gerekir.
            </p>
          </div>
          {onSignIn && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              Giriş Yap
            </button>
          )}
        </div>
      )}

      {/* INNER TAB 1: MY TREE / ONBOARDING */}
      {innerTab === 'my-tree' && !tree && (
        <div className="space-y-6">
          {/* Welcome Landing */}
          {onboardMode === 'welcome' && (
            <section
              className="rounded-3xl border p-6 sm:p-10 relative overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-20"
                style={{ background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)' }}
              />
              <div className="relative grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                <div className="md:col-span-5 flex flex-col items-center justify-center">
                  <div
                    className="rounded-full p-5 border"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <GroveTreeArtwork speciesId="zeytin" stage={2} size="md" />
                  </div>
                  <p className="text-[11px] mt-3 text-center" style={{ color: 'var(--text-muted)' }}>
                    5 farklı ağaç türü · 5 büyüme evresi · 365 günlük yolculuk
                  </p>
                </div>

                <div className="md:col-span-7 space-y-5">
                  <div className="space-y-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
                      Toprağa ilk tohumunu bırakmaya hazır mısın?
                    </h2>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      Her ağacın sevdiği alışkanlıklar farklıdır. Kitap okurken Meşe, günlük
                      yazarken Zeytin, film izlerken Ihlamur daha hızlı serpilir. Yine de her
                      etkinlik ağacına can suyu olur.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setQuizStep(0);
                        setQuizAnswers({});
                        setOnboardMode('quiz');
                      }}
                      className="min-h-[52px] px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.01]"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Bana Uygun Tohumu Bul</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnboardMode('manual')}
                      className="min-h-[52px] px-5 py-3 rounded-2xl border text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <TreePine className="w-4 h-4" />
                      <span>Kendim Seçeceğim</span>
                    </button>
                  </div>

                  <div
                    className="rounded-2xl border p-4 flex items-start gap-3 text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                    <p>{TEMA_EXACT_COPY}</p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 3-Question Discovery Quiz */}
          {onboardMode === 'quiz' && (
            <section
              className="rounded-3xl border p-6 sm:p-8 space-y-6"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    {quizFinished
                      ? 'Önerilen Ağaç Hazır'
                      : `Keşif Testi · Soru ${quizStep + 1} / ${GROVE_QUIZ_QUESTIONS.length}`}
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold">
                    {quizFinished
                      ? `Sana en çok yakışan ağaç: ${GROVE_SPECIES_MAP[recommendedSpeciesId].name}`
                      : GROVE_QUIZ_QUESTIONS[quizStep].question}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOnboardMode('welcome')}
                  className="w-9 h-9 rounded-xl border inline-flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Testi kapat"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!quizFinished ? (
                <div className="space-y-4">
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round(((quizStep + 1) / GROVE_QUIZ_QUESTIONS.length) * 100)}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {GROVE_QUIZ_QUESTIONS[quizStep].options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const qId = GROVE_QUIZ_QUESTIONS[quizStep].id;
                          setQuizAnswers((prev) => ({ ...prev, [qId]: opt.id }));
                          setQuizStep((s) => s + 1);
                        }}
                        className="rounded-2xl border p-4 text-left cursor-pointer transition-colors hover:border-[var(--accent)]"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {opt.label}
                        </p>
                        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                          {opt.hint}
                        </p>
                      </button>
                    ))}
                  </div>

                  {quizStep > 0 && (
                    <button
                      type="button"
                      onClick={() => setQuizStep((s) => Math.max(0, s - 1))}
                      className="text-xs font-semibold cursor-pointer"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      ← Önceki soruya dön
                    </button>
                  )}
                </div>
              ) : (
                (() => {
                  const rec = GROVE_SPECIES_MAP[recommendedSpeciesId];
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-5 flex flex-col items-center">
                        <div
                          className="rounded-3xl border p-6 flex items-center justify-center"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <GroveTreeArtwork speciesId={rec.id} stage={3} size="md" />
                        </div>
                      </div>
                      <div className="md:col-span-7 space-y-4">
                        <div>
                          <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                            {rec.tagline} · {rec.traitLabel}
                          </p>
                          <p className="text-sm leading-relaxed mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                            {rec.description}
                          </p>
                        </div>

                        <div
                          className="rounded-2xl border p-4 space-y-2 text-xs"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>Ana Büyüme (2× XP)</span>
                            <span className="font-semibold text-right" style={{ color: 'var(--accent)' }}>
                              {rec.primaryLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>Destek (1.5× XP)</span>
                            <span className="font-semibold text-right" style={{ color: 'var(--text-primary)' }}>
                              {rec.supportLabel}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="quiz-tree-nickname"
                            className="block text-xs font-medium"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Ağacına bir isim ver (isteğe bağlı)
                          </label>
                          <input
                            id="quiz-tree-nickname"
                            type="text"
                            maxLength={GROVE_LIMITS.NICKNAME_MAX}
                            value={plantNickname}
                            onChange={(e) => setPlantNickname(e.target.value)}
                            placeholder={`Örn: Sabah ${rec.name}i, Defne, Umut...`}
                            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleConfirmPlant(rec.id)}
                            className="min-h-[44px] px-6 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }}
                          >
                            <Sprout className="w-4 h-4" />
                            <span>{busy ? 'Ekiliyor...' : 'Bu Tohumu Ek'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setOnboardMode('manual')}
                            className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            Diğer ağaçlara bak
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </section>
          )}

          {/* Manual Species Grid Picker */}
          {onboardMode === 'manual' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">Tohumunu Kendin Seç</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Beğendiğin ağaca tıkla, isteğe bağlı isim ver ve koruluğunu başlat.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOnboardMode('welcome')}
                  className="text-xs font-semibold cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  ← Geri dön
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {GROVE_SPECIES_LIST.map((sp) => {
                  const chosen = selectedSpecies === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSelectedSpecies(sp.id)}
                      className="rounded-2xl border p-5 text-left flex flex-col gap-3 cursor-pointer transition-all"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: chosen ? 'var(--accent)' : 'var(--border-hairline)',
                        boxShadow: chosen ? '0 0 0 1px var(--accent)' : 'var(--card-shadow)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                            {sp.tagline}
                          </p>
                          <h3 className="font-display text-lg font-bold">{sp.name}</h3>
                        </div>
                        <GroveTreeArtwork speciesId={sp.id} stage={3} size="sm" />
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {sp.description}
                      </p>
                      <div
                        className="mt-auto pt-3 border-t space-y-1 text-[11px]"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <p style={{ color: 'var(--text-muted)' }}>
                          <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                            2×
                          </span>{' '}
                          {sp.primaryLabel}
                        </p>
                        <p style={{ color: 'var(--text-muted)' }}>
                          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                            1.5×
                          </span>{' '}
                          {sp.supportLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedSpecies && (
                <div
                  className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <div className="flex-1 space-y-1.5">
                    <label
                      htmlFor="manual-tree-nickname"
                      className="block text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {GROVE_SPECIES_MAP[selectedSpecies].name} ağacına isim ver (isteğe bağlı)
                    </label>
                    <input
                      id="manual-tree-nickname"
                      type="text"
                      maxLength={GROVE_LIMITS.NICKNAME_MAX}
                      value={plantNickname}
                      onChange={(e) => setPlantNickname(e.target.value)}
                      placeholder="İstersen sonra da değiştirebilirsin"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmPlant(selectedSpecies)}
                    className="min-h-[42px] px-6 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Sprout className="w-4 h-4" />
                    <span>{busy ? 'Ekiliyor...' : 'Tohumu Ek'}</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* INNER TAB 1 (PLANTED): LIVE TREE STAGE */}
      {innerTab === 'my-tree' && tree && activeMeta && stageMeta && (
        <div className="space-y-6">
          {/* Gentle Resting Mode Banner */}
          {tree.status === 'resting' && (
            <div
              className="rounded-2xl border px-4 py-3.5 flex items-center gap-3 text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
              }}
            >
              <Moon className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
              <p>
                Ağacın dinleniyor, tekrar sulayarak uyandırabilirsin. Hiçbir ilerleme
                kaybolmadı.
              </p>
            </div>
          )}

          {/* Hero Live Tree Card */}
          <section
            className="rounded-3xl border p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-20"
              style={{
                background: 'radial-gradient(ellipse at 30% 0%, var(--accent) 0%, transparent 72%)',
              }}
            />

            {/* Animated Tree Visual */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
              <div
                className="w-full max-w-[320px] aspect-square rounded-3xl border flex items-center justify-center relative"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <GroveTreeArtwork
                  speciesId={tree.speciesId}
                  stage={tree.stage}
                  status={tree.status}
                  size="lg"
                />
                <span
                  className="absolute top-3 left-3 text-[11px] font-semibold px-2.5 py-1 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--accent)',
                  }}
                >
                  Evre {tree.stage}/5 · {stageMeta.name}
                </span>
              </div>
              <p className="text-xs text-center mt-3 max-w-[280px]" style={{ color: 'var(--text-muted)' }}>
                {stageMeta.subtitle}
              </p>
            </div>

            {/* Tree Controls & Metrics */}
            <div className="lg:col-span-7 space-y-5 relative">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    {activeMeta.name} · {activeMeta.tagline}
                  </span>
                  <span className="text-xs font-mono-num flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                    <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    {tree.streakDays} gün seri
                  </span>
                </div>

                {editingName ? (
                  <form onSubmit={handleSaveRename} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={GROVE_LIMITS.NICKNAME_MAX}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder={`${activeMeta.name} Ağacım`}
                      autoFocus
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-sm focus:outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <Check className="w-4 h-4" />
                      Kaydet
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      className="min-h-[40px] w-10 rounded-xl border inline-flex items-center justify-center cursor-pointer"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label="İptal"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-2xl font-bold truncate">
                      {tree.nickname || `${activeMeta.name} Ağacım`}
                    </h2>
                    <button
                      type="button"
                      onClick={handleStartRename}
                      title="İsmi düzenle"
                      className="w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer shrink-0 hover:border-[var(--accent)]"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {activeMeta.description}
                </p>
              </div>

              {/* Water Action Button */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy || wateredToday}
                  onClick={() => void onWaterTree()}
                  className="min-h-[48px] px-6 py-2.5 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.01] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
                  style={{
                    backgroundColor: wateredToday ? 'var(--bg-subtle)' : 'var(--accent)',
                    color: wateredToday ? 'var(--text-secondary)' : 'var(--accent-contrast)',
                    border: wateredToday ? '1px solid var(--border-hairline)' : 'none',
                  }}
                >
                  {wateredToday ? <Check className="w-4 h-4" /> : <Droplets className="w-4 h-4" />}
                  <span>
                    {wateredToday
                      ? 'Bugün Sulandı'
                      : `Sula (+${waterXp} XP)${waterInfo.multiplier > 1 ? ` · ${waterInfo.multiplier}×` : ''}`}
                  </span>
                </button>
                <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  Toplam: <strong style={{ color: 'var(--text-primary)' }}>{tree.totalXp}</strong> / {GROVE_TARGET_XP} XP
                </span>
              </div>

              {/* Stage Roadmap Strip */}
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Büyüme Evreleri
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {GROVE_STAGES.map((st) => {
                    const reached = tree.stage >= st.stage;
                    const current = tree.stage === st.stage;
                    return (
                      <div key={st.stage} className="space-y-1 text-center">
                        <div
                          className="h-1.5 rounded-full"
                          style={{
                            backgroundColor: reached ? 'var(--accent)' : 'var(--bg-subtle)',
                            opacity: current ? 1 : reached ? 0.72 : 1,
                          }}
                        />
                        <p
                          className="text-[10px] leading-tight truncate font-medium"
                          style={{
                            color: current ? 'var(--accent)' : reached ? 'var(--text-primary)' : 'var(--text-muted)',
                          }}
                        >
                          {st.name}
                        </p>
                        <p className="text-[9px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {st.rangeLabel}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Multiplier Guide */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <p className="font-semibold" style={{ color: 'var(--accent)' }}>
                    2× Ana Koşul
                  </p>
                  <p className="mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    {activeMeta.primaryLabel}
                  </p>
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    1.5× Destekleyici
                  </p>
                  <p className="mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    {activeMeta.supportLabel} · Diğer tüm kartlar 1×
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* TEMA Vakfı 1-Year Real Sapling Commitment Card */}
          <section
            className="rounded-3xl border p-6 space-y-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: temaReady ? 'var(--accent)' : 'var(--border-strong)',
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  <TreePine className="w-4 h-4" />
                  <span>TEMA Vakfı Gerçek Fidan Taahhüdü</span>
                </div>
                <h3 className="font-display text-lg font-bold">
                  1 Yıllık Yolculuk & Fidan Bağışı İlerlemesi
                </h3>
              </div>
              {tree.temaClaimStatus === 'donated' && (
                <span
                  className="px-3 py-1 rounded-lg text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Fidan Bağışlandı
                </span>
              )}
              {tree.temaClaimStatus === 'pending' && (
                <span
                  className="px-3 py-1 rounded-lg text-xs font-semibold border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }}
                >
                  Talebin İnceleniyor
                </span>
              )}
            </div>

            {/* TWO SEPARATE PROGRESS BARS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
                    <CalendarDays className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    Gün Sayacı
                  </span>
                  <span className="font-mono-num font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {daysSince} / {GROVE_TARGET_DAYS} gün
                  </span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${daysPct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
                    <Sprout className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    Büyüme Yüzdesi
                  </span>
                  <span className="font-mono-num font-semibold" style={{ color: 'var(--text-primary)' }}>
                    %{growthPct}
                  </span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${growthPct}%`, backgroundColor: 'var(--accent)' }}
                  />
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {TEMA_EXACT_COPY}
            </p>

            {tree.temaClaimNote && (
              <div
                className="rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  Sertifika / Not:
                </span>{' '}
                {tree.temaClaimNote}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onOpenAbout}
                className="text-xs font-semibold cursor-pointer underline underline-offset-4"
                style={{ color: 'var(--accent)' }}
              >
                Katılım ve bağış koşullarını oku →
              </button>

              {temaReady && tree.temaClaimStatus === 'none' && !isGuest && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onRequestTemaClaim()}
                  className="min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <TreePine className="w-4 h-4" />
                  <span>Fidan Talebimi Oluştur</span>
                </button>
              )}
            </div>
          </section>

          {/* Recent Growth Logs */}
          <section
            className="rounded-3xl border p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold">Son Büyüme Hareketleri</h3>
              <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {tree.bonusTaskCount} ana görev (2×)
              </span>
            </div>

            {tree.logs.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                İlk hareketini görmek için ağacını sula veya bir keşif kartını tamamla.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {tree.logs.map((log, idx) => (
                  <li
                    key={`${log.date}-${log.source}-${idx}`}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                        {log.message}
                      </p>
                      <p className="text-[10px] font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {formatShortDate(log.date)}
                      </p>
                    </div>
                    {log.xp > 0 && (
                      <span
                        className="font-mono-num font-semibold shrink-0"
                        style={{ color: 'var(--accent)' }}
                      >
                        +{log.xp} XP
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* INNER TAB 2: COMMUNITY SHARED GROVE (ORTAK KORU) */}
      {innerTab === 'community' && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold">Ortak Koru</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Topluluk üyelerinin birlikte büyüttüğü ağaçlar. Herkesin kendi temposunda yeşeren
              bir hikâyesi var.
            </p>
          </div>

          {publicGrove.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="font-display text-base font-bold">Koruluk henüz sessiz</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                İlk tohumu ekerek Ortak Koru&apos;nun öncüsü olabilirsin.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publicGrove.map((item) => {
                const sp = GROVE_SPECIES_MAP[item.speciesId];
                const isMine = Boolean(currentUserId && item.uid === currentUserId);
                return (
                  <div
                    key={item.uid}
                    className="rounded-2xl border p-4 flex flex-col gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: isMine ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="rounded-2xl border p-1.5 shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <GroveTreeArtwork
                          speciesId={item.speciesId}
                          stage={item.stage}
                          status={item.status}
                          size="sm"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-display text-sm font-bold truncate">
                          {item.nickname || `${sp.name} Ağacı`}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                          {item.ownerName}
                          {isMine ? ' (Sen)' : ''}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--accent)' }}>
                          {sp.name} · Evre {item.stage}/5
                        </p>
                        {item.status === 'resting' && (
                          <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            Dinleniyor
                          </p>
                        )}
                        {item.temaClaimStatus === 'donated' && (
                          <p className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                            TEMA Fidanı Bağışlandı
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono-num">
                        <span style={{ color: 'var(--text-muted)' }}>{item.streakDays} gün seri</span>
                        <span style={{ color: 'var(--text-primary)' }}>%{item.progressPercent}</span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${item.progressPercent}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
