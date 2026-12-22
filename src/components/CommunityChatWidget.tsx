import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Ban,
  Check,
  Clock,
  Mail,
  Maximize2,
  MessageCircle,
  Minimize2,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ONLINE_WINDOW_MS,
  banChatUser,
  deleteCommunityMessage,
  deletePrivateMessage,
  formatBanRemaining,
  formatCountdownMmSs,
  getGlobalChatWindow,
  isChatBanActive,
  removeFriendship,
  respondToFriendRequest,
  sendCommunityMessage,
  sendFriendRequest,
  sendPrivateMessage,
  subscribeAllChatBans,
  subscribeCommunityMessages,
  subscribeCommunityPresence,
  subscribeFriendships,
  subscribeMyChatBan,
  subscribePrivateMessages,
  sweepExpiredGlobalMessages,
  unbanChatUser,
  updateCommunityPresence,
} from '../services/communityChat';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  CHAT_BAN_DURATIONS,
  CHAT_BAN_LIMITS,
  CHAT_BAN_REASONS,
  COMMUNITY_TOPICS,
  GLOBAL_CHAT_CLEAR_INTERVAL_MS,
  type ChatBanDurationKey,
  type ChatBanRecord,
  type CommunityMessageRecord,
  type CommunityPresenceRecord,
  type CommunityTopic,
  CHAT_CLEAR_PRESETS,
  SITE_CONFIG_LIMITS,
  clampChatClearMinutes,
  formatChatClearIntervalLabel,
  type FriendshipRecord,
  type PrivateMessageRecord,
  type UserProfileData,
} from '../types/bosluk';

interface CommunityChatWidgetProps {
  authUser: User | null;
  profile: UserProfileData;
  onSignIn: () => Promise<void>;
  authBusy: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onNotificationCountChange?: (count: number) => void;
  canModerate?: boolean;
  chatClearMinutes?: number;
  onSaveChatClearMinutes?: (minutes: number) => Promise<void>;
}

type ChatTab = 'global' | 'pm' | 'members';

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

