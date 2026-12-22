import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Maximize2,
  MessageCircle,
  Minimize2,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  deleteCommunityMessage,
  sendCommunityMessage,
  subscribeCommunityMessages,
  subscribeCommunityPresence,
  updateCommunityPresence,
} from '../services/communityChat';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  COMMUNITY_TOPICS,
  type CommunityMessageRecord,
  type CommunityPresenceRecord,
  type CommunityTopic,
  type UserProfileData,
} from '../types/bosluk';

interface CommunityChatWidgetProps {
  authUser: User | null;
  profile: UserProfileData;
  onSignIn: () => Promise<void>;
  authBusy: boolean;
}

function getLevelBadgeTone(level: number): { bg: string; color: string; border: string } {
  if (level >= 15) {
    return {
      bg: 'rgba(192, 132, 252, 0.16)',
      color: '#a855f7',
      border: 'rgba(192, 132, 252, 0.4)',
    };
  }
  if (level >= 8) {
    return {
      bg: 'rgba(245, 158, 11, 0.16)',
      color: '#d97706',
      border: 'rgba(245, 158, 11, 0.4)',
    };
  }
  if (level >= 4) {
    return {
      bg: 'rgba(56, 189, 248, 0.15)',
      color: '#0284c7',
      border: 'rgba(56, 189, 248, 0.35)',
    };
  }
  return {
    bg: 'var(--accent-soft)',
    color: 'var(--accent)',
    border: 'var(--border-strong)',
  };
}

