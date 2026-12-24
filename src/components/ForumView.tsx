import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  LogIn,
  MessageSquareText,
  Pin,
  Plus,
  Search,
  Send,
  ThumbsUp,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  canClaimForumDailyXp,
  createForumReply,
  createForumTopic,
  deleteForumReply,
  deleteForumTopic,
  markForumDailyXpClaimed,
  subscribeForumReplies,
  subscribeForumTopics,
  thankForumReply,
  thankForumTopic,
  toggleForumTopicLock,
  toggleForumTopicPin,
} from '../services/forumService';
import {
  FORUM_CATEGORIES,
  FORUM_LIMITS,
  type ForumCategory,
  type ForumReplyRecord,
  type ForumTopicRecord,
} from '../types/bosluk';

interface ForumViewProps {
  authUser: User | null;
  isAdmin: boolean;
  authorName: string;
  authorLevel: number;
  authorTreeLabel: string;
  dateKey: string;
  onSignIn: () => Promise<void>;
  authBusy?: boolean;
  onNotify: (msg: string) => void;
  onDailyParticipation: (label: string) => Promise<void> | void;
}

function formatForumTime(ms: number): string {
  if (!ms) return 'Az önce';
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'Az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} sa önce`;
  const d = new Date(ms);
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatSignature(level: number, authorName: string, treeLabel: string): string {
  const cleanTree = treeLabel.trim();
  return cleanTree
    ? `Seviye ${level} · ${authorName} / ${cleanTree}`
    : `Seviye ${level} · ${authorName}`;
}

export const ForumView: React.FC<ForumViewProps> = ({
  authUser,
  isAdmin,
  authorName,
  authorLevel,
  authorTreeLabel,
  dateKey,
  onSignIn,
  authBusy = false,
  onNotify,
  onDailyParticipation,
}) => {
  const [topics, setTopics] = useState<ForumTopicRecord[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<'Tümü' | ForumCategory>('Tümü');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [replies, setReplies] = useState<ForumReplyRecord[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);

  const [newTopicOpen, setNewTopicOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ForumCategory>('Serbest Sohbet');
  const [newBody, setNewBody] = useState('');
  const [creatingTopic, setCreatingTopic] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [confirmDeleteTopicId, setConfirmDeleteTopicId] = useState<string | null>(null);
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);

  useEffect(() => {
    setLoadingTopics(true);
    const unsub = subscribeForumTopics(
      (items) => {
        setTopics(items);
        setLoadingTopics(false);
      },
      () => {
        setLoadingTopics(false);
        onNotify('Forum konuları yüklenirken bağlantı sorunu oluştu.');
      }
    );
    return () => unsub();
  }, [onNotify]);

  useEffect(() => {
    if (!activeTopicId) {
      setReplies([]);
      return;
    }
    setLoadingReplies(true);
    const unsub = subscribeForumReplies(
      activeTopicId,
      (items) => {
        setReplies(items);
        setLoadingReplies(false);
      },
      () => {
        setLoadingReplies(false);
        onNotify('Yanıtlar yüklenemedi.');
      }
    );
    return () => unsub();
  }, [activeTopicId, onNotify]);

  const activeTopic = useMemo(
    () => topics.find((t) => t.topicId === activeTopicId) ?? null,
    [topics, activeTopicId]
  );

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return topics.filter((t) => {
      if (selectedCategory !== 'Tümü' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        t.title.toLocaleLowerCase('tr-TR').includes(q) ||
        t.authorName.toLocaleLowerCase('tr-TR').includes(q) ||
        t.body.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [topics, selectedCategory, searchQuery]);

  const maybeAwardDailyXp = async (label: string) => {
    if (!authUser) return;
    if (!canClaimForumDailyXp(authUser.uid, dateKey)) return;
    markForumDailyXpClaimed(authUser.uid, dateKey);
    await onDailyParticipation(label);
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      onNotify('Konu açmak için önce Google ile giriş yapmalısın.');
      return;
    }
    if (newTitle.trim().length < FORUM_LIMITS.TITLE_MIN) {
      onNotify(`Konu başlığı en az ${FORUM_LIMITS.TITLE_MIN} karakter olmalı.`);
      return;
    }
    if (newBody.trim().length < FORUM_LIMITS.BODY_MIN) {
      onNotify(`Mesaj içeriği en az ${FORUM_LIMITS.BODY_MIN} karakter olmalı.`);
      return;
    }
    setCreatingTopic(true);
    try {
      const id = await createForumTopic({
        title: newTitle,
        category: newCategory,
        body: newBody,
        authorId: authUser.uid,
        authorName,
        authorLevel,
        authorTreeLabel,
      });
      setNewTitle('');
      setNewBody('');
      setNewTopicOpen(false);
      setActiveTopicId(id);
      onNotify('Konu açıldı.');
      await maybeAwardDailyXp('Forum’da günün ilk konusu');
    } catch {
      onNotify('Konu açılırken bir hata oluştu. Lütfen tekrar dene.');
    } finally {
      setCreatingTopic(false);
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTopic) return;
    if (!authUser) {
      onNotify('Yanıt yazmak için giriş yapmalısın.');
      return;
    }
    if (activeTopic.isLocked) {
      onNotify('Bu konu kilitli.');
      return;
    }
    if (replyText.trim().length < FORUM_LIMITS.REPLY_MIN) {
      onNotify('Lütfen en az 2 karakterlik bir yanıt yaz.');
      return;
    }
    setSendingReply(true);
    try {
      await createForumReply({
        topicId: activeTopic.topicId,
        body: replyText,
        authorId: authUser.uid,
        authorName,
        authorLevel,
        authorTreeLabel,
      });
      setReplyText('');
      onNotify('Yanıtın gönderildi.');
      await maybeAwardDailyXp('Forum’da günün ilk yanıtı');
    } catch {
      onNotify('Yanıt gönderilemedi.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleThankTopic = async () => {
    if (!activeTopic || !authUser) {
      onNotify('Teşekkür etmek için giriş yapmalısın.');
      return;
    }
    if (activeTopic.thankedBy.includes(authUser.uid)) return;
    setBusyActionId(`thank_topic_${activeTopic.topicId}`);
    try {
      await thankForumTopic(activeTopic.topicId, authUser.uid);
    } catch {
      onNotify('İşlem şu an tamamlanamadı.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleThankReply = async (reply: ForumReplyRecord) => {
    if (!activeTopic || !authUser) {
      onNotify('Teşekkür etmek için giriş yapmalısın.');
      return;
    }
    if (reply.thankedBy.includes(authUser.uid)) return;
    setBusyActionId(`thank_reply_${reply.replyId}`);
    try {
      await thankForumReply(activeTopic.topicId, reply.replyId, authUser.uid);
    } catch {
      onNotify('İşlem şu an tamamlanamadı.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleTogglePin = async () => {
    if (!activeTopic || !isAdmin) return;
    try {
      await toggleForumTopicPin(activeTopic.topicId, !activeTopic.isPinned);
      onNotify(activeTopic.isPinned ? 'Konu sabitlemesi kaldırıldı.' : 'Konu üst sıraya sabitlendi.');
    } catch {
      onNotify('Sabitleme değiştirilemedi.');
    }
  };

  const handleToggleLock = async () => {
    if (!activeTopic || !isAdmin) return;
    try {
      await toggleForumTopicLock(activeTopic.topicId, !activeTopic.isLocked);
      onNotify(activeTopic.isLocked ? 'Konu kilidi açıldı.' : 'Konu yeni yanıtlara kilitlendi.');
    } catch {
      onNotify('Kilit durumu değiştirilemedi.');
    }
  };

  const handleDeleteTopic = async () => {
    if (!activeTopic || !isAdmin) return;
    try {
      await deleteForumTopic(activeTopic.topicId);
      setConfirmDeleteTopicId(null);
      setActiveTopicId(null);
      onNotify('Konu silindi.');
    } catch {
      onNotify('Konu silinemedi.');
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (!activeTopic || !isAdmin) return;
    try {
      await deleteForumReply(activeTopic.topicId, replyId);
      setConfirmDeleteReplyId(null);
      onNotify('Yanıt silindi.');
    } catch {
      onNotify('Yanıt silinemedi.');
    }
  };

  // ==========================================
  // Topic Detail View (Classic Thread Layout)
  // ==========================================
  if (activeTopic) {
    const topicThanked = Boolean(authUser && activeTopic.thankedBy.includes(authUser.uid));
    return (
      <div className="space-y-4 pb-8">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveTopicId(null);
              setConfirmDeleteTopicId(null);
              setConfirmDeleteReplyId(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            Forum Konularına Dön
          </button>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleTogglePin()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: activeTopic.isPinned ? 'var(--accent)' : 'var(--border-hairline)',
                  backgroundColor: activeTopic.isPinned ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: activeTopic.isPinned ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <Pin className="w-3 h-3" />
                {activeTopic.isPinned ? 'Sabitlemeyi Kaldır' : 'Sabitle'}
              </button>
              <button
                type="button"
                onClick={() => void handleToggleLock()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: activeTopic.isLocked ? 'var(--accent)' : 'var(--border-hairline)',
                  backgroundColor: activeTopic.isLocked ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: activeTopic.isLocked ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {activeTopic.isLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {activeTopic.isLocked ? 'Kilidi Aç' : 'Kilitle'}
              </button>
              {confirmDeleteTopicId === activeTopic.topicId ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleDeleteTopic()}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer bg-rose-600 text-white"
                  >
                    Onayla Sil
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTopicId(null)}
                    className="px-2 py-1.5 rounded-lg border text-[11px] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                  >
                    Vazgeç
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTopicId(activeTopic.topicId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer text-rose-400"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <Trash2 className="w-3 h-3" />
                  Sil
                </button>
              )}
            </div>
          )}
        </div>

        {/* Classic Thread Header */}
        <div
          className="border-y px-4 py-3.5"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1" style={{ color: 'var(--accent)' }}>
            <span className="font-semibold">{activeTopic.category}</span>
            {activeTopic.isPinned && (
              <span className="inline-flex items-center gap-0.5 font-semibold">
                <Pin className="w-3 h-3" /> Sabit
              </span>
            )}
            {activeTopic.isLocked && (
              <span className="inline-flex items-center gap-0.5 font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Lock className="w-3 h-3" /> Kilitli
              </span>
            )}
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {activeTopic.title}
          </h1>
          <div className="text-[11px] mt-1 font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {activeTopic.authorName} tarafından · {formatForumTime(activeTopic.createdAtMs)} · {activeTopic.replyCount} yanıt
          </div>
        </div>

        {/* Opening Post (#1) */}
        <div
          className="border rounded-xl overflow-hidden grid sm:grid-cols-[150px_1fr]"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div
            className="px-4 py-3 sm:py-4 border-b sm:border-b-0 sm:border-r flex sm:flex-col items-center sm:items-start gap-2.5 sm:gap-1"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div
              className="w-9 h-9 rounded-lg font-display text-sm font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {(activeTopic.authorName || 'G').slice(0, 1).toLocaleUpperCase('tr-TR')}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {activeTopic.authorName}
              </div>
              <div className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                Seviye {activeTopic.authorLevel}
              </div>
              {activeTopic.authorTreeLabel && (
                <div className="text-[10px] truncate" style={{ color: 'var(--accent)' }}>
                  {activeTopic.authorTreeLabel}
                </div>
              )}
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-4">
            <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {activeTopic.body}
            </p>
            <div
              className="pt-2.5 border-t border-dashed flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span className="text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
                — {formatSignature(activeTopic.authorLevel, activeTopic.authorName, activeTopic.authorTreeLabel)}
              </span>
              <button
                type="button"
                disabled={topicThanked || busyActionId === `thank_topic_${activeTopic.topicId}`}
                onClick={() => void handleThankTopic()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-default transition-colors"
                style={{
                  borderColor: topicThanked ? 'var(--accent)' : 'var(--border-hairline)',
                  backgroundColor: topicThanked ? 'var(--accent-soft)' : 'transparent',
                  color: topicThanked ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <ThumbsUp className="w-3 h-3" />
                {topicThanked ? 'Teşekkür Edildi' : '+1 / Teşekkürler'} ({activeTopic.thanksCount})
              </button>
            </div>
          </div>
        </div>

        {/* Replies */}
        {loadingReplies ? (
          <p className="text-xs px-2 py-4" style={{ color: 'var(--text-muted)' }}>
            Yanıtlar yükleniyor...
          </p>
        ) : (
          <div className="space-y-2.5">
            {replies.map((reply, idx) => {
              const thanked = Boolean(authUser && reply.thankedBy.includes(authUser.uid));
              return (
                <div
                  key={reply.replyId}
                  className="border rounded-xl overflow-hidden grid sm:grid-cols-[150px_1fr]"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div
                    className="px-4 py-2.5 sm:py-3.5 border-b sm:border-b-0 sm:border-r flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-1 min-w-0">
                      <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {reply.authorName}
                      </span>
                      <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        Seviye {reply.authorLevel} · #{idx + 2}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono-num sm:mt-1" style={{ color: 'var(--text-muted)' }}>
                      {formatForumTime(reply.createdAtMs)}
                    </span>
                  </div>

                  <div className="p-4 flex flex-col justify-between gap-3">
                    <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      {reply.body}
                    </p>
                    <div
                      className="pt-2 border-t border-dashed flex flex-wrap items-center justify-between gap-2"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <span className="text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
                        — {formatSignature(reply.authorLevel, reply.authorName, reply.authorTreeLabel)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={thanked || busyActionId === `thank_reply_${reply.replyId}`}
                          onClick={() => void handleThankReply(reply)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-default"
                          style={{
                            borderColor: thanked ? 'var(--accent)' : 'var(--border-hairline)',
                            backgroundColor: thanked ? 'var(--accent-soft)' : 'transparent',
                            color: thanked ? 'var(--accent)' : 'var(--text-secondary)',
                          }}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          {thanked ? 'Teşekkür Edildi' : '+1 / Teşekkürler'} ({reply.thanksCount})
                        </button>
                        {isAdmin && (
                          confirmDeleteReplyId === reply.replyId ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDeleteReply(reply.replyId)}
                                className="px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer bg-rose-600 text-white"
                              >
                                Sil
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteReplyId(null)}
                                className="px-1.5 py-1 rounded-lg border text-[10px] cursor-pointer"
                                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                              >
                                İptal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReplyId(reply.replyId)}
                              className="p-1 rounded-lg cursor-pointer hover:opacity-80 text-rose-400"
                              title="Yanıtı sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Reply Box */}
        <div
          className="rounded-xl border p-4"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          {activeTopic.isLocked ? (
            <p className="text-xs flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
              <Lock className="w-4 h-4" />
              Bu konu yönetici tarafından kilitlenmiştir. Yeni yanıt eklenemez.
            </p>
          ) : !authUser ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Yanıt yazmak ve günün ilk forum mesajı için +{FORUM_LIMITS.DAILY_XP_REWARD} XP kazanmak için giriş yap.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <LogIn className="w-3.5 h-3.5" />
                Google ile Giriş
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handlePostReply(e)} className="space-y-2.5">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Hızlı Yanıt Yaz
                </span>
                <span className="font-mono-num">
                  {replyText.length}/{FORUM_LIMITS.REPLY_MAX}
                </span>
              </div>
              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                maxLength={FORUM_LIMITS.REPLY_MAX}
                placeholder="Sakin ve nazik bir yanıt yaz..."
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none resize-y"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                }}
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={sendingReply || replyText.trim().length < FORUM_LIMITS.REPLY_MIN}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingReply ? 'Gönderiliyor...' : 'Yanıtı Gönder'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // Classic 2010s Forum Row List View
  // ==========================================
  return (
    <div className="space-y-4 pb-8">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5" style={{ color: 'var(--text-primary)' }}>
            <MessageSquareText className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            Forum
          </h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            2010’lar tadında sakin başlıklar, imzalı yanıtlar ve +1 teşekkürler. Günün ilk konusu/yanıtı +{FORUM_LIMITS.DAILY_XP_REWARD} XP.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!authUser) {
              onNotify('Yeni konu açmak için önce Google ile giriş yapmalısın.');
              return;
            }
            setNewTopicOpen((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shadow-sm"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          <Plus className="w-4 h-4" />
          Yeni Konu Aç
        </button>
      </div>

      {/* Inline New Topic Composer */}
      {newTopicOpen && (
        <form
          onSubmit={(e) => void handleCreateTopic(e)}
          className="rounded-xl border p-4 space-y-3"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Yeni Konu Aç
            </h2>
            <button
              type="button"
              onClick={() => setNewTopicOpen(false)}
              className="p-1 rounded-lg cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-[190px_1fr] gap-2.5">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ForumCategory)}
              className="rounded-lg border px-3 py-2 text-xs outline-none"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            >
              {FORUM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={FORUM_LIMITS.TITLE_MAX}
              placeholder="Konu başlığı..."
              className="rounded-lg border px-3 py-2 text-sm outline-none"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <textarea
            rows={4}
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            maxLength={FORUM_LIMITS.BODY_MAX}
            placeholder="Başlangıç mesajını yaz..."
            className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none resize-y"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
              İmza: {formatSignature(authorLevel, authorName, authorTreeLabel)}
            </span>
            <button
              type="submit"
              disabled={creatingTopic}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Send className="w-3.5 h-3.5" />
              {creatingTopic ? 'Açılıyor...' : 'Konuyu Yayınla'}
            </button>
          </div>
        </form>
      )}

      {/* Classic Filter Strip + Short Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['Tümü', ...FORUM_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Konularda ara..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      {/* Classic Hairline Forum Table */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        {/* Table Column Headers */}
        <div
          className="hidden sm:grid grid-cols-[1fr_130px_68px_138px] gap-2 px-4 py-2 border-b text-[11px] font-bold uppercase tracking-wider"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <span>Konu Başlığı</span>
          <span>Yazar</span>
          <span className="text-center">Yanıt</span>
          <span className="text-right">Son Mesaj</span>
        </div>

        {loadingTopics ? (
          <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            Forum başlıkları yükleniyor...
          </div>
        ) : filteredTopics.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-2">
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              Henüz bu bölümde konu yok.
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              İlk başlığı açarak sohbeti başlatabilirsin.
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {filteredTopics.map((topic) => (
              <button
                key={topic.topicId}
                type="button"
                onClick={() => setActiveTopicId(topic.topicId)}
                className="w-full text-left px-4 py-3 sm:grid sm:grid-cols-[1fr_130px_68px_138px] gap-2 items-center cursor-pointer transition-colors hover:opacity-90"
                style={{
                  backgroundColor: topic.isPinned
                    ? 'color-mix(in srgb, var(--accent-soft) 55%, transparent)'
                    : 'transparent',
                }}
              >
                <div className="min-w-0 flex items-start gap-2">
                  <span className="mt-0.5 shrink-0" style={{ color: topic.isPinned ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {topic.isPinned ? (
                      <Pin className="w-3.5 h-3.5" />
                    ) : topic.isLocked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <MessageSquareText className="w-3.5 h-3.5 opacity-60" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {topic.title}
                    </div>
                    <div className="text-[11px] flex flex-wrap items-center gap-x-2" style={{ color: 'var(--text-muted)' }}>
                      <span style={{ color: 'var(--accent)' }}>{topic.category}</span>
                      <span className="sm:hidden">· {topic.authorName}</span>
                      <span className="sm:hidden">· {topic.replyCount} yanıt</span>
                    </div>
                  </div>
                </div>

                <div className="hidden sm:block text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                  {topic.authorName}
                  <div className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    Sv. {topic.authorLevel}
                  </div>
                </div>

                <div className="hidden sm:block text-center font-mono-num text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  {topic.replyCount}
                </div>

                <div className="hidden sm:block text-right text-[11px] leading-tight">
                  <div className="truncate font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {topic.lastReplyBy || topic.authorName}
                  </div>
                  <div className="font-mono-num text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {formatForumTime(topic.lastReplyAtMs)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
