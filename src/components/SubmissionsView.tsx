import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Edit3,
  ExternalLink,
  PlusCircle,
  Send,
  Shield,
  ShieldCheck,
  Trash2,
  TreePine,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '../data/staticCatalog';
import { GROVE_SPECIES_MAP } from '../data/groveCatalog';
import { subscribeCommunityPresence } from '../services/communityChat';
import {
  deleteContentSubmission,
  reviewContentSubmission,
  submissionToActivityCard,
  submitContentProposal,
  subscribeModerationSubmissions,
  subscribeMySubmissions,
} from '../services/contentSubmissions';
import {
  assignStaffRole,
  canModerateRole,
  canViewStaffListRole,
  getRoleLabel,
  revokeStaffRole,
  subscribeAllStaffRoles,
} from '../services/staffAndConfig';
import {
  BLUEPRINT_LIMITS,
  type ActivityCard,
  type CampfireQuestionRecord,
  type CategoryName,
  type CommunityPresenceRecord,
  type ContentSubmissionRecord,
  type DailyGuessQuestionRecord,
  type DurationFilter,
  type EffectiveRole,
  type GrovePublicRecord,
  type RadioSettingsData,
  type RadioTrackRecord,
  type SavedCardRecord,
  type StaffRoleRecord,
  type StaffRoleType,
  type SubmissionType,
  type UserProfileData,
} from '../types/bosluk';
import { FlipCard } from './FlipCard';
import { RadioAdminSection } from './RadioAdminSection';
import { RitualsAdminSection } from './RitualsAdminSection';

interface SubmissionsViewProps {
  authUser: User | null;
  profile: UserProfileData;
  effectiveRole: EffectiveRole;
  approvedSubmissions: ContentSubmissionRecord[];
  savedCards: Record<string, SavedCardRecord>;
  initialCategory?: CategoryName;
  initialView?: 'feed' | 'submit' | 'moderate' | 'roles' | 'radio' | 'tema' | 'rituals';
  onSignIn: () => Promise<void>;
  authBusy: boolean;
  onToggleFavorite: (card: ActivityCard) => void;
  onCompleteCard: (card: ActivityCard) => void;
  onNotify: (msg: string) => void;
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
  publicGrove?: GrovePublicRecord[];
  onAdminUpdateTemaClaim?: (params: {
    targetUid: string;
    status: 'pending' | 'donated';
    note: string;
  }) => Promise<void>;
  campfireQuestions?: CampfireQuestionRecord[];
  dailyGuessQuestions?: DailyGuessQuestionRecord[];
}

type InnerTab = 'feed' | 'submit' | 'moderate' | 'roles' | 'radio' | 'tema' | 'rituals';

const TYPE_META: Record<SubmissionType, { label: string; desc: string }> = {
  hidden_gem: {
    label: 'Bilinmeyen Başyapıt',
    desc: 'Az bilinen kitap, müzisyen, film veya keşif tavsiyesi',
  },
  own_work: {
    label: 'Kendi Eserim',
    desc: 'Kendi yazdığın kitap, müzik, proje veya üretimin',
  },
  special_request: {
    label: 'Özel İstek',
    desc: 'Sitede yer almasını istediğin özel öneri veya seri',
  },
};

const DURATION_CHOICES: Exclude<DurationFilter, 'Fark Etmez'>[] = [
  '15-30 Dakika',
  '30-45 Dakika',
  '1-2 Saat',
  'Tüm Gün!',
];