function formatClock(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return `${hh}:${mm}`;
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mo} ${hh}:${mm}`;
}

const CHAT_SIZE_STORAGE_KEY = 'bosluk_chat_window_size_v1';
const DEFAULT_CHAT_SIZE = { width: 430, height: 590 };
const EXPANDED_CHAT_SIZE = { width: 580, height: 680 };
const MIN_CHAT_SIZE = { width: 320, height: 390 };

function clampChatSize(w: number, h: number): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return {
      width: Math.max(MIN_CHAT_SIZE.width, w),
      height: Math.max(MIN_CHAT_SIZE.height, h),
    };
  }
  const maxW = Math.max(MIN_CHAT_SIZE.width, Math.min(window.innerWidth - 32, 780));
  const maxH = Math.max(MIN_CHAT_SIZE.height, Math.min(window.innerHeight - 130, 800));
  return {
    width: Math.round(Math.min(maxW, Math.max(MIN_CHAT_SIZE.width, w))),
    height: Math.round(Math.min(maxH, Math.max(MIN_CHAT_SIZE.height, h))),
  };
}

function loadSavedChatSize(): { width: number; height: number } {
  try {
    const raw = localStorage.getItem(CHAT_SIZE_STORAGE_KEY);
    if (!raw) return clampChatSize(DEFAULT_CHAT_SIZE.width, DEFAULT_CHAT_SIZE.height);
    const parsed = JSON.parse(raw) as { width?: number; height?: number };
    if (typeof parsed.width === 'number' && typeof parsed.height === 'number') {
      return clampChatSize(parsed.width, parsed.height);
    }
  } catch {
    // Ignore storage errors
  }
  return clampChatSize(DEFAULT_CHAT_SIZE.width, DEFAULT_CHAT_SIZE.height);
}

export const CommunityChatWidget: React.FC<CommunityChatWidgetProps> = ({
  authUser,
  profile,
  onSignIn,
  authBusy,
}) => {
  const [open, setOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [filterTopic, setFilterTopic] = useState<'Tümü' | CommunityTopic>('Tümü');
  const [composeTopic, setComposeTopic] = useState<CommunityTopic>('Genel');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<CommunityMessageRecord[]>([]);
  const [onlineMembers, setOnlineMembers] = useState<CommunityPresenceRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatError, setChatError] = useState<string | null>(null);
  const [windowSize, setWindowSize] = useState<{ width: number; height: number }>(() =>
    loadSavedChatSize()
  );
  const [isResizing, setIsResizing] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const lastSeenMsgIdRef = useRef<string | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    axis: 'both' | 'x' | 'y';
  } | null>(null);

  // Re-clamp chat size when browser viewport shrinks
  useEffect(() => {
    const onResize = () => {
      setWindowSize((prev) => clampChatSize(prev.width, prev.height));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pointer-driven smooth resizing from top-left corner, left edge, or top edge
  useEffect(() => {
    if (!isResizing) return;

    const handleMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      const dx = ds.startX - e.clientX;
      const dy = ds.startY - e.clientY;
      const nextW = ds.axis === 'y' ? ds.startW : ds.startW + dx;
      const nextH = ds.axis === 'x' ? ds.startH : ds.startH + dy;
      setWindowSize(clampChatSize(nextW, nextH));
    };

    const handleUp = () => {
      setIsResizing(false);
      dragStateRef.current = null;
      setWindowSize((current) => {
        try {
          localStorage.setItem(CHAT_SIZE_STORAGE_KEY, JSON.stringify(current));
        } catch {
          // Ignore quota errors
        }
        return current;
      });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isResizing]);

  const startResize = (axis: 'both' | 'x' | 'y') => (e: React.PointerEvent) => {
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: windowSize.width,
      startH: windowSize.height,
      axis,
    };
    setIsResizing(true);
  };

  const isExpanded = windowSize.width >= 520 || windowSize.height >= 640;

  const toggleExpandSize = () => {
    const target = isExpanded ? DEFAULT_CHAT_SIZE : EXPANDED_CHAT_SIZE;
    const clamped = clampChatSize(target.width, target.height);
    setWindowSize(clamped);
    try {
      localStorage.setItem(CHAT_SIZE_STORAGE_KEY, JSON.stringify(clamped));
    } catch {
      // Ignore storage errors
    }
  };

  const isAdmin = Boolean(
    authUser?.emailVerified &&
      authUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // Real-time messages & online presence subscriptions (only when signed in)
  useEffect(() => {
    if (!authUser) {
      setMessages([]);
      setOnlineMembers([]);
      setUnreadCount(0);
      lastSeenMsgIdRef.current = null;
      return;
    }

    setChatError(null);
    const unsubMessages = subscribeCommunityMessages(
      (next) => {
        setMessages(next);
        const latest = next[next.length - 1];
        if (!latest) return;

        if (!lastSeenMsgIdRef.current) {
          lastSeenMsgIdRef.current = latest.messageId;
          return;
        }
        if (latest.messageId !== lastSeenMsgIdRef.current) {
          if (openRef.current) {
            lastSeenMsgIdRef.current = latest.messageId;
            setUnreadCount(0);
          } else if (latest.senderUid !== authUser.uid) {
            setUnreadCount((c) => Math.min(99, c + 1));
          }
        }
      },
      () => {
        setChatError('Sohbet akışı şu an yüklenemedi.');
      }
    );

    const unsubPresence = subscribeCommunityPresence(
      (next) => setOnlineMembers(next),
      () => {
        // Non-fatal
      }
    );

    return () => {
      unsubMessages();
      unsubPresence();
    };
  }, [authUser]);

  // Lightweight presence heartbeat (initial ping + every 3 min + offline on unload)
  useEffect(() => {
    if (!authUser?.emailVerified) return;

    const uid = authUser.uid;
    const username = profile.username || authUser.displayName || 'Üye';
    const level = profile.level || 1;

    void updateCommunityPresence({ uid, username, level, isOnline: true });

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updateCommunityPresence({ uid, username, level, isOnline: true });
      }
    }, 180_000);

    const handleBeforeUnload = () => {
      void updateCommunityPresence({ uid, username, level, isOnline: false });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [authUser, profile.username, profile.level]);

  // Clear unread count and scroll to bottom when opening chat
  useEffect(() => {
    if (!open) return;
    setUnreadCount(0);
    const latest = messages[messages.length - 1];
    if (latest) lastSeenMsgIdRef.current = latest.messageId;
    window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [open, messages.length]);

  const filteredMessages = useMemo(() => {
    if (filterTopic === 'Tümü') return messages;
    return messages.filter((m) => m.topic === filterTopic);
  }, [messages, filterTopic]);

  const activeCount = useMemo(() => {
    const uids = new Set(onlineMembers.map((m) => m.uid));
    if (authUser?.emailVerified) uids.add(authUser.uid);
    return uids.size;
  }, [onlineMembers, authUser]);

  const displayMembers = useMemo(() => {
    const byId = new Map<string, CommunityPresenceRecord>();
    for (const m of onlineMembers) {
      byId.set(m.uid, m);
    }
    if (authUser?.emailVerified && !byId.has(authUser.uid)) {
      byId.set(authUser.uid, {
        uid: authUser.uid,
        username: profile.username || authUser.displayName || 'Üye',
        level: profile.level || 1,
        isOnline: true,
        lastSeenAtMs: Date.now(),
      });
    }
    return Array.from(byId.values()).sort((a, b) => b.level - a.level);
  }, [onlineMembers, authUser, profile.username, profile.level]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!authUser || sending) return;
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    setChatError(null);
    try {
      await sendCommunityMessage({
        senderUid: authUser.uid,
        senderName: profile.username || authUser.displayName || 'Üye',
        senderLevel: profile.level || 1,
        topic: composeTopic,
        text,
      });
      setDraft('');
    } catch {
      setChatError('Mesaj gönderilemedi. Hesabının doğrulanmış olduğundan emin ol.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    try {
      await deleteCommunityMessage(messageId);
    } catch {
      setChatError('Mesaj silinemedi.');
    }
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-40 flex flex-col items-end gap-2.5">
      {/* Resizable Floating Community Chat Window */}
      {open && (
        <section
          aria-label="Topluluk Sohbeti"
          className={`relative rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
            isResizing ? 'select-none' : ''
          }`}
          style={{
            width: `${windowSize.width}px`,
            height: `${windowSize.height}px`,
            maxWidth: 'calc(100vw - 2rem)',
            maxHeight: 'calc(100vh - 8.5rem)',
            backgroundColor: 'var(--chat-panel-bg, var(--bg-surface))',
            borderColor: 'var(--border-strong)',
            backdropFilter: 'blur(14px)',
          }}
        >
          {/* Draggable Resize Handles (Top-Left Corner + Top & Left Edges) */}
          <div
            role="separator"
            aria-label="Sohbet penceresini boyutlandırmak için sürükle"
            title="Sürükleyerek boyutlandır"
            onPointerDown={startResize('both')}
            className="absolute top-0 left-0 z-20 w-5 h-5 cursor-nwse-resize touch-none flex items-start justify-start p-1 opacity-60 hover:opacity-100 transition-opacity"
          >
            <svg
              viewBox="0 0 12 12"
              className="w-3 h-3"
              aria-hidden="true"
              style={{ color: 'var(--text-muted)' }}
            >
              <line x1="2" y1="9" x2="9" y2="2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="2" y1="5" x2="5" y2="2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
          <div
            aria-hidden="true"
            onPointerDown={startResize('y')}
            className="absolute top-0 left-5 right-5 z-10 h-1.5 cursor-ns-resize touch-none"
          />
          <div
            aria-hidden="true"
            onPointerDown={startResize('x')}
            className="absolute top-5 bottom-5 left-0 z-10 w-1.5 cursor-ew-resize touch-none"
          />

          {/* Header */}
          <header
            className="pl-5 pr-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
            style={{
              background: 'var(--chat-header-bg, var(--bg-subtle))',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm font-bold truncate">Topluluk Sohbeti</h2>
                {authUser && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-semibold font-mono-num px-1.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'rgba(16, 185, 129, 0.14)',
                      color: '#059669',
                    }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {activeCount} aktif
                  </span>
                )}
              </div>
              <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                Üyelerle sohbet et, kitap · film · anime tavsiyesi paylaş
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {authUser && (
                <button
                  type="button"
                  onClick={() => setShowMembers((v) => !v)}
                  title="Aktif üyeleri ve seviyelerini gör"
                  className="min-h-[32px] min-w-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors"
                  style={{
                    backgroundColor: showMembers ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderColor: showMembers ? 'var(--accent)' : 'var(--border-hairline)',
                    color: showMembers ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Users className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label={isExpanded ? 'Sohbeti normal boyuta döndür' : 'Sohbeti büyüt'}
                title={isExpanded ? 'Normal boyut' : 'Pencereyi büyüt'}
                onClick={toggleExpandSize}
                className="min-h-[32px] min-w-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                {isExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                aria-label="Sohbeti kapat"
                onClick={() => setOpen(false)}
                className="min-h-[32px] min-w-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Guest View */}
          {!authUser ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <MessageCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-[260px]">
                <h3 className="font-display text-base font-bold">Sohbete Katıl</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Sitedeki aktif üyelerle canlı sohbet etmek, kullanıcı seviyelerini görmek ve
                  kategori bazlı tavsiyeler paylaşmak için giriş yap.
                </p>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignIn()}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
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
              {/* Expandable Online Members Strip */}
              {showMembers && (
                <div
                  className="px-3 py-2 border-b shrink-0 max-h-28 overflow-y-auto bosluk-scroll"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <p
                    className="text-[10px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Aktif Üyeler ({displayMembers.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {displayMembers.map((member) => {
                      const tone = getLevelBadgeTone(member.level);
                      return (
                        <span
                          key={member.uid}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          <span className="truncate max-w-[110px] font-medium">
                            {member.username}
                          </span>
                          <span
                            className="font-mono-num text-[9px] font-bold px-1 rounded"
                            style={{ backgroundColor: tone.bg, color: tone.color }}
                          >
                            Sv.{member.level}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Topic Filter Bar */}
              <div
                className="px-2.5 py-2 border-b flex items-center gap-1.5 overflow-x-auto bosluk-scroll shrink-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {(['Tümü', ...COMMUNITY_TOPICS] as const).map((topic) => {
                  const active = filterTopic === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setFilterTopic(topic)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-semibold border whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                        color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                      }}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto bosluk-scroll p-3 space-y-2.5">
                {filteredMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4">
                    <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      {filterTopic === 'Tümü'
                        ? 'İlk tavsiyeyi sen bırak!'
                        : `${filterTopic} konusunda henüz mesaj yok.`}
                    </p>
                    <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                      Beğendiğin bir film, kitap, anime veya tarifi diğer üyelerle paylaşabilirsin.
                    </p>
                  </div>
                ) : (
                  filteredMessages.map((msg) => {
                    const isMine = msg.senderUid === authUser.uid;
                    const canDelete = isMine || isAdmin;
                    const tone = getLevelBadgeTone(msg.senderLevel);

                    return (
                      <div
                        key={msg.messageId}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5 px-1">
                          <span
                            className="text-[11px] font-semibold truncate max-w-[140px]"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {isMine ? 'Sen' : msg.senderName}
                          </span>
                          <span
                            className="font-mono-num text-[9px] font-bold px-1.5 py-0.2 rounded border"
                            style={{
                              backgroundColor: tone.bg,
                              color: tone.color,
                              borderColor: tone.border,
                            }}
                          >
                            Sv.{msg.senderLevel}
                          </span>
                          <span
                            className="text-[10px] font-mono-num"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {formatClock(msg.createdAtMs)}
                          </span>
                        </div>

                        <div
                          className="group relative max-w-[88%] rounded-2xl px-3 py-2 border text-xs leading-relaxed break-words"
                          style={{
                            backgroundColor: isMine ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                            borderColor: isMine ? 'var(--accent)' : 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {msg.topic !== 'Genel' && (
                            <span
                              className="inline-block text-[9px] font-semibold uppercase tracking-wide mb-1 px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--accent)',
                              }}
                            >
                              {msg.topic} tavsiyesi
                            </span>
                          )}
                          <p>{msg.text}</p>
                          {canDelete && (
                            <button
                              type="button"
                              aria-label="Mesajı sil"
                              onClick={() => void handleDelete(msg.messageId)}
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-2 -right-2 w-5 h-5 rounded-full border inline-flex items-center justify-center cursor-pointer shadow-sm"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={listEndRef} />
              </div>

              {/* Error Banner */}
              {chatError && (
                <div
                  className="px-3 py-1.5 text-[11px] border-t shrink-0"
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    borderColor: 'rgba(239, 68, 68, 0.25)',
                    color: '#dc2626',
                  }}
                >
                  {chatError}
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={(e) => void handleSend(e)}
                className="p-2.5 border-t space-y-2 shrink-0"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    <span>Konu:</span>
                    <select
                      value={composeTopic}
                      onChange={(e) => setComposeTopic(e.target.value as CommunityTopic)}
                      className="text-[11px] font-medium rounded-lg border px-2 py-0.5 cursor-pointer outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {COMMUNITY_TOPICS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span
                    className="text-[10px] font-mono-num"
                    style={{
                      color:
                        draft.length > BLUEPRINT_LIMITS.CHAT_MESSAGE_MAX - 30
                          ? '#dc2626'
                          : 'var(--text-muted)',
                    }}
                  >
                    {draft.length}/{BLUEPRINT_LIMITS.CHAT_MESSAGE_MAX}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    maxLength={BLUEPRINT_LIMITS.CHAT_MESSAGE_MAX}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Bir tavsiye yaz veya selam ver..."
                    className="flex-1 min-h-[38px] px-3 rounded-xl border text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Mesaj gönder"
                    className="min-h-[38px] min-w-[38px] rounded-xl inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}

      {/* Theme-Aware Bottom-Right Floating Launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Topluluk sohbetini gizle' : 'Topluluk sohbetini aç'}
        className="relative h-12 px-4 rounded-2xl border inline-flex items-center gap-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
        style={{
          background: open ? 'var(--chat-panel-bg, var(--bg-surface))' : 'var(--chat-btn-bg, var(--accent))',
          borderColor: open ? 'var(--border-strong)' : 'var(--chat-btn-border, transparent)',
          color: open ? 'var(--text-primary)' : 'var(--chat-btn-color, var(--accent-contrast))',
          boxShadow: open ? 'var(--card-shadow)' : 'var(--chat-btn-shadow, none)',
        }}
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span className="text-xs font-semibold whitespace-nowrap">
          {open ? 'Kapat' : 'Sohbet'}
        </span>
        {authUser && !open && (
          <span
            className="inline-flex items-center gap-1 font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-full"
            style={{
              backgroundColor: 'rgba(255,255,255,0.22)',
              color: 'var(--chat-btn-color, var(--accent-contrast))',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
            {activeCount}
          </span>
        )}
        {unreadCount > 0 && !open && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-num flex items-center justify-center shadow">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
};