function getOtherParticipant(f: FriendshipRecord, myUid: string) {
  if (f.requesterUid === myUid) {
    return {
      uid: f.recipientUid,
      username: f.recipientName,
      level: f.recipientLevel,
    };
  }
  return {
    uid: f.requesterUid,
    username: f.requesterName,
    level: f.requesterLevel,
  };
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
  isOpen,
  onOpenChange,
  onNotificationCountChange,
  canModerate = false,
  chatClearMinutes = SITE_CONFIG_LIMITS.CHAT_CLEAR_DEFAULT,
  onSaveChatClearMinutes,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = typeof isOpen === 'boolean' ? isOpen : internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) {
      onOpenChange(resolved);
    } else {
      setInternalOpen(resolved);
    }
  };

  const [activeTab, setActiveTab] = useState<ChatTab>('global');
  const [filterTopic, setFilterTopic] = useState<'Tümü' | CommunityTopic>('Tümü');
  const [composeTopic, setComposeTopic] = useState<CommunityTopic>('Genel');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<CommunityMessageRecord[]>([]);
  const [knownMembers, setKnownMembers] = useState<CommunityPresenceRecord[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [activePairId, setActivePairId] = useState<string | null>(null);
  const [pmMessages, setPmMessages] = useState<PrivateMessageRecord[]>([]);
  const [pmDraft, setPmDraft] = useState('');
  const [pmSending, setPmSending] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [unreadGlobalCount, setUnreadGlobalCount] = useState(0);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [friendActionBusy, setFriendActionBusy] = useState<string | null>(null);
  const [myChatBan, setMyChatBan] = useState<ChatBanRecord | null>(null);
  const [allChatBans, setAllChatBans] = useState<ChatBanRecord[]>([]);
  const [banTarget, setBanTarget] = useState<{
    uid: string;
    username: string;
    messageId?: string;
  } | null>(null);
  const [banDurationKey, setBanDurationKey] = useState<ChatBanDurationKey>('1h');
  const [banReason, setBanReason] = useState<string>(CHAT_BAN_REASONS[0]);
  const [banDeleteMessage, setBanDeleteMessage] = useState(true);
  const [banBusy, setBanBusy] = useState(false);
  const [windowSize, setWindowSize] = useState<{ width: number; height: number }>(() =>
    loadSavedChatSize()
  );
  const [isResizing, setIsResizing] = useState(false);

  // Dynamic global auto-clear timer state (default 10m, adjustable by mod/admin)
  const effectiveClearMinutes = useMemo(
    () => clampChatClearMinutes(chatClearMinutes),
    [chatClearMinutes]
  );
  const clearIntervalMs = useMemo(
    () => effectiveClearMinutes * 60 * 1000,
    [effectiveClearMinutes]
  );
  const clearIntervalLabel = useMemo(
    () => formatChatClearIntervalLabel(effectiveClearMinutes),
    [effectiveClearMinutes]
  );
  const clearIntervalMsRef = useRef(clearIntervalMs);
  clearIntervalMsRef.current = clearIntervalMs;

  const [timerEditorOpen, setTimerEditorOpen] = useState(false);
  const [timerDraftMinutes, setTimerDraftMinutes] = useState<string>(String(effectiveClearMinutes));
  const [timerSaving, setTimerSaving] = useState(false);

  const [clockNow, setClockNow] = useState(() => Date.now());
  const globalWindow = useMemo(
    () => getGlobalChatWindow(clockNow, clearIntervalMs),
    [clockNow, clearIntervalMs]
  );
  const lastWindowStartRef = useRef(globalWindow.windowStartMs);
  const lastIntervalRef = useRef(clearIntervalMs);
  const sweptIdsRef = useRef<Set<string>>(new Set());

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const pmEndRef = useRef<HTMLDivElement | null>(null);
  const lastSeenMsgIdRef = useRef<string | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    axis: 'both' | 'x' | 'y';
  } | null>(null);

  const showNotice = (msg: string) => {
    setChatNotice(msg);
    window.setTimeout(() => {
      setChatNotice((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  // Live 1-second tick for 10-minute global chat countdown & automatic cleanup sweep
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Keep draft synced when global interval changes externally
  useEffect(() => {
    setTimerDraftMinutes(String(effectiveClearMinutes));
  }, [effectiveClearMinutes]);

  // Sweep expired global messages on rollover & periodically when signed in
  useEffect(() => {
    if (!authUser?.emailVerified) return;

    const currentWin = getGlobalChatWindow(clockNow, clearIntervalMs);

    // Avoid false rollover toast immediately when a mod/admin changes the interval duration
    if (lastIntervalRef.current !== clearIntervalMs) {
      lastIntervalRef.current = clearIntervalMs;
      lastWindowStartRef.current = currentWin.windowStartMs;
      return;
    }

    const rolledOver = currentWin.windowStartMs !== lastWindowStartRef.current;

    if (rolledOver) {
      lastWindowStartRef.current = currentWin.windowStartMs;
      setUnreadGlobalCount(0);
      lastSeenMsgIdRef.current = null;
      if (openRef.current && activeTabRef.current === 'global') {
        showNotice(`Global sohbet ${clearIntervalLabel} zamanlayıcısı ile temizlendi.`);
      }
      void sweepExpiredGlobalMessages(Date.now() - clearIntervalMs - 3000);
      // Also delete own messages from the just-ended window right away
      messages
        .filter(
          (m) =>
            m.senderUid === authUser.uid &&
            m.createdAtMs < currentWin.windowStartMs &&
            !sweptIdsRef.current.has(m.messageId)
        )
        .slice(0, 12)
        .forEach((m) => {
          sweptIdsRef.current.add(m.messageId);
          void deleteCommunityMessage(m.messageId).catch(() => {});
        });
    }
  }, [clockNow, authUser, messages, clearIntervalMs, clearIntervalLabel]);

  // One-time sweep when chat opens or messages arrive with stale (>configured interval) docs
  useEffect(() => {
    if (!authUser?.emailVerified || messages.length === 0) return;
    const now = Date.now();
    const hasExpired = messages.some(
      (m) =>
        now - m.createdAtMs >= clearIntervalMs + 3500 &&
        !sweptIdsRef.current.has(m.messageId)
    );
    if (!hasExpired) return;
    messages
      .filter((m) => now - m.createdAtMs >= clearIntervalMs + 3500)
      .forEach((m) => sweptIdsRef.current.add(m.messageId));
    void sweepExpiredGlobalMessages(now - clearIntervalMs - 3000);
  }, [messages, authUser, clearIntervalMs]);

  const handleSaveTimerSetting = async (targetMinutes?: number) => {
    if (!onSaveChatClearMinutes || timerSaving) return;
    const parsed = clampChatClearMinutes(targetMinutes ?? timerDraftMinutes);
    setTimerSaving(true);
    try {
      await onSaveChatClearMinutes(parsed);
      setTimerDraftMinutes(String(parsed));
      setTimerEditorOpen(false);
      showNotice(`Oto temizleme süresi ${formatChatClearIntervalLabel(parsed)} olarak güncellendi.`);
    } catch {
      showNotice('Süre güncellenemedi. Mod/Admin yetkini kontrol et.');
    } finally {
      setTimerSaving(false);
    }
  };

  // Re-clamp chat size when browser viewport shrinks
  useEffect(() => {
    const onResize = () => {
      setWindowSize((prev) => clampChatSize(prev.width, prev.height));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pointer-driven smooth resizing from top-left corner, left edge, or top edge (desktop)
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
    canModerate ||
      (authUser?.emailVerified &&
        authUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase())
  );

  // Real-time global messages, presence, and friendships subscriptions
  useEffect(() => {
    if (!authUser) {
      setMessages([]);
      setKnownMembers([]);
      setFriendships([]);
      setActivePairId(null);
      setPmMessages([]);
      setUnreadGlobalCount(0);
      lastSeenMsgIdRef.current = null;
      return;
    }

    setChatError(null);
    const unsubMessages = subscribeCommunityMessages(
      (next) => {
        setMessages(next);
        const win = getGlobalChatWindow(Date.now(), clearIntervalMsRef.current);
        const fresh = next.filter(
          (m) =>
            m.createdAtMs >= win.windowStartMs &&
            Date.now() - m.createdAtMs < clearIntervalMsRef.current
        );
        const latest = fresh[fresh.length - 1];
        if (!latest) return;

        if (!lastSeenMsgIdRef.current) {
          lastSeenMsgIdRef.current = latest.messageId;
          return;
        }
        if (latest.messageId !== lastSeenMsgIdRef.current) {
          if (openRef.current && activeTabRef.current === 'global') {
            lastSeenMsgIdRef.current = latest.messageId;
            setUnreadGlobalCount(0);
          } else if (latest.senderUid !== authUser.uid) {
            setUnreadGlobalCount((c) => Math.min(99, c + 1));
          }
        }
      },
      () => {
        setChatError('Sohbet akışı şu an yüklenemedi.');
      }
    );

    const unsubPresence = subscribeCommunityPresence(
      (next) => setKnownMembers(next),
      () => {
        // Non-fatal
      }
    );

    const unsubFriendships = subscribeFriendships(
      authUser.uid,
      (next) => setFriendships(next),
      () => {
        setChatError('Arkadaş listesi yüklenemedi.');
      }
    );

    const unsubMyBan = subscribeMyChatBan(authUser.uid, (ban) => setMyChatBan(ban));

    let unsubAllBans: (() => void) | undefined;
    if (isAdmin) {
      unsubAllBans = subscribeAllChatBans(
        (list) => setAllChatBans(list),
        () => {
          // Non-fatal
        }
      );
    } else {
      setAllChatBans([]);
    }

    return () => {
      unsubMessages();
      unsubPresence();
      unsubFriendships();
      unsubMyBan();
      if (unsubAllBans) unsubAllBans();
    };
  }, [authUser, isAdmin]);

  // Subscribe to selected 1-on-1 private conversation
  useEffect(() => {
    if (!authUser || !activePairId) {
      setPmMessages([]);
      return;
    }
    const activeRel = friendships.find((f) => f.pairId === activePairId);
    if (!activeRel || activeRel.status !== 'accepted') {
      setPmMessages([]);
      return;
    }

    const unsub = subscribePrivateMessages(
      activePairId,
      (next) => setPmMessages(next),
      () => setChatError('Özel mesajlar yüklenemedi.')
    );
    return unsub;
  }, [authUser, activePairId, friendships]);

  // Presence heartbeat (initial + every 3 min + offline on unload)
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

  // Derived friendship views
  const incomingRequests = useMemo(
    () =>
      authUser
        ? friendships.filter((f) => f.status === 'pending' && f.recipientUid === authUser.uid)
        : [],
    [friendships, authUser]
  );

  const outgoingRequests = useMemo(
    () =>
      authUser
        ? friendships.filter((f) => f.status === 'pending' && f.requesterUid === authUser.uid)
        : [],
    [friendships, authUser]
  );

  const acceptedFriends = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships]
  );

  const friendshipByOtherUid = useMemo(() => {
    const map = new Map<string, FriendshipRecord>();
    if (!authUser) return map;
    for (const f of friendships) {
      const other = getOtherParticipant(f, authUser.uid);
      map.set(other.uid, f);
    }
    return map;
  }, [friendships, authUser]);

  const activeThread = useMemo(
    () => acceptedFriends.find((f) => f.pairId === activePairId) || null,
    [acceptedFriends, activePairId]
  );

  const totalBadgeCount = unreadGlobalCount + incomingRequests.length;

  useEffect(() => {
    onNotificationCountChange?.(totalBadgeCount);
  }, [totalBadgeCount, onNotificationCountChange]);

  // Clear global unread when viewing Global tab
  useEffect(() => {
    if (!open || activeTab !== 'global') return;
    setUnreadGlobalCount(0);
    const activeMsgs = messages.filter(
      (m) =>
        m.createdAtMs >= globalWindow.windowStartMs &&
        clockNow - m.createdAtMs < clearIntervalMs
    );
    const latest = activeMsgs[activeMsgs.length - 1];
    if (latest) lastSeenMsgIdRef.current = latest.messageId;
    window.setTimeout(() => {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [open, activeTab, messages.length, globalWindow.windowStartMs, clearIntervalMs]);

  // Scroll PM view to bottom
  useEffect(() => {
    if (!open || activeTab !== 'pm' || !activeThread) return;
    window.setTimeout(() => {
      pmEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [open, activeTab, activeThread?.pairId, pmMessages.length]);

  // Only show messages belonging to the current configured window
  const activeGlobalMessages = useMemo(() => {
    return messages.filter(
      (m) =>
        m.createdAtMs >= globalWindow.windowStartMs &&
        clockNow - m.createdAtMs < clearIntervalMs
    );
  }, [messages, globalWindow.windowStartMs, clockNow, clearIntervalMs]);

  const filteredGlobalMessages = useMemo(() => {
    if (filterTopic === 'Tümü') return activeGlobalMessages;
    return activeGlobalMessages.filter((m) => m.topic === filterTopic);
  }, [activeGlobalMessages, filterTopic]);

  const onlineMembers = useMemo(() => {
    const now = clockNow;
    return knownMembers.filter((m) => m.isOnline && now - m.lastSeenAtMs <= ONLINE_WINDOW_MS);
  }, [knownMembers, clockNow]);

  const activeCount = useMemo(() => {
    const uids = new Set(onlineMembers.map((m) => m.uid));
    if (authUser?.emailVerified) uids.add(authUser.uid);
    return uids.size;
  }, [onlineMembers, authUser]);

  const directoryMembers = useMemo(() => {
    const byId = new Map<string, CommunityPresenceRecord>();
    for (const m of knownMembers) {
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
    const q = memberSearch.trim().toLowerCase();
    return Array.from(byId.values())
      .filter((m) => (!q ? true : m.username.toLowerCase().includes(q)))
      .sort((a, b) => {
        const aOnline = a.isOnline && clockNow - a.lastSeenAtMs <= ONLINE_WINDOW_MS ? 1 : 0;
        const bOnline = b.isOnline && clockNow - b.lastSeenAtMs <= ONLINE_WINDOW_MS ? 1 : 0;
        if (bOnline !== aOnline) return bOnline - aOnline;
        return b.level - a.level;
      });
  }, [knownMembers, authUser, profile.username, profile.level, memberSearch, clockNow]);

  const activeMyBan = useMemo(
    () => (isChatBanActive(myChatBan, clockNow) ? myChatBan : null),
    [myChatBan, clockNow]
  );

  const activeBansByUid = useMemo(() => {
    const map = new Map<string, ChatBanRecord>();
    for (const b of allChatBans) {
      if (isChatBanActive(b, clockNow)) {
        map.set(b.uid, b);
      }
    }
    return map;
  }, [allChatBans, clockNow]);

  const activeBansList = useMemo(() => Array.from(activeBansByUid.values()), [activeBansByUid]);

  const handleSendGlobal = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!authUser || sending) return;
    if (activeMyBan) {
      setChatError(
        `Sohbetten yasaklısın (${formatBanRemaining(activeMyBan, clockNow)}).`
      );
      return;
    }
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
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('missing')) {
        setChatError('Mesaj gönderilemedi. Sohbet yasağın olabilir veya hesabın doğrulanmamış olabilir.');
      } else {
        setChatError('Mesaj gönderilemedi. Hesabının doğrulanmış olduğundan emin ol.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleDeleteGlobal = async (messageId: string) => {
    try {
      await deleteCommunityMessage(messageId);
      showNotice('Mesaj silindi.');
    } catch {
      setChatError('Mesaj silinemedi.');
    }
  };

  const openBanModal = (target: { uid: string; username: string; messageId?: string }) => {
    setBanTarget(target);
    setBanDurationKey('1h');
    setBanReason(CHAT_BAN_REASONS[0]);
    setBanDeleteMessage(Boolean(target.messageId));
    setChatError(null);
  };

  const handleConfirmBan = async () => {
    if (!authUser || !banTarget || banBusy) return;
    const dur = CHAT_BAN_DURATIONS.find((d) => d.key === banDurationKey) || CHAT_BAN_DURATIONS[1];
    setBanBusy(true);
    setChatError(null);
    try {
      await banChatUser({
        targetUid: banTarget.uid,
        targetUsername: banTarget.username,
        reason: banReason.trim() || 'Sohbet kurallarına aykırı davranış',
        actorUid: authUser.uid,
        actorName: profile.username || authUser.displayName || 'Yetkili',
        durationMs: dur.durationMs,
        isPermanent: dur.isPermanent,
      });
      if (banDeleteMessage && banTarget.messageId) {
        await deleteCommunityMessage(banTarget.messageId).catch(() => {});
      }
      showNotice(`${banTarget.username} sohbetten yasaklandı (${dur.label}).`);
      setBanTarget(null);
    } catch {
      setChatError('Bu kullanıcı yasaklanamadı (yetkili veya kurucu olabilir).');
    } finally {
      setBanBusy(false);
    }
  };

  const handleUnbanUser = async (targetUid: string, targetUsername: string) => {
    if (!authUser || banBusy) return;
    setBanBusy(true);
    setChatError(null);
    try {
      await unbanChatUser(targetUid);
      showNotice(`${targetUsername} sohbet yasağı kaldırıldı.`);
    } catch {
      setChatError('Ban kaldırılamadı.');
    } finally {
      setBanBusy(false);
    }
  };

  const handleAddFriend = async (target: { uid: string; username: string; level: number }) => {
    if (!authUser || friendActionBusy) return;
    setFriendActionBusy(target.uid);
    setChatError(null);
    try {
      const outcome = await sendFriendRequest({
        me: {
          uid: authUser.uid,
          username: profile.username || authUser.displayName || 'Üye',
          level: profile.level || 1,
        },
        target,
      });
      if (outcome === 'sent' || outcome === 'resent') {
        showNotice(`${target.username} kullanıcısına PM/arkadaşlık isteği gönderildi.`);
      } else if (outcome === 'already_friends') {
        const existing = friendshipByOtherUid.get(target.uid);
        if (existing) {
          setActiveTab('pm');
          setActivePairId(existing.pairId);
        }
      } else if (outcome === 'already_pending') {
        showNotice('Zaten bekleyen bir istek var.');
      } else if (outcome === 'blocked') {
        showNotice('Bu sohbet engellenmiş.');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (authUser && !authUser.emailVerified) {
        setChatError('İstek göndermek için e-posta adresinin doğrulanmış olması gerekir.');
      } else if (raw.includes('Kendine arkadaşlık')) {
        setChatError('Kendine arkadaşlık veya PM isteği gönderemezsin.');
      } else if (raw.toLowerCase().includes('permission')) {
        setChatError('Yetki hatası nedeniyle istek gönderilemedi. Oturumunu yenileyip tekrar dene.');
      } else if (raw.toLowerCase().includes('quota')) {
        setChatError('Günlük veritabanı kullanım kotası doldu. Lütfen daha sonra tekrar dene.');
      } else {
        setChatError('İstek gönderilemedi. Bağlantını kontrol edip tekrar dene.');
      }
    } finally {
      setFriendActionBusy(null);
    }
  };

  const handleRespondRequest = async (pairId: string, status: 'accepted' | 'declined') => {
    setFriendActionBusy(pairId);
    setChatError(null);
    try {
      await respondToFriendRequest(pairId, status);
      showNotice(status === 'accepted' ? 'Arkadaşlık kabul edildi, özel sohbet açıldı!' : 'İstek reddedildi.');
      if (status === 'accepted') {
        setActivePairId(pairId);
      }
    } catch {
      setChatError('İşlem tamamlanamadı.');
    } finally {
      setFriendActionBusy(null);
    }
  };

  const handleRemoveFriend = async (pairId: string, label: string) => {
    setFriendActionBusy(pairId);
    setChatError(null);
    try {
      await removeFriendship(pairId);
      if (activePairId === pairId) setActivePairId(null);
      showNotice(`${label} kaldırıldı.`);
    } catch {
      setChatError('Silme işlemi başarısız oldu.');
    } finally {
      setFriendActionBusy(null);
    }
  };

  const handleSendPm = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!authUser || !activeThread || pmSending) return;
    const text = pmDraft.trim();
    if (!text) return;

    setPmSending(true);
    setChatError(null);
    try {
      await sendPrivateMessage({
        pairId: activeThread.pairId,
        senderUid: authUser.uid,
        senderName: profile.username || authUser.displayName || 'Üye',
        senderLevel: profile.level || 1,
        text,
      });
      setPmDraft('');
    } catch {
      setChatError('Özel mesaj gönderilemedi.');
    } finally {
      setPmSending(false);
    }
  };

  const handleDeletePm = async (messageId: string) => {
    if (!activeThread) return;
    try {
      await deletePrivateMessage(activeThread.pairId, messageId);
    } catch {
      setChatError('Mesaj silinemedi.');
    }
  };

  const otherActiveFriend =
    authUser && activeThread ? getOtherParticipant(activeThread, authUser.uid) : null;

  return (
    <div className="fixed bottom-[4.25rem] md:bottom-5 right-3 left-3 md:left-auto md:right-5 z-40 flex flex-col items-stretch md:items-end gap-2.5 pointer-events-none">
      {/* Resizable Floating Chat Window */}
      {open && (
        <section
          aria-label="Topluluk ve Özel Sohbet"
          className={`pointer-events-auto relative rounded-2xl border shadow-2xl flex flex-col overflow-hidden w-full md:w-auto h-[72vh] md:h-auto ${
            isResizing ? 'select-none' : ''
          }`}
          style={{
            ...(typeof window !== 'undefined' && window.innerWidth >= 768
              ? {
                  width: `${windowSize.width}px`,
                  height: `${windowSize.height}px`,
                  maxWidth: 'calc(100vw - 2rem)',
                  maxHeight: 'calc(100vh - 8.5rem)',
                }
              : {
                  maxHeight: 'calc(100vh - 9.5rem)',
                }),
            backgroundColor: 'var(--chat-panel-bg, var(--bg-surface))',
            borderColor: 'var(--border-strong)',
            backdropFilter: 'blur(14px)',
          }}
        >
          {/* Desktop Draggable Resize Handles */}
          <div
            role="separator"
            aria-label="Sohbet penceresini boyutlandırmak için sürükle"
            title="Sürükleyerek boyutlandır"
            onPointerDown={startResize('both')}
            className="hidden md:flex absolute top-0 left-0 z-20 w-5 h-5 cursor-nwse-resize touch-none items-start justify-start p-1 opacity-60 hover:opacity-100 transition-opacity"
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
            className="hidden md:block absolute top-0 left-5 right-5 z-10 h-1.5 cursor-ns-resize touch-none"
          />
          <div
            aria-hidden="true"
            onPointerDown={startResize('x')}
            className="hidden md:block absolute top-5 bottom-5 left-0 z-10 w-1.5 cursor-ew-resize touch-none"
          />

          {/* Header */}
          <header
            className="pl-4 md:pl-5 pr-3 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
            style={{
              background: 'var(--chat-header-bg, var(--bg-subtle))',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="min-w-0 flex items-center gap-2">
              {activeTab === 'pm' && activeThread && (
                <button
                  type="button"
                  aria-label="Özel sohbet listesine dön"
                  onClick={() => setActivePairId(null)}
                  className="min-h-[30px] min-w-[30px] rounded-lg border inline-flex items-center justify-center cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-bold truncate">
                    {activeTab === 'pm' && otherActiveFriend
                      ? otherActiveFriend.username
                      : 'Topluluk & PM'}
                  </h2>
                  {authUser && !activeThread && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-semibold font-mono-num px-1.5 py-0.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        color: '#059669',
                      }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {activeCount} aktif
                    </span>
                  )}
                  {activeTab === 'pm' && otherActiveFriend && (
                    <span
                      className="font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                      style={{
                        backgroundColor: getLevelBadgeTone(otherActiveFriend.level).bg,
                        color: getLevelBadgeTone(otherActiveFriend.level).color,
                      }}
                    >
                      Sv.{otherActiveFriend.level}
                    </span>
                  )}
                </div>
                <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {activeTab === 'pm' && otherActiveFriend
                    ? 'Kişiye özel sohbet · Kalıcı mesaj geçmişi'
                    : `Global mesajlar otomatik silinir (${clearIntervalLabel})`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {activeTab === 'pm' && activeThread && otherActiveFriend && (
                <button
                  type="button"
                  title="Arkadaşlıktan çıkar"
                  onClick={() => void handleRemoveFriend(activeThread.pairId, otherActiveFriend.username)}
                  className="min-h-[32px] min-w-[32px] rounded-lg border inline-flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <UserMinus className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label={isExpanded ? 'Sohbeti normal boyuta döndür' : 'Sohbeti büyüt'}
                title={isExpanded ? 'Normal boyut' : 'Pencereyi büyüt'}
                onClick={toggleExpandSize}
                className="hidden md:inline-flex min-h-[32px] min-w-[32px] rounded-lg border items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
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
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <MessageCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-[260px]">
                <h3 className="font-display text-base font-bold">Sohbete Katıl</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Global sohbette tavsiyeler paylaşmak, arkadaş eklemek ve kişiye özel (PM)
                  mesajlaşmak için giriş yap.
                </p>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignIn()}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {authBusy ? 'Bağlanıyor...' : 'Google ile Giriş Yap'}
              </button>
            </div>
          ) : (
            <>
              {/* 3-Tab Switcher: Global | Özel (PM) | Üyeler */}
              <div
                className="grid grid-cols-3 border-b shrink-0"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {(
                  [
                    { id: 'global', label: 'Global', Icon: MessageCircle, badge: unreadGlobalCount },
                    { id: 'pm', label: 'Özel (PM)', Icon: Mail, badge: incomingRequests.length },
                    { id: 'members', label: 'Üyeler', Icon: Users, badge: 0 },
                  ] as const
                ).map(({ id, label, Icon, badge }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className="min-h-[38px] text-[11px] font-semibold flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors"
                      style={{
                        color: active ? 'var(--accent)' : 'var(--text-muted)',
                        borderColor: active ? 'var(--accent)' : 'transparent',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">{label}</span>
                      {badge > 0 && (
                        <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold font-mono-num flex items-center justify-center">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Notice Banner */}
              {chatNotice && (
                <div
                  className="px-3 py-1.5 text-[11px] font-medium border-b shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--accent)',
                  }}
                >
                  {chatNotice}
                </div>
              )}

              {/* ========== TAB 1: GLOBAL (10-MINUTE AUTO-DELETE) ========== */}
              {activeTab === 'global' && (
                <>
                  {/* Live Countdown Bar + Mod/Admin Interval Settings */}
                  <div
                    className="px-3 py-1.5 border-b shrink-0 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span
                        className="inline-flex items-center gap-1 font-medium truncate"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Timer className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>Oto silme ({clearIntervalLabel})</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="font-mono-num font-bold"
                          style={{
                            color: globalWindow.remainingMs < 60_000 ? '#e11d48' : 'var(--accent)',
                          }}
                        >
                          {formatCountdownMmSs(globalWindow.remainingMs)}
                        </span>
                        {isAdmin && onSaveChatClearMinutes && (
                          <button
                            type="button"
                            onClick={() => setTimerEditorOpen((prev) => !prev)}
                            title="Oto temizleme saat aralığını değiştir"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold cursor-pointer transition-colors"
                            style={{
                              backgroundColor: timerEditorOpen ? 'var(--accent)' : 'var(--bg-surface)',
                              borderColor: timerEditorOpen ? 'var(--accent)' : 'var(--border-hairline)',
                              color: timerEditorOpen ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                            }}
                          >
                            <SlidersHorizontal className="w-2.5 h-2.5" />
                            Ayarla
                          </button>
                        )}
                      </div>
                    </div>
                    <div
                      className="h-1 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--border-hairline)' }}
                    >
                      <div
                        className="h-full transition-all duration-1000 ease-linear"
                        style={{
                          width: `${Math.round(globalWindow.progress * 100)}%`,
                          backgroundColor:
                            globalWindow.remainingMs < 60_000 ? '#e11d48' : 'var(--accent)',
                        }}
                      />
                    </div>

                    {isAdmin && onSaveChatClearMinutes && timerEditorOpen && (
                      <div
                        className="pt-2 pb-1 space-y-2 border-t text-[10px]"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Global temizleme aralığı
                          </span>
                          <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                            1 dk – 24 saat
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {CHAT_CLEAR_PRESETS.map((preset) => {
                            const active = effectiveClearMinutes === preset.minutes;
                            return (
                              <button
                                key={preset.minutes}
                                type="button"
                                disabled={timerSaving}
                                onClick={() => void handleSaveTimerSetting(preset.minutes)}
                                className="px-2 py-1 rounded-md border font-semibold cursor-pointer disabled:opacity-50"
                                style={{
                                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                                  borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                                }}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={SITE_CONFIG_LIMITS.CHAT_CLEAR_MIN}
                            max={SITE_CONFIG_LIMITS.CHAT_CLEAR_MAX}
                            value={timerDraftMinutes}
                            onChange={(e) => setTimerDraftMinutes(e.target.value)}
                            aria-label="Dakika cinsinden oto temizleme süresi"
                            className="w-20 px-2 py-1 rounded-md border font-mono-num text-[11px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          />
                          <span className="flex-1 truncate" style={{ color: 'var(--text-muted)' }}>
                            dk ({formatChatClearIntervalLabel(clampChatClearMinutes(timerDraftMinutes))})
                          </span>
                          <button
                            type="button"
                            disabled={timerSaving}
                            onClick={() => void handleSaveTimerSetting()}
                            className="px-2.5 py-1 rounded-md font-semibold cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }}
                          >
                            {timerSaving ? '...' : 'Kaydet'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTimerDraftMinutes(String(effectiveClearMinutes));
                              setTimerEditorOpen(false);
                            }}
                            className="px-2 py-1 rounded-md border font-semibold cursor-pointer"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            İptal
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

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

                  {/* Global Messages Feed */}
                  <div className="flex-1 overflow-y-auto bosluk-scroll p-3 space-y-2.5">
                    {filteredGlobalMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center px-4">
                        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                          {filterTopic === 'Tümü'
                            ? `Bu ${clearIntervalLabel} süreli oturumda henüz mesaj yok.`
                            : `${filterTopic} konusunda henüz mesaj yok.`}
                        </p>
                        <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                          İlk tavsiyeyi sen yazabilir veya mesaj yazanlara tıklayıp PM isteği atabilirsin.
                        </p>
                      </div>
                    ) : (
                      filteredGlobalMessages.map((msg) => {
                        const isMine = msg.senderUid === authUser.uid;
                        const canDelete = isMine || isAdmin;
                        const tone = getLevelBadgeTone(msg.senderLevel);
                        const rel = !isMine ? friendshipByOtherUid.get(msg.senderUid) : undefined;

                        const senderBan = isAdmin && !isMine ? activeBansByUid.get(msg.senderUid) : undefined;

                        return (
                          <div
                            key={msg.messageId}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex flex-wrap items-center gap-1.5 mb-0.5 px-1">
                              <span
                                className="text-[11px] font-semibold truncate max-w-[130px]"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {isMine ? 'Sen' : msg.senderName}
                              </span>
                              <span
                                className="font-mono-num text-[9px] font-bold px-1.5 rounded border"
                                style={{
                                  backgroundColor: tone.bg,
                                  color: tone.color,
                                  borderColor: tone.border,
                                }}
                              >
                                Sv.{msg.senderLevel}
                              </span>
                              {senderBan && (
                                <span
                                  className="text-[9px] font-bold px-1.5 rounded bg-rose-500/15 text-rose-500 border border-rose-500/35"
                                >
                                  Banlı
                                </span>
                              )}
                              <span
                                className="text-[10px] font-mono-num"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {formatClock(msg.createdAtMs)}
                              </span>
                              {!isMine && (
                                <button
                                  type="button"
                                  disabled={
                                    friendActionBusy === msg.senderUid ||
                                    (rel ? friendActionBusy === rel.pairId : false)
                                  }
                                  onClick={() => {
                                    if (rel?.status === 'accepted') {
                                      setActiveTab('pm');
                                      setActivePairId(rel.pairId);
                                    } else if (
                                      rel?.status === 'pending' &&
                                      rel.recipientUid === authUser.uid
                                    ) {
                                      void handleRespondRequest(rel.pairId, 'accepted');
                                      setActiveTab('pm');
                                    } else {
                                      void handleAddFriend({
                                        uid: msg.senderUid,
                                        username: msg.senderName,
                                        level: msg.senderLevel,
                                      });
                                    }
                                  }}
                                  title={
                                    rel?.status === 'accepted'
                                      ? 'Özel mesaj gönder'
                                      : rel?.status === 'pending' && rel.recipientUid === authUser.uid
                                      ? 'Gelen PM isteğini kabul et'
                                      : rel?.status === 'pending'
                                      ? 'İstek beklemede'
                                      : 'Arkadaş ekle / PM isteği gönder'
                                  }
                                  className="inline-flex items-center gap-0.5 text-[9px] font-semibold cursor-pointer hover:underline disabled:opacity-50"
                                  style={{
                                    color:
                                      rel?.status === 'pending' && rel.recipientUid === authUser.uid
                                        ? '#16a34a'
                                        : 'var(--accent)',
                                  }}
                                >
                                  {rel?.status === 'accepted' ? (
                                    <>
                                      <Mail className="w-2.5 h-2.5" /> PM
                                    </>
                                  ) : rel?.status === 'pending' && rel.recipientUid === authUser.uid ? (
                                    <>
                                      <UserCheck className="w-2.5 h-2.5" /> Kabul Et
                                    </>
                                  ) : rel?.status === 'pending' ? (
                                    <>
                                      <Clock className="w-2.5 h-2.5" /> Bekliyor
                                    </>
                                  ) : (
                                    <>
                                      <UserPlus className="w-2.5 h-2.5" /> Ekle
                                    </>
                                  )}
                                </button>
                              )}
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
                                  className="inline-block text-[9px] font-semibold mb-1 px-1.5 py-0.5 rounded"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    color: 'var(--accent)',
                                  }}
                                >
                                  {msg.topic} tavsiyesi
                                </span>
                              )}
                              <p>{msg.text}</p>
                            </div>

                            {/* Moderation / Delete Actions Row (Always visible on touch & desktop) */}
                            {canDelete && (
                              <div className="flex items-center gap-2 mt-0.5 px-1">
                                <button
                                  type="button"
                                  aria-label="Mesajı sil"
                                  onClick={() => void handleDeleteGlobal(msg.messageId)}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium cursor-pointer hover:text-rose-500 transition-colors"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                  Sil
                                </button>
                                {isAdmin && !isMine && (
                                  senderBan ? (
                                    <button
                                      type="button"
                                      onClick={() => void handleUnbanUser(msg.senderUid, msg.senderName)}
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 cursor-pointer hover:underline"
                                    >
                                      Banı Kaldır
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openBanModal({
                                          uid: msg.senderUid,
                                          username: msg.senderName,
                                          messageId: msg.messageId,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-500 cursor-pointer hover:underline"
                                    >
                                      <Ban className="w-2.5 h-2.5" />
                                      Banla
                                    </button>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                    <div ref={listEndRef} />
                  </div>

                  {/* Global Composer OR Active Ban Notice */}
                  {activeMyBan ? (
                    <div
                      className="p-3 border-t shrink-0 flex items-start gap-2.5 text-xs"
                      style={{
                        backgroundColor: 'rgba(225, 29, 72, 0.1)',
                        borderColor: 'rgba(225, 29, 72, 0.3)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-bold text-rose-500">
                          Sohbetten geçici olarak kısıtlandın ({formatBanRemaining(activeMyBan, clockNow)})
                        </p>
                        {activeMyBan.reason && (
                          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            Sebep: {activeMyBan.reason}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void handleSendGlobal(e)}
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
                  )}
                </>
              )}

              {/* ========== TAB 2: PRIVATE MESSAGES & FRIEND REQUESTS ========== */}
              {activeTab === 'pm' && !activeThread && (
                <div className="flex-1 overflow-y-auto bosluk-scroll p-3 space-y-4">
                  {/* Incoming PM / Friend Requests */}
                  {incomingRequests.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                        Gelen PM / Arkadaşlık İstekleri ({incomingRequests.length})
                      </p>
                      {incomingRequests.map((req) => {
                        const tone = getLevelBadgeTone(req.requesterLevel);
                        return (
                          <div
                            key={req.pairId}
                            className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent)',
                            }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold truncate">
                                  {req.requesterName}
                                </span>
                                <span
                                  className="font-mono-num text-[9px] font-bold px-1 rounded"
                                  style={{ backgroundColor: tone.bg, color: tone.color }}
                                >
                                  Sv.{req.requesterLevel}
                                </span>
                              </div>
                              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                                Seninle özel sohbet başlatmak istiyor
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={friendActionBusy === req.pairId}
                                onClick={() => void handleRespondRequest(req.pairId, 'accepted')}
                                className="min-h-[30px] px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                style={{
                                  backgroundColor: '#16a34a',
                                  color: '#ffffff',
                                }}
                              >
                                <Check className="w-3 h-3" /> Kabul
                              </button>
                              <button
                                type="button"
                                disabled={friendActionBusy === req.pairId}
                                onClick={() => void handleRespondRequest(req.pairId, 'declined')}
                                className="min-h-[30px] px-2 rounded-lg border text-[10px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                Reddet
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Accepted Friends / Private Chat Threads */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Arkadaşlar & Özel Sohbetler ({acceptedFriends.length})
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('members')}
                        className="text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        <UserPlus className="w-3 h-3" /> Arkadaş Bul
                      </button>
                    </div>

                    {acceptedFriends.length === 0 ? (
                      <div
                        className="rounded-xl border p-4 text-center space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                          Henüz arkadaşın yok
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Üyeler sekmesinden veya Global sohbetteki kullanıcı adlarından PM isteği
                          göndererek birebir sohbet başlatabilirsin.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('members')}
                          className="min-h-[34px] px-3.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          Üyelere Göz At
                        </button>
                      </div>
                    ) : (
                      acceptedFriends.map((f) => {
                        const other = getOtherParticipant(f, authUser.uid);
                        const tone = getLevelBadgeTone(other.level);
                        return (
                          <button
                            key={f.pairId}
                            type="button"
                            onClick={() => setActivePairId(f.pairId)}
                            className="w-full text-left rounded-xl border p-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors hover:opacity-95"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold truncate">{other.username}</span>
                                <span
                                  className="font-mono-num text-[9px] font-bold px-1 rounded"
                                  style={{ backgroundColor: tone.bg, color: tone.color }}
                                >
                                  Sv.{other.level}
                                </span>
                              </div>
                              <p
                                className="text-[11px] truncate mt-0.5"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {f.lastMessageText
                                  ? `${f.lastMessageSenderUid === authUser.uid ? 'Sen: ' : ''}${f.lastMessageText}`
                                  : 'Özel sohbeti başlatmak için dokun'}
                              </p>
                            </div>
                            <span
                              className="text-[10px] font-mono-num shrink-0"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {formatClock(f.lastMessageAtMs)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Outgoing Pending Requests */}
                  {outgoingRequests.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Gönderilen İstekler ({outgoingRequests.length})
                      </p>
                      {outgoingRequests.map((req) => (
                        <div
                          key={req.pairId}
                          className="rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <Clock className="w-3 h-3 shrink-0" style={{ color: 'var(--text-muted)' }} />
                            <span className="truncate font-medium">{req.recipientName}</span>
                            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              onay bekliyor
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={friendActionBusy === req.pairId}
                            onClick={() => void handleRemoveFriend(req.pairId, req.recipientName)}
                            className="text-[10px] font-semibold cursor-pointer"
                            style={{ color: 'var(--danger)' }}
                          >
                            İptal
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ========== ACTIVE 1-ON-1 PRIVATE CHAT ROOM ========== */}
              {activeTab === 'pm' && activeThread && (
                <>
                  <div className="flex-1 overflow-y-auto bosluk-scroll p-3 space-y-2.5">
                    {pmMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center px-4">
                        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                          {otherActiveFriend?.username} ile özel sohbet hazır.
                        </p>
                        <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                          Bu mesajlar yalnızca ikiniz arasında görünür ve {clearIntervalLabel}{' '}
                          zamanlayıcısına takılmaz.
                        </p>
                      </div>
                    ) : (
                      pmMessages.map((msg) => {
                        const isMine = msg.senderUid === authUser.uid;
                        return (
                          <div
                            key={msg.messageId}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <span
                              className="text-[10px] font-mono-num px-1 mb-0.5"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {isMine ? 'Sen' : msg.senderName} · {formatClock(msg.createdAtMs)}
                            </span>
                            <div
                              className="group relative max-w-[86%] rounded-2xl px-3 py-2 border text-xs leading-relaxed break-words"
                              style={{
                                backgroundColor: isMine ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                                borderColor: isMine ? 'var(--accent)' : 'var(--border-hairline)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <p>{msg.text}</p>
                              {isMine && (
                                <button
                                  type="button"
                                  aria-label="Özel mesajı sil"
                                  onClick={() => void handleDeletePm(msg.messageId)}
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
                    <div ref={pmEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => void handleSendPm(e)}
                    className="p-2.5 border-t shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pmDraft}
                        maxLength={BLUEPRINT_LIMITS.PM_MESSAGE_MAX}
                        onChange={(e) => setPmDraft(e.target.value)}
                        placeholder={`${otherActiveFriend?.username || 'Arkadaşına'} özel mesaj yaz...`}
                        className="flex-1 min-h-[38px] px-3 rounded-xl border text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="submit"
                        disabled={pmSending || !pmDraft.trim()}
                        aria-label="Özel mesaj gönder"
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

              {/* ========== TAB 3: MEMBERS DIRECTORY (ADD FRIEND / SEND PM) ========== */}
              {activeTab === 'members' && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  <div
                    className="p-2.5 border-b shrink-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div
                      className="flex items-center gap-2 px-3 min-h-[36px] rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Kullanıcı adı ara..."
                        className="flex-1 bg-transparent text-xs outline-none"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto bosluk-scroll p-3 space-y-2">
                    {/* Active Banned Users Moderation List (Mods/Admins only) */}
                    {isAdmin && activeBansList.length > 0 && (
                      <div
                        className="rounded-xl border p-2.5 space-y-2 mb-2"
                        style={{
                          backgroundColor: 'rgba(225, 29, 72, 0.08)',
                          borderColor: 'rgba(225, 29, 72, 0.28)',
                        }}
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold text-rose-500">
                          <span className="inline-flex items-center gap-1">
                            <Ban className="w-3 h-3" /> Sohbetten Yasaklılar ({activeBansList.length})
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {activeBansList.map((ban) => (
                            <div
                              key={ban.uid}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                  {ban.username}{' '}
                                  <span className="font-mono-num text-[10px] text-rose-500">
                                    · {formatBanRemaining(ban, clockNow)}
                                  </span>
                                </p>
                                {ban.reason && (
                                  <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                                    {ban.reason}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={banBusy}
                                onClick={() => void handleUnbanUser(ban.uid, ban.username)}
                                className="px-2 py-1 rounded-lg border text-[10px] font-semibold shrink-0 cursor-pointer"
                                style={{
                                  borderColor: 'rgba(16,185,129,0.45)',
                                  color: '#059669',
                                  backgroundColor: 'var(--bg-surface)',
                                }}
                              >
                                Kaldır
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {directoryMembers.length === 0 ? (
                      <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
                        Aramana uygun üye bulunamadı.
                      </p>
                    ) : (
                      directoryMembers.map((member) => {
                        const isMe = member.uid === authUser.uid;
                        const isOnline =
                          member.isOnline && clockNow - member.lastSeenAtMs <= ONLINE_WINDOW_MS;
                        const tone = getLevelBadgeTone(member.level);
                        const rel = !isMe ? friendshipByOtherUid.get(member.uid) : undefined;
                        const memberBan = isAdmin && !isMe ? activeBansByUid.get(member.uid) : undefined;

                        return (
                          <div
                            key={member.uid}
                            className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: memberBan ? 'rgba(225,29,72,0.35)' : 'var(--border-hairline)',
                            }}
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor: memberBan
                                    ? '#e11d48'
                                    : isOnline
                                    ? '#10b981'
                                    : 'var(--text-muted)',
                                }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold truncate">
                                    {member.username}
                                    {isMe ? ' (Sen)' : ''}
                                  </span>
                                  <span
                                    className="font-mono-num text-[9px] font-bold px-1 rounded"
                                    style={{ backgroundColor: tone.bg, color: tone.color }}
                                  >
                                    Sv.{member.level}
                                  </span>
                                </div>
                                <p className="text-[10px]" style={{ color: memberBan ? '#e11d48' : 'var(--text-muted)' }}>
                                  {memberBan
                                    ? `Banlı · ${formatBanRemaining(memberBan, clockNow)}`
                                    : isOnline
                                    ? 'Çevrimiçi'
                                    : `Son görülme ${formatClock(member.lastSeenAtMs)}`}
                                </p>
                              </div>
                            </div>

                            {!isMe && (
                              <div className="shrink-0 flex items-center gap-1.5">
                                {isAdmin && (
                                  memberBan ? (
                                    <button
                                      type="button"
                                      onClick={() => void handleUnbanUser(member.uid, member.username)}
                                      className="min-h-[30px] px-2 rounded-lg border text-[10px] font-semibold cursor-pointer text-emerald-600"
                                      style={{
                                        borderColor: 'rgba(16,185,129,0.45)',
                                        backgroundColor: 'var(--bg-surface)',
                                      }}
                                    >
                                      Aç
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      title="Sohbetten banla"
                                      onClick={() =>
                                        openBanModal({
                                          uid: member.uid,
                                          username: member.username,
                                        })
                                      }
                                      className="min-h-[30px] w-[30px] rounded-lg border inline-flex items-center justify-center cursor-pointer text-rose-500"
                                      style={{
                                        borderColor: 'rgba(225,29,72,0.35)',
                                        backgroundColor: 'var(--bg-surface)',
                                      }}
                                    >
                                      <Ban className="w-3 h-3" />
                                    </button>
                                  )
                                )}
                                {rel?.status === 'accepted' ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveTab('pm');
                                      setActivePairId(rel.pairId);
                                    }}
                                    className="min-h-[30px] px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--accent)',
                                      color: 'var(--accent-contrast)',
                                    }}
                                  >
                                    <Mail className="w-3 h-3" /> PM
                                  </button>
                                ) : rel?.status === 'pending' && rel.recipientUid === authUser.uid ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleRespondRequest(rel.pairId, 'accepted')}
                                    className="min-h-[30px] px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                                  >
                                    <UserCheck className="w-3 h-3" /> Kabul Et
                                  </button>
                                ) : rel?.status === 'pending' ? (
                                  <span
                                    className="text-[10px] font-medium px-2"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    Bekliyor
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={friendActionBusy === member.uid}
                                    onClick={() =>
                                      void handleAddFriend({
                                        uid: member.uid,
                                        username: member.username,
                                        level: member.level,
                                      })
                                    }
                                    className="min-h-[30px] px-2.5 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      borderColor: 'var(--accent)',
                                      color: 'var(--accent)',
                                    }}
                                  >
                                    <UserPlus className="w-3 h-3" /> Ekle / PM
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Inline Moderation Ban Sheet */}
              {isAdmin && banTarget && (
                <div
                  className="p-3 border-t shrink-0 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'rgba(225, 29, 72, 0.35)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold inline-flex items-center gap-1.5 text-rose-500 truncate">
                      <Ban className="w-3.5 h-3.5 shrink-0" />
                      {banTarget.username} — Sohbetten Banla
                    </p>
                    <button
                      type="button"
                      onClick={() => setBanTarget(null)}
                      aria-label="İptal"
                      className="w-6 h-6 rounded-md inline-flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Duration selector */}
                  <div className="flex flex-wrap gap-1.5">
                    {CHAT_BAN_DURATIONS.map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => setBanDurationKey(d.key)}
                        className="px-2 py-1 rounded-md border text-[10px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: banDurationKey === d.key ? '#e11d48' : 'var(--bg-subtle)',
                          borderColor: banDurationKey === d.key ? '#e11d48' : 'var(--border-hairline)',
                          color: banDurationKey === d.key ? '#ffffff' : 'var(--text-primary)',
                        }}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  {/* Quick reasons */}
                  <div className="flex flex-wrap gap-1">
                    {CHAT_BAN_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setBanReason(r)}
                        className="px-2 py-0.5 rounded border text-[9px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: banReason === r ? 'rgba(225,29,72,0.12)' : 'transparent',
                          borderColor: banReason === r ? 'rgba(225,29,72,0.4)' : 'var(--border-hairline)',
                          color: banReason === r ? '#e11d48' : 'var(--text-muted)',
                        }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={banReason}
                    maxLength={CHAT_BAN_LIMITS.REASON_MAX}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="Ban sebebi..."
                    className="w-full h-8 px-2.5 rounded-lg border text-[11px] outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />

                  {banTarget.messageId && (
                    <label className="flex items-center gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={banDeleteMessage}
                        onChange={(e) => setBanDeleteMessage(e.target.checked)}
                        className="accent-rose-600"
                      />
                      <span>Bu kişinin mesajını da hemen sil</span>
                    </label>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setBanTarget(null)}
                      className="h-8 px-3 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      disabled={banBusy}
                      onClick={() => void handleConfirmBan()}
                      className="h-8 px-3 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {banBusy ? 'Uygulanıyor...' : 'Banla'}
                    </button>
                  </div>
                </div>
              )}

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
            </>
          )}
        </section>
      )}

      {/* Desktop Floating Bottom-Right Launcher (Mobile uses the X-style bottom bar Messages icon) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Topluluk sohbetini gizle' : 'Topluluk sohbetini aç'}
        className="pointer-events-auto hidden md:inline-flex relative h-12 px-4 rounded-2xl border items-center gap-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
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
        {totalBadgeCount > 0 && !open && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-num flex items-center justify-center shadow">
            {totalBadgeCount}
          </span>
        )}
      </button>
    </div>
  );
};
