import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  CARD_OVERRIDE_LIMITS,
  DEFAULT_SITE_CONFIG,
  SITE_CONFIG_LIMITS,
  THEME_OPTIONS,
  clampChatClearMinutes,
  sanitizeId,
  type ActivityCard,
  type CardOverrideRecord,
  type CategoryName,
  type EffectiveRole,
  type SiteConfigData,
  type StaffRoleRecord,
  type StaffRoleType,
  type ThemeName,
} from '../types/bosluk';

const STAFF_COL = 'staffRoles';
const CONFIG_COL = 'siteConfig';
const GLOBAL_CONFIG_DOC = 'global';
const CARD_OVERRIDES_COL = 'cardOverrides';

const VALID_CATEGORIES: CategoryName[] = [
  'Kitap',
  'Film',
  'Dizi',
  'Satranç',
  'Yemek',
  'Spor',
  'Sudoku',
  'Örgü',
  'Anime & Manga',
  'Müzik',
];

function toMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return 0;
}

export function isSuperAdminUser(user: User | null): boolean {
  return Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export function getEffectiveRole(
  user: User | null,
  delegatedRole: StaffRoleType | null
): EffectiveRole {
  if (isSuperAdminUser(user)) return 'owner';
  if (delegatedRole === 'admin') return 'admin';
  if (delegatedRole === 'mod') return 'mod';
  return 'member';
}

export function canModerateRole(role: EffectiveRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'mod';
}

export function canViewStaffListRole(role: EffectiveRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function getRoleLabel(role: EffectiveRole): string {
  if (role === 'owner') return 'Kurucu';
  if (role === 'admin') return 'Admin';
  if (role === 'mod') return 'Moderatör';
  return 'Üye';
}

// ==========================================
// DELEGATED STAFF ROLES (/staffRoles/{uid})
// ==========================================

export function subscribeMyStaffRole(
  uid: string,
  onRole: (role: StaffRoleType | null) => void
): Unsubscribe {
  const safeUid = sanitizeId(uid);
  return onSnapshot(
    doc(db, STAFF_COL, safeUid),
    (snap) => {
      if (!snap.exists()) {
        onRole(null);
        return;
      }
      const raw = snap.data().role;
      onRole(raw === 'admin' || raw === 'mod' ? raw : null);
    },
    () => {
      onRole(null);
    }
  );
}

export function subscribeAllStaffRoles(
  onRoles: (items: StaffRoleRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, STAFF_COL), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: StaffRoleRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          const role: StaffRoleType = data.role === 'admin' ? 'admin' : 'mod';
          return {
            uid: String(data.uid || d.id),
            username: String(data.username || 'Yetkili'),
            role,
            assignedByUid: String(data.assignedByUid || ''),
            assignedByName: String(data.assignedByName || 'Kurucu'),
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
          return a.username.localeCompare(b.username, 'tr');
        });
      onRoles(items);
    },
    (error) => {
      if (onError) onError(error instanceof Error ? error : new Error(String(error)));
      try {
        handleFirestoreError(error, OperationType.LIST, STAFF_COL);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function assignStaffRole(params: {
  targetUid: string;
  targetUsername: string;
  role: StaffRoleType;
  actorUid: string;
  actorName: string;
  existingCreatedAt?: Timestamp;
}): Promise<void> {
  const safeTarget = sanitizeId(params.targetUid.trim());
  const safeActor = sanitizeId(params.actorUid.trim());
  const cleanName = (params.targetUsername.trim() || 'Yetkili').slice(
    0,
    BLUEPRINT_LIMITS.USERNAME_MAX
  );
  const cleanActorName = (params.actorName.trim() || 'Kurucu').slice(
    0,
    BLUEPRINT_LIMITS.USERNAME_MAX
  );
  const path = `${STAFF_COL}/${safeTarget}`;

  try {
    await setDoc(doc(db, STAFF_COL, safeTarget), {
      uid: safeTarget,
      username: cleanName,
      role: params.role,
      assignedByUid: safeActor,
      assignedByName: cleanActorName,
      createdAt: params.existingCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeStaffRole(targetUid: string): Promise<void> {
  const safeTarget = sanitizeId(targetUid.trim());
  const path = `${STAFF_COL}/${safeTarget}`;
  try {
    await deleteDoc(doc(db, STAFF_COL, safeTarget));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// GLOBAL LIVE SITE CONFIG (/siteConfig/global)
// ==========================================

function sanitizeCategoryTaglines(
  raw: unknown
): Partial<Record<CategoryName, string>> {
  const out: Partial<Record<CategoryName, string>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const cat of VALID_CATEGORIES) {
    const val = obj[cat];
    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, SITE_CONFIG_LIMITS.TAGLINE_MAX);
      if (trimmed.length > 0) {
        out[cat] = trimmed;
      }
    }
  }
  return out;
}

function normalizeDefaultTheme(raw: unknown): ThemeName {
  if (typeof raw === 'string' && THEME_OPTIONS.some((t) => t.name === raw)) {
    return raw as ThemeName;
  }
  return 'Cozy Lo-Fi';
}

function normalizeAnnouncementTypo(raw: string): string {
  return raw
    .replace(/\bAsgeri\s+ücret/g, 'Asgari ücret')
    .replace(/\basgeri\s+ücret/g, 'asgari ücret')
    .replace(/\bASGERİ\s+ÜCRET/g, 'ASGARİ ÜCRET');
}

export function subscribeGlobalSiteConfig(
  onConfig: (config: SiteConfigData) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, CONFIG_COL, GLOBAL_CONFIG_DOC),
    (snap) => {
      if (!snap.exists()) {
        onConfig({ ...DEFAULT_SITE_CONFIG });
        return;
      }
      const data = snap.data();
      onConfig({
        configId: 'global',
        siteTitle:
          typeof data.siteTitle === 'string' && data.siteTitle.trim()
            ? data.siteTitle.trim()
            : DEFAULT_SITE_CONFIG.siteTitle,
        heroTitle:
          typeof data.heroTitle === 'string' && data.heroTitle.trim()
            ? data.heroTitle.trim()
            : DEFAULT_SITE_CONFIG.heroTitle,
        heroSubtitle:
          typeof data.heroSubtitle === 'string' && data.heroSubtitle.trim()
            ? data.heroSubtitle.trim()
            : DEFAULT_SITE_CONFIG.heroSubtitle,
        announcementText:
          typeof data.announcementText === 'string'
            ? normalizeAnnouncementTypo(data.announcementText.trim())
            : '',
        announcementEnabled: Boolean(data.announcementEnabled),
        categoryTaglines: sanitizeCategoryTaglines(data.categoryTaglines),
        footerText:
          typeof data.footerText === 'string' && data.footerText.trim()
            ? data.footerText.trim()
            : DEFAULT_SITE_CONFIG.footerText,
        chatClearMinutes: clampChatClearMinutes(data.chatClearMinutes),
        defaultTheme: normalizeDefaultTheme(data.defaultTheme),
        updatedByUid: String(data.updatedByUid || ''),
        updatedByName: String(data.updatedByName || ''),
        updatedAtMs: toMillis(data.updatedAt),
      });
    },
    () => {
      onConfig({ ...DEFAULT_SITE_CONFIG });
    }
  );
}

export async function saveGlobalSiteConfig(params: {
  siteTitle: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementText: string;
  announcementEnabled: boolean;
  categoryTaglines: Partial<Record<CategoryName, string>>;
  footerText: string;
  chatClearMinutes?: number;
  defaultTheme?: ThemeName;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const path = `${CONFIG_COL}/${GLOBAL_CONFIG_DOC}`;
  const cleanPayload = {
    configId: 'global',
    siteTitle: (params.siteTitle.trim() || DEFAULT_SITE_CONFIG.siteTitle).slice(
      0,
      SITE_CONFIG_LIMITS.SITE_TITLE_MAX
    ),
    heroTitle: (params.heroTitle.trim() || DEFAULT_SITE_CONFIG.heroTitle).slice(
      0,
      SITE_CONFIG_LIMITS.HERO_TITLE_MAX
    ),
    heroSubtitle: (params.heroSubtitle.trim() || DEFAULT_SITE_CONFIG.heroSubtitle).slice(
      0,
      SITE_CONFIG_LIMITS.HERO_SUBTITLE_MAX
    ),
    announcementText: normalizeAnnouncementTypo(params.announcementText.trim()).slice(
      0,
      SITE_CONFIG_LIMITS.ANNOUNCEMENT_MAX
    ),
    announcementEnabled: Boolean(params.announcementEnabled),
    categoryTaglines: sanitizeCategoryTaglines(params.categoryTaglines),
    footerText: (params.footerText.trim() || DEFAULT_SITE_CONFIG.footerText).slice(
      0,
      SITE_CONFIG_LIMITS.FOOTER_MAX
    ),
    chatClearMinutes: clampChatClearMinutes(params.chatClearMinutes),
    defaultTheme: normalizeDefaultTheme(params.defaultTheme),
    updatedByUid: sanitizeId(params.actorUid),
    updatedByName: (params.actorName.trim() || 'Yetkili').slice(
      0,
      BLUEPRINT_LIMITS.USERNAME_MAX
    ),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, CONFIG_COL, GLOBAL_CONFIG_DOC), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// GLOBAL CARD OVERRIDES & HIDES (/cardOverrides/{cardId})
// ==========================================

const VALID_DURATIONS = new Set<string>([
  '15-30 Dakika',
  '30-45 Dakika',
  '1-2 Saat',
  'Tüm Gün!',
]);

function safeHttpsOrEmpty(raw: string, maxLen: number): string {
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  return /^https:\/\/[^\s]+$/i.test(trimmed) ? trimmed : '';
}

export function subscribeCardOverrides(
  onOverrides: (map: Record<string, CardOverrideRecord>) => void
): Unsubscribe {
  const q = query(collection(db, CARD_OVERRIDES_COL), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, CardOverrideRecord> = {};
      for (const d of snap.docs) {
        const data = d.data();
        const cat = VALID_CATEGORIES.includes(data.category as CategoryName)
          ? (data.category as CategoryName)
          : 'Kitap';
        const cid = String(data.cardId || d.id);
        map[cid] = {
          cardId: cid,
          category: cat,
          subCategory: String(data.subCategory || ''),
          hidden: Boolean(data.hidden),
          title: String(data.title || ''),
          summary: String(data.summary || ''),
          backSummary: String(data.backSummary || ''),
          duration: String(data.duration || ''),
          metaNote: String(data.metaNote || ''),
          poster: String(data.poster || ''),
          updatedByUid: String(data.updatedByUid || ''),
          updatedByName: String(data.updatedByName || ''),
          updatedAtMs: toMillis(data.updatedAt),
        };
      }
      onOverrides(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CARD_OVERRIDES_COL);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function applyCardOverride(
  card: ActivityCard,
  override?: CardOverrideRecord
): ActivityCard {
  if (!override) return card;
  const nextDuration =
    override.duration && VALID_DURATIONS.has(override.duration)
      ? (override.duration as ActivityCard['duration'])
      : card.duration;
  return {
    ...card,
    title: override.title || card.title,
    summary: override.summary || card.summary,
    backSummary: override.backSummary || card.backSummary,
    subCategory: override.subCategory || card.subCategory,
    duration: nextDuration,
    metaNote: override.metaNote || card.metaNote,
    poster: override.poster || card.poster,
  };
}

export async function saveCardOverride(params: {
  cardId: string;
  category: CategoryName;
  subCategory?: string;
  hidden: boolean;
  title?: string;
  summary?: string;
  backSummary?: string;
  duration?: string;
  metaNote?: string;
  poster?: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const safeCardId = sanitizeId(params.cardId);
  const path = `${CARD_OVERRIDES_COL}/${safeCardId}`;
  const durRaw = (params.duration || '').trim();
  const cleanDuration = VALID_DURATIONS.has(durRaw) ? durRaw : '';

  const payload = {
    cardId: safeCardId,
    category: VALID_CATEGORIES.includes(params.category) ? params.category : 'Kitap',
    subCategory: (params.subCategory || '').trim().slice(0, CARD_OVERRIDE_LIMITS.SUB_MAX),
    hidden: Boolean(params.hidden),
    title: (params.title || '').trim().slice(0, CARD_OVERRIDE_LIMITS.TITLE_MAX),
    summary: (params.summary || '').trim().slice(0, CARD_OVERRIDE_LIMITS.SUMMARY_MAX),
    backSummary: (params.backSummary || '').trim().slice(0, CARD_OVERRIDE_LIMITS.BACK_SUMMARY_MAX),
    duration: cleanDuration,
    metaNote: (params.metaNote || '').trim().slice(0, CARD_OVERRIDE_LIMITS.META_NOTE_MAX),
    poster: safeHttpsOrEmpty(params.poster || '', CARD_OVERRIDE_LIMITS.POSTER_MAX),
    updatedByUid: sanitizeId(params.actorUid),
    updatedByName: (params.actorName.trim() || 'Yetkili').slice(
      0,
      BLUEPRINT_LIMITS.USERNAME_MAX
    ),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, CARD_OVERRIDES_COL, safeCardId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCardOverride(cardId: string): Promise<void> {
  const safeCardId = sanitizeId(cardId);
  const path = `${CARD_OVERRIDES_COL}/${safeCardId}`;
  try {
    await deleteDoc(doc(db, CARD_OVERRIDES_COL, safeCardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