export const SubmissionsView: React.FC<SubmissionsViewProps> = ({
  authUser,
  profile,
  effectiveRole,
  approvedSubmissions,
  savedCards,
  initialCategory = 'Kitap',
  initialView = 'feed',
  onSignIn,
  authBusy,
  onToggleFavorite,
  onCompleteCard,
  onNotify,
  radioSettings,
  radioTracks,
  onToggleRadioEnabled,
  onSelectActiveRadioTrack,
  onAddRadioTrack,
  onReorderRadioTracks,
  onDeleteRadioTrack,
  publicGrove = [],
  onAdminUpdateTemaClaim,
  campfireQuestions = [],
  dailyGuessQuestions = [],
}) => {
  const canMod = canModerateRole(effectiveRole);
  const canViewRoles = canViewStaffListRole(effectiveRole);
  const isOwner = effectiveRole === 'owner';

  const [tab, setTab] = useState<InnerTab>(initialView);
  const [filterCategory, setFilterCategory] = useState<'Tümü' | CategoryName>('Tümü');
  const [previewCard, setPreviewCard] = useState<ActivityCard | null>(null);
  const [previewFlipped, setPreviewFlipped] = useState(false);

  // Submission Form State
  const [submissionType, setSubmissionType] = useState<SubmissionType>('hidden_gem');
  const [category, setCategory] = useState<CategoryName>(initialCategory);
  const [subCategory, setSubCategory] = useState<string>(
    CATEGORY_MAP[initialCategory].subCategories[0]
  );
  const [customSubCategory, setCustomSubCategory] = useState('');
  const [title, setTitle] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [duration, setDuration] = useState<Exclude<DurationFilter, 'Fark Etmez'>>('30-45 Dakika');
  const [summary, setSummary] = useState('');
  const [backSummary, setBackSummary] = useState('');
  const [poster, setPoster] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Data Collections
  const [mySubmissions, setMySubmissions] = useState<ContentSubmissionRecord[]>([]);
  const [modSubmissions, setModSubmissions] = useState<ContentSubmissionRecord[]>([]);
  const [modFilter, setModFilter] = useState<'pending' | 'all'>('pending');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    summary: string;
    backSummary: string;
  }>({ title: '', summary: '', backSummary: '' });
  const [busyId, setBusyId] = useState<string | null>(null);

  // Staff Roles State
  const [staffList, setStaffList] = useState<StaffRoleRecord[]>([]);
  const [knownMembers, setKnownMembers] = useState<CommunityPresenceRecord[]>([]);
  const [manualUid, setManualUid] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualRole, setManualRole] = useState<StaffRoleType>('mod');
  const [temaNotes, setTemaNotes] = useState<Record<string, string>>({});
  const [temaBusyUid, setTemaBusyUid] = useState<string | null>(null);

  const temaQueue = useMemo(
    () =>
      publicGrove.filter(
        (item) => item.temaClaimStatus === 'pending' || item.temaClaimStatus === 'donated'
      ),
    [publicGrove]
  );
  const pendingTemaCount = useMemo(
    () => publicGrove.filter((item) => item.temaClaimStatus === 'pending').length,
    [publicGrove]
  );

  useEffect(() => {
    setCategory(initialCategory);
    setSubCategory(CATEGORY_MAP[initialCategory].subCategories[0]);
  }, [initialCategory]);

  useEffect(() => {
    if (initialView === 'moderate' && canMod) setTab('moderate');
    else if (initialView === 'roles' && canViewRoles) setTab('roles');
    else if (initialView === 'submit') setTab('submit');
  }, [initialView, canMod, canViewRoles]);

  useEffect(() => {
    if (!authUser) {
      setMySubmissions([]);
      return;
    }
    return subscribeMySubmissions(authUser.uid, setMySubmissions);
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !canMod) {
      setModSubmissions([]);
      return;
    }
    return subscribeModerationSubmissions(setModSubmissions);
  }, [authUser, canMod]);

  useEffect(() => {
    if (!authUser || !canViewRoles) {
      setStaffList([]);
      return;
    }
    const unsubRoles = subscribeAllStaffRoles(setStaffList);
    const unsubPresence = subscribeCommunityPresence(setKnownMembers);
    return () => {
      unsubRoles();
      unsubPresence();
    };
  }, [authUser, canViewRoles]);

  const pendingModCount = useMemo(
    () => modSubmissions.filter((s) => s.status === 'pending').length,
    [modSubmissions]
  );

  const visibleApproved = useMemo(() => {
    if (filterCategory === 'Tümü') return approvedSubmissions;
    return approvedSubmissions.filter((s) => s.category === filterCategory);
  }, [approvedSubmissions, filterCategory]);

  const visibleModQueue = useMemo(() => {
    if (modFilter === 'pending') {
      return modSubmissions.filter((s) => s.status === 'pending');
    }
    return modSubmissions;
  }, [modSubmissions, modFilter]);

  const staffByUid = useMemo(() => {
    const map = new Map<string, StaffRoleRecord>();
    staffList.forEach((s) => map.set(s.uid, s));
    return map;
  }, [staffList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || submitting) return;
    setFormError(null);

    const chosenSub = customSubCategory.trim() || subCategory;
    setSubmitting(true);
    try {
      await submitContentProposal({
        submitterUid: authUser.uid,
        submitterName: profile.username || authUser.displayName || 'Üye',
        category,
        subCategory: chosenSub,
        submissionType,
        title,
        creatorName,
        duration,
        summary,
        backSummary,
        poster,
        externalUrl,
      });
      setTitle('');
      setCreatorName('');
      setSummary('');
      setBackSummary('');
      setPoster('');
      setExternalUrl('');
      setCustomSubCategory('');
      onNotify('İsteğin gönderildi! Moderatör veya admin onayından sonra sitede yayınlanacak.');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Talep gönderilirken bir hata oluştu.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (
    sub: ContentSubmissionRecord,
    nextStatus: 'approved' | 'rejected'
  ) => {
    setBusyId(sub.submissionId);
    try {
      const note = reviewNotes[sub.submissionId] ?? sub.reviewNote ?? '';
      const isEditing = editingSubId === sub.submissionId;
      await reviewContentSubmission({
        submissionId: sub.submissionId,
        status: nextStatus,
        reviewNote: note,
        ...(isEditing
          ? {
              title: editDraft.title,
              summary: editDraft.summary,
              backSummary: editDraft.backSummary,
            }
          : {}),
      });
      if (isEditing) setEditingSubId(null);
      onNotify(
        nextStatus === 'approved'
          ? `"${sub.title}" onaylandı ve tüm kullanıcılara yayınlandı.`
          : `"${sub.title}" reddedildi.`
      );
    } catch {
      onNotify('İşlem sırasında yetki veya bağlantı hatası oluştu.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSub = async (submissionId: string, label: string) => {
    setBusyId(submissionId);
    try {
      await deleteContentSubmission(submissionId);
      onNotify(`"${label}" silindi.`);
    } catch {
      onNotify('Silme işlemi başarısız oldu.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignRole = async (uid: string, username: string, role: StaffRoleType) => {
    if (!authUser || !isOwner) return;
    const cleanUid = uid.trim();
    if (!cleanUid) {
      onNotify('Lütfen geçerli bir kullanıcı UID gir.');
      return;
    }
    setBusyId(cleanUid);
    try {
      await assignStaffRole({
        targetUid: cleanUid,
        targetUsername: username.trim() || 'Yetkili',
        role,
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || 'Kurucu',
      });
      setManualUid('');
      setManualName('');
      onNotify(`${username || cleanUid} kullanıcısına ${getRoleLabel(role)} yetkisi verildi.`);
    } catch {
      onNotify('Yetki tanımlanamadı. UID bilgisini ve oturumunu kontrol et.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeRole = async (uid: string, username: string) => {
    if (!isOwner) return;
    setBusyId(uid);
    try {
      await revokeStaffRole(uid);
      onNotify(`${username} kullanıcısının yetkisi kaldırıldı.`);
    } catch {
      onNotify('Yetki kaldırılamadı.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Topluluk İstekleri & Yönetim
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Bilinmeyen başyapıtları öner, kendi yazdığın kitap veya müziği paylaş. Mod veya admin
            onayından sonra tüm sitede yayınlanır.
          </p>
        </div>
        {effectiveRole !== 'member' && (
          <div
            className="text-xs font-semibold flex items-center gap-1.5"
            style={{ color: 'var(--accent)' }}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Yetkin: {getRoleLabel(effectiveRole)}</span>
          </div>
        )}
      </div>

      {/* Clean Segmented Tabs */}
      <div
        className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border w-fit max-w-full"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {(
          [
            { id: 'feed', label: `Yayınlananlar (${approvedSubmissions.length})` },
            { id: 'submit', label: 'Eser / İstek Gönder' },
            ...(canMod
              ? [
                  {
                    id: 'moderate' as const,
                    label:
                      pendingModCount > 0
                        ? `Mod & Onay (${pendingModCount})`
                        : 'Mod & Onay',
                  },
                ]
              : []),
            ...(canViewRoles
              ? [
                  { id: 'roles' as const, label: 'Yetkiler' },
                  { id: 'radio' as const, label: 'Müzik / Radyo' },
                  { id: 'rituals' as const, label: 'Ritüel & Sorular' },
                  {
                    id: 'tema' as const,
                    label:
                      pendingTemaCount > 0
                        ? `TEMA Talepleri (${pendingTemaCount})`
                        : 'TEMA Talepleri',
                  },
                ]
              : []),
          ] as { id: InnerTab; label: string }[]
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: active ? 'var(--card-shadow)' : 'none',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PUBLIC APPROVED FEED */}
      {tab === 'feed' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto bosluk-scroll pb-1">
            {(['Tümü', ...CATEGORIES.map((c) => c.name)] as const).map((cat) => {
              const active = filterCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                    color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {visibleApproved.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="font-display text-base font-bold">
                Bu kategoride henüz onaylanmış üye önerisi yok.
              </p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                Kendi yazdığın kitabı, kimsenin bilmediği bir müzisyeni veya gizli kalmış bir
                başyapıtı ilk sen önerebilirsin.
              </p>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <PlusCircle className="w-4 h-4" />
                İlk Öneriyi Gönder
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleApproved.map((item) => {
                const typeLabel = TYPE_META[item.submissionType].label;
                return (
                  <article
                    key={item.submissionId}
                    className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="space-y-2">
                      <div
                        className="flex flex-wrap items-center gap-1.5 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                          {item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.subCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span>{typeLabel}</span>
                      </div>
                      <h3 className="font-display text-lg font-bold leading-snug">
                        {item.title}
                        {item.creatorName ? ` — ${item.creatorName}` : ''}
                      </h3>
                      <p
                        className="text-sm leading-relaxed line-clamp-3"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {item.summary}
                      </p>
                    </div>

                    <div
                      className="pt-3 border-t flex items-center justify-between gap-2 text-xs"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <span className="truncate" style={{ color: 'var(--text-muted)' }}>
                        Paylaşan: {item.submitterName}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        {item.externalUrl && (
                          <a
                            href={item.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium hover:underline"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Kaynak <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewCard(submissionToActivityCard(item));
                            setPreviewFlipped(false);
                          }}
                          className="font-semibold cursor-pointer hover:underline"
                          style={{ color: 'var(--accent)' }}
                        >
                          Kartı Aç
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MEMBER SUBMISSION FORM + MY TRACKER */}
      {tab === 'submit' && (
        <div className="space-y-6">
          {!authUser ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h2 className="font-display text-lg font-bold">Öneri veya Kendi Eserini Gönder</h2>
              <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
                Kitap, müzik, film veya diğer kategorilerde özel istek oluşturmak ve onay durumunu
                takip etmek için Google hesabınla giriş yap.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignIn()}
                className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {authBusy ? 'Bağlanıyor...' : 'Google ile Giriş Yap'}
              </button>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="rounded-2xl border p-5 sm:p-6 space-y-5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {/* Submission Kind */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold">Talep Türü</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(Object.keys(TYPE_META) as SubmissionType[]).map((key) => {
                      const active = submissionType === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSubmissionType(key)}
                          className="text-left p-3 rounded-xl border cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                          }}
                        >
                          <p className="text-xs font-bold">{TYPE_META[key].label}</p>
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {TYPE_META[key].desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Kategori</span>
                    <select
                      value={category}
                      onChange={(e) => {
                        const next = e.target.value as CategoryName;
                        setCategory(next);
                        setSubCategory(CATEGORY_MAP[next].subCategories[0]);
                      }}
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Alt Kategori</span>
                    <select
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {CATEGORY_MAP[category].subCategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Önerilen Süre</span>
                    <select
                      value={duration}
                      onChange={(e) =>
                        setDuration(e.target.value as Exclude<DurationFilter, 'Fark Etmez'>)
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {DURATION_CHOICES.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Eser / Öneri Başlığı *</span>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.SUBMISSION_TITLE_MAX}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Örn: Sessiz Kıyı (Roman) veya bilinmeyen bir parça"
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Yazar / Müzisyen / Üretici</span>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.SUBMISSION_CREATOR_MAX}
                      value={creatorName}
                      onChange={(e) => setCreatorName(e.target.value)}
                      placeholder="Kendi adın veya sanatçının adı"
                      className="w-full min-h-[42px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs">
                  <span className="font-semibold">İstersen Özel Alt Tür</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.SUBCATEGORY_MAX}
                    value={customSubCategory}
                    onChange={(e) => setCustomSubCategory(e.target.value)}
                    placeholder="Boş bırakırsan seçili alt kategori kullanılır"
                    className="w-full min-h-[40px] px-3 rounded-xl border text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="font-semibold">Kısa Özet (Kart Ön Yüzü) *</span>
                  <textarea
                    required
                    rows={2}
                    maxLength={BLUEPRINT_LIMITS.SUBMISSION_SUMMARY_MAX}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Tek-iki cümlede neden özel olduğunu anlat..."
                    className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-y"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="font-semibold">Detaylı Açıklama (Kart Arka Yüzü) *</span>
                  <textarea
                    required
                    rows={4}
                    maxLength={BLUEPRINT_LIMITS.SUBMISSION_BACK_MAX}
                    value={backSummary}
                    onChange={(e) => setBackSummary(e.target.value)}
                    placeholder="Kitabının konusu, şarkının atmosferi veya diğer üyelere tavsiyen..."
                    className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none resize-y"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Kapak Görseli Bağlantısı (Opsiyonel)</span>
                    <input
                      type="url"
                      maxLength={BLUEPRINT_LIMITS.POSTER_MAX}
                      value={poster}
                      onChange={(e) => setPoster(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[40px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold">Eser / Dinleme / Okuma Bağlantısı (Opsiyonel)</span>
                    <input
                      type="url"
                      maxLength={BLUEPRINT_LIMITS.SUBMISSION_LINK_MAX}
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[40px] px-3 rounded-xl border text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>
                </div>

                {formError && (
                  <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Gönderilen talepler moderatör veya admin onayından sonra tüm sitede yayınlanır.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Gönderiliyor...' : 'Onaya Gönder'}
                  </button>
                </div>
              </form>

              {/* My Submitted Requests Tracker */}
              {mySubmissions.length > 0 && (
                <section className="space-y-3">
                  <h2 className="font-display text-lg font-bold">
                    Gönderdiğim İstekler ({mySubmissions.length})
                  </h2>
                  <div className="space-y-2.5">
                    {mySubmissions.map((item) => (
                      <div
                        key={item.submissionId}
                        className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="min-w-0 space-y-1">
                          <div
                            className="flex flex-wrap items-center gap-2 text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <span>{item.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{TYPE_META[item.submissionType].label}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className="font-semibold"
                              style={{
                                color:
                                  item.status === 'approved'
                                    ? 'var(--success)'
                                    : item.status === 'rejected'
                                    ? 'var(--danger)'
                                    : 'var(--accent)',
                              }}
                            >
                              {item.status === 'approved'
                                ? 'Onaylandı'
                                : item.status === 'rejected'
                                ? 'Reddedildi'
                                : 'Onay Bekliyor'}
                            </span>
                          </div>
                          <p className="text-sm font-bold truncate">{item.title}</p>
                          {item.reviewNote && (
                            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                              Yönetici notu: {item.reviewNote}
                            </p>
                          )}
                        </div>
                        {item.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busyId === item.submissionId}
                            onClick={() => void handleDeleteSub(item.submissionId, item.title)}
                            className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            style={{ color: 'var(--danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Geri Çek
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: MODERATION & APPROVAL QUEUE */}
      {tab === 'moderate' && canMod && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Onayladığın içerikler ilgili kategori destesinde ve “Beni Şaşırt” havuzunda tüm
              üyelere anında görünür.
            </p>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'pending', label: `Bekleyenler (${pendingModCount})` },
                  { id: 'all', label: `Tümü (${modSubmissions.length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setModFilter(f.id)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: modFilter === f.id ? 'var(--accent)' : 'var(--bg-surface)',
                    borderColor: modFilter === f.id ? 'var(--accent)' : 'var(--border-hairline)',
                    color: modFilter === f.id ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {visibleModQueue.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              İncelenecek talep bulunmuyor.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleModQueue.map((item) => {
                const isEditing = editingSubId === item.submissionId;
                return (
                  <div
                    key={item.submissionId}
                    className="rounded-2xl border p-5 space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor:
                        item.status === 'pending' ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span style={{ color: 'var(--text-muted)' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {item.submitterName}
                        </strong>{' '}
                        · {item.category} / {item.subCategory} ·{' '}
                        {TYPE_META[item.submissionType].label}
                      </span>
                      <span
                        className="font-semibold"
                        style={{
                          color:
                            item.status === 'approved'
                              ? 'var(--success)'
                              : item.status === 'rejected'
                              ? 'var(--danger)'
                              : 'var(--accent)',
                        }}
                      >
                        {item.status === 'approved'
                          ? 'Yayında'
                          : item.status === 'rejected'
                          ? 'Reddedildi'
                          : 'Bekliyor'}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={editDraft.title}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, title: e.target.value }))
                          }
                          className="w-full min-h-[38px] px-3 rounded-lg border text-sm font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                        <textarea
                          rows={2}
                          value={editDraft.summary}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, summary: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                        <textarea
                          rows={3}
                          value={editDraft.backSummary}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, backSummary: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <h3 className="font-display text-base font-bold">
                          {item.title}
                          {item.creatorName ? ` — ${item.creatorName}` : ''}
                        </h3>
                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                          {item.summary}
                        </p>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                          {item.backSummary}
                        </p>
                        {item.externalUrl && (
                          <a
                            href={item.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            Dış Kaynağı İncele <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}

                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.SUBMISSION_REVIEW_NOTE_MAX}
                      value={reviewNotes[item.submissionId] ?? item.reviewNote}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({
                          ...prev,
                          [item.submissionId]: e.target.value,
                        }))
                      }
                      placeholder="Üyeye gösterilecek inceleme notu (opsiyonel)..."
                      className="w-full min-h-[36px] px-3 rounded-lg border text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingSubId(null);
                          } else {
                            setEditingSubId(item.submissionId);
                            setEditDraft({
                              title: item.title,
                              summary: item.summary,
                              backSummary: item.backSummary,
                            });
                          }
                        }}
                        className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {isEditing ? 'Düzenlemeyi İptal Et' : 'Yayınlamadan Önce Düzenle'}
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.submissionId}
                          onClick={() => void handleReview(item, 'approved')}
                          className="min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Onayla & Yayınla
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.submissionId}
                          onClick={() => void handleReview(item, 'rejected')}
                          className="min-h-[36px] px-3.5 rounded-lg border text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--danger)',
                          }}
                        >
                          Reddet
                        </button>
                        <button
                          type="button"
                          aria-label="Talebi sil"
                          disabled={busyId === item.submissionId}
                          onClick={() => void handleDeleteSub(item.submissionId, item.title)}
                          className="min-h-[36px] min-w-[36px] rounded-lg border inline-flex items-center justify-center cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ROLE MANAGEMENT (OWNER GRANTS/REVOKES MOD & ADMIN) */}
      {tab === 'roles' && canViewRoles && (
        <div className="space-y-6">
          <div
            className="rounded-2xl border p-5 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display text-lg font-bold">Moderatör & Admin Yetki Yönetimi</h2>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <strong>Moderatör</strong>: Ana sayfada canlı “Düzenle” modunu kullanabilir, gelen
              kitap/müzik taleplerini onaylayabilir ve global sohbette moderasyon yapabilir.{' '}
              <strong>Admin</strong>: Bunlara ek olarak yetkili kadrosunu ve destek kutusunu
              görüntüleyebilir. Yeni yetki atama veya kaldırma sadece Kurucu tarafından yapılabilir.
            </p>
          </div>

          {/* Manual Grant Form (Owner only) */}
          {isOwner && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAssignRole(manualUid, manualName, manualRole);
              }}
              className="rounded-2xl border p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h3 className="text-sm font-bold">UID ile Doğrudan Yetki Ver</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={manualUid}
                  onChange={(e) => setManualUid(e.target.value)}
                  placeholder="Kullanıcı UID"
                  className="min-h-[40px] px-3 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.USERNAME_MAX}
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Görünen Ad"
                  className="min-h-[40px] px-3 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
                <div className="flex gap-2">
                  <select
                    value={manualRole}
                    onChange={(e) => setManualRole(e.target.value as StaffRoleType)}
                    className="flex-1 min-h-[40px] px-2.5 rounded-xl border text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <option value="mod">Moderatör</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busyId === manualUid.trim()}
                    className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Ata
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Active Staff List */}
          <section className="space-y-2.5">
            <h3 className="font-display text-base font-bold">
              Aktif Yetkili Kadrosu ({staffList.length})
            </h3>
            {staffList.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Henüz atanmış moderatör veya admin yok.
              </p>
            ) : (
              <div className="space-y-2">
                {staffList.map((s) => (
                  <div
                    key={s.uid}
                    className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">
                        {s.username}{' '}
                        <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                          · {s.role === 'admin' ? 'Admin' : 'Moderatör'}
                        </span>
                      </p>
                      <p className="text-[11px] font-mono-num truncate" style={{ color: 'var(--text-muted)' }}>
                        UID: {s.uid}
                      </p>
                    </div>
                    {isOwner && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === s.uid}
                          onClick={() =>
                            void handleAssignRole(
                              s.uid,
                              s.username,
                              s.role === 'admin' ? 'mod' : 'admin'
                            )
                          }
                          className="min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          {s.role === 'admin' ? 'Mod Yap' : 'Admin Yap'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === s.uid}
                          onClick={() => void handleRevokeRole(s.uid, s.username)}
                          className="min-h-[34px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--danger)',
                          }}
                        >
                          <UserMinus className="w-3.5 h-3.5" /> Kaldır
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Quick Pick from Known Community Members (Owner only) */}
          {isOwner && knownMembers.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="font-display text-base font-bold">Sohbetteki Üyelerden Hızlı Seç</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {knownMembers
                  .filter((m) => m.uid !== authUser?.uid && !staffByUid.has(m.uid))
                  .map((m) => (
                    <div
                      key={m.uid}
                      className="rounded-xl border p-3 flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{m.username}</p>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          Sv.{m.level}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === m.uid}
                          onClick={() => void handleAssignRole(m.uid, m.username, 'mod')}
                          className="min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }}
                        >
                          + Mod
                        </button>
                        <button
                          type="button"
                          disabled={busyId === m.uid}
                          onClick={() => void handleAssignRole(m.uid, m.username, 'admin')}
                          className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          + Admin
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 5: ADMIN-ONLY MUSIC / LO-FI RADIO MANAGEMENT */}
      {tab === 'radio' && canViewRoles && (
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

      {/* TAB 5B: ADMIN-ONLY RITUAL & DAILY GUESS QUESTIONS */}
      {tab === 'rituals' && canViewRoles && authUser && (
        <RitualsAdminSection
          adminUid={authUser.uid}
          campfireQuestions={campfireQuestions}
          dailyGuessQuestions={dailyGuessQuestions}
          onNotify={onNotify}
        />
      )}

      {/* TAB 6: ADMIN-ONLY TEMA VAKFI SAPLING CLAIM QUEUE */}
      {tab === 'tema' && canViewRoles && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold inline-flex items-center gap-2">
              <TreePine className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <span>TEMA Vakfı Fidan Bağış Talepleri</span>
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              365 gün ve %100 büyüme şartını tamamlayıp fidan talebi oluşturan kullanıcılar burada
              listelenir. Bağış tamamlandığında sertifika bilgisini ekleyip onaylayabilirsin.
            </p>
          </div>

          {temaQueue.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="font-display text-base font-bold">Bekleyen fidan talebi yok</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Bir kullanıcı 1 yıllık yolculuğunu tamamladığında talebi otomatik olarak burada
                görünür.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {temaQueue.map((item) => {
                const sp = GROVE_SPECIES_MAP[item.speciesId];
                const noteVal = temaNotes[item.uid] ?? item.temaClaimNote ?? '';
                const isDonated = item.temaClaimStatus === 'donated';
                return (
                  <div
                    key={item.uid}
                    className="rounded-2xl border p-5 space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: isDonated ? 'var(--border-hairline)' : 'var(--accent)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold">
                          {item.ownerName} · {item.nickname || sp.name}
                        </p>
                        <p className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {sp.name} · %{item.progressPercent} · {item.totalXp} XP · {item.streakDays} gün seri
                        </p>
                      </div>
                      <span
                        className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                        style={{
                          backgroundColor: isDonated ? 'var(--accent)' : 'var(--accent-soft)',
                          color: isDonated ? 'var(--accent-contrast)' : 'var(--accent)',
                        }}
                      >
                        {isDonated ? 'Bağış Tamamlandı' : 'Onay Bekliyor'}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={240}
                        value={noteVal}
                        onChange={(e) =>
                          setTemaNotes((prev) => ({ ...prev, [item.uid]: e.target.value }))
                        }
                        placeholder="TEMA sertifika no veya bağış notu (isteğe bağlı)"
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      {onAdminUpdateTemaClaim && (
                        <button
                          type="button"
                          disabled={temaBusyUid === item.uid}
                          onClick={async () => {
                            setTemaBusyUid(item.uid);
                            try {
                              await onAdminUpdateTemaClaim({
                                targetUid: item.uid,
                                status: 'donated',
                                note: noteVal,
                              });
                              onNotify(`${item.ownerName} için TEMA bağışı onaylandı.`);
                            } finally {
                              setTemaBusyUid(null);
                            }
                          }}
                          className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isDonated ? 'Notu Güncelle' : 'Bağışlandı Olarak İşaretle'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Flip Card Preview Modal for Approved Community Items */}
      {previewCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 10, 14, 0.72)' }}
          onClick={() => setPreviewCard(null)}
        >
          <div className="w-full max-w-xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white px-1">
              <span className="font-display text-sm font-bold">
                Topluluk Seçkisi · {previewCard.category}
              </span>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setPreviewCard(null)}
                className="w-9 h-9 rounded-full bg-white/15 inline-flex items-center justify-center cursor-pointer hover:bg-white/25"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FlipCard
              card={previewCard}
              isFlipped={previewFlipped}
              onToggleFlip={() => setPreviewFlipped((f) => !f)}
              savedRecord={savedCards[previewCard.id]}
              onToggleFavorite={onToggleFavorite}
              onCompleteCard={onCompleteCard}
            />
          </div>
        </div>
      )}
    </div>
  );
};
