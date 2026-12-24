import {
  BLUEPRINT_LIMITS,
  sanitizeId,
  type ActivityCard,
} from '../types/bosluk';

export function buildSanitizedCardPayload(
  uid: string,
  card: ActivityCard,
  isFavorite: boolean,
  isCompleted: boolean,
  completedAt: string
) {
  const safeUid = sanitizeId(uid);
  const safeCardId = sanitizeId(card.id);
  return {
    ownerId: safeUid,
    cardId: safeCardId,
    category: card.category,
    subCategory: card.subCategory.trim().slice(0, BLUEPRINT_LIMITS.SUBCATEGORY_MAX) || 'Genel',
    title: card.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX) || 'Aktivite Kartı',
    duration: card.duration.trim().slice(0, BLUEPRINT_LIMITS.DURATION_MAX) || '30-45 Dakika',
    summary: card.summary.trim().slice(0, BLUEPRINT_LIMITS.SUMMARY_MAX),
    backSummary: card.backSummary.trim().slice(0, BLUEPRINT_LIMITS.BACK_SUMMARY_MAX),
    poster: (card.poster || '').trim().slice(0, BLUEPRINT_LIMITS.POSTER_MAX),
    isFavorite,
    isCompleted,
    completedAt: completedAt.slice(0, 40),
  };
}
