import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCheck,
  Code2,
  Coffee,
  Coins,
  Copy,
  Feather,
  Inbox,
  LogIn,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TreePine,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  isDeveloperAdmin,
  loadContactMessages,
  markContactMessageStatus,
  removeContactMessage,
  submitContactMessage,
} from '../services/userStore';
import { BLUEPRINT_LIMITS, type ContactMessageRecord } from '../types/bosluk';

const COFFEE_CHOICES: Array<{
  id: string;
  label: ContactMessageRecord['coffeeType'];
  note: string;
}> = [
  { id: 'espresso', label: 'Espresso', note: 'Hızlı bir enerji desteği' },
  { id: 'filtre', label: 'Filtre Kahve', note: 'Uzun kodlama seansları için' },
  { id: 'turk', label: 'Türk Kahvesi', note: 'Kırk yıl hatırlı destek' },
];

interface AboutViewProps {
  authUser: User | null;
  profileUsername: string;
  onSignIn: () => Promise<void>;
  authBusy?: boolean;
}

export const AboutView: React.FC<AboutViewProps> = ({
  authUser,
  profileUsername,
  onSignIn,
  authBusy = false,
}) => {
  const [coffeeModalOpen, setCoffeeModalOpen] = useState(false);
  const [selectedCoffee, setSelectedCoffee] = useState<string>('turk');
  const [senderName, setSenderName] = useState(profileUsername || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [copied, setCopied] = useState(false);

  // Developer Inbox / Sent Messages state
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [busyMsgId, setBusyMsgId] = useState<string | null>(null);

  const isAdmin = isDeveloperAdmin(authUser);

  const chosenCoffeeLabel: ContactMessageRecord['coffeeType'] =
    COFFEE_CHOICES.find((c) => c.id === selectedCoffee)?.label || 'Türk Kahvesi';

  useEffect(() => {
    if (profileUsername && !senderName) {
      setSenderName(profileUsername);
    }
  }, [profileUsername, senderName]);

  const refreshMessages = useCallback(async () => {
    if (!authUser) {
      setMessages([]);
      return;
    }
    setLoadingInbox(true);
    try {
      const rows = await loadContactMessages(authUser);
      setMessages(rows);
    } catch {
      // ignore read failure silently
    } finally {
      setLoadingInbox(false);
    }
  }, [authUser]);

  useEffect(() => {
    void refreshMessages();
  }, [refreshMessages]);

  const handleCopyContact = async () => {
    const body = message.trim()
      ? ` Notum: "${message.trim()}"`
      : '';
    const template = `Merhaba Yüksel Kaya, BOŞLUK projesine destek olmak ve bir ${chosenCoffeeLabel} ısmarlamak için iletişime geçiyorum!${body}`;
    try {
      await navigator.clipboard.writeText(template);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!authUser) {
      setSubmitError('Mesajı doğrudan geliştiricinin gelen kutusuna iletmek için Google ile giriş yap.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await submitContactMessage(
        authUser,
        senderName.trim() || profileUsername || 'Misafir',
        chosenCoffeeLabel,
        message.trim() || `${chosenCoffeeLabel} ile destek olmak istiyorum!`
      );
      setMessages((prev) => [saved, ...prev]);
      setSubmitted(true);
      setMessage('');
    } catch {
      setSubmitError('Mesaj kaydedilemedi. Lütfen tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRead = async (msgId: string) => {
    setBusyMsgId(msgId);
    try {
      await markContactMessageStatus(msgId, 'read');
      setMessages((prev) =>
        prev.map((m) => (m.messageId === msgId ? { ...m, status: 'read' } : m))
      );
    } finally {
      setBusyMsgId(null);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    setBusyMsgId(msgId);
    try {
      await removeContactMessage(msgId);
      setMessages((prev) => prev.filter((m) => m.messageId !== msgId));
    } finally {
      setBusyMsgId(null);
    }
  };

  const unreadCount = messages.filter((m) => m.status === 'new').length;

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Editorial Intro */}
      <section className="space-y-2.5">
        <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
          Hakkında · BOŞLUK
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight max-w-2xl">
          Boş vakitleri keyifli keşiflere dönüştüren canlı kart kütüphanesi.
        </h1>
        <p
          className="text-sm sm:text-base leading-relaxed max-w-2xl"
          style={{ color: 'var(--text-secondary)' }}
        >
          BOŞLUK; kitap, film, dizi, yemek, satranç, spor, sudoku ve örgü alanlarında hem özenle
          seçilmiş Türkçe rehberleri hem de web üzerinden otomatik çekilen afiş ve kapakları tek
          bir etkileşimli deneyimde buluşturur.
        </p>
      </section>

      {/* Fairytale Handwritten Credits Section — Fikir Sahibi & Yazılımcılar */}
      <section
        className="relative overflow-hidden rounded-3xl border p-6 sm:p-9 space-y-8"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        {/* Soft storybook ambient aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 w-64 h-64 rounded-full blur-3xl opacity-25"
          style={{ background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-16 w-72 h-72 rounded-full blur-3xl opacity-20"
          style={{ background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)' }}
        />

        {/* Delicate storybook header */}
        <div className="relative text-center space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            <span className="font-handwriting text-xl sm:text-2xl tracking-wide">
              Bu masalın ardındaki isimler
            </span>
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center justify-center gap-3 pt-1 opacity-55" aria-hidden="true">
            <span className="h-px w-16" style={{ backgroundColor: 'var(--accent)' }} />
            <Feather className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span className="h-px w-16" style={{ backgroundColor: 'var(--accent)' }} />
          </div>
        </div>

        {/* Fikir Sahibi — Yüksel Kaya */}
        <div
          className="relative rounded-2xl border p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-4 sm:gap-5">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 font-handwriting text-3xl font-bold border shadow-sm"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
              }}
            >
              YK
            </div>
            <div className="space-y-0.5">
              <p
                className="font-handwriting text-xl leading-none font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                ✦ Fikir Sahibi &amp; Vizyoner
              </p>
              <h2
                className="font-handwriting text-4xl sm:text-[42px] font-bold leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Yüksel Kaya
              </h2>
              <p
                className="font-handwriting text-lg sm:text-xl leading-snug max-w-md pt-0.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                BOŞLUK hayalini kuran, bu sıcak keşif köşesine ruhunu ve ilk kıvılcımını veren isim.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setSubmitError('');
                setCoffeeModalOpen(true);
              }}
              className="min-h-[46px] w-full md:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Coffee className="w-4 h-4 shrink-0" />
              <span>Bir kahve için iletişime geç</span>
            </button>
          </div>
        </div>

        {/* Yazılımcılar — Oğuz Han Özgür & Atakan Avsever */}
        <div className="relative space-y-4">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px flex-1 max-w-[100px] opacity-40" style={{ backgroundColor: 'var(--border-strong)' }} />
            <span
              className="font-handwriting text-2xl sm:text-3xl font-bold inline-flex items-center gap-2"
              style={{ color: 'var(--accent)' }}
            >
              <Code2 className="w-4 h-4" />
              Yazılımcılar
            </span>
            <span className="h-px flex-1 max-w-[100px] opacity-40" style={{ backgroundColor: 'var(--border-strong)' }} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                initials: 'OH',
                name: 'Oğuz Han Özgür',
                role: 'Lead Developer · Mimar & Geliştirici',
                note: 'Sayfaların büyüsünü, arayüzleri ve canlı sistemleri ince ince dokuyan geliştirici.',
              },
              {
                initials: 'AA',
                name: 'Atakan Avsever',
                role: 'Software Developer · Kod & Sistem',
                note: 'Altyapıya güç katan, fikirleri akıcı ve yaşayan deneyime dönüştüren geliştirici.',
              },
            ].map((dev) => (
              <div
                key={dev.name}
                className="rounded-2xl border p-5 flex items-start gap-4 transition-transform duration-300 hover:-translate-y-0.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 font-handwriting text-2xl font-bold border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--accent)',
                  }}
                >
                  {dev.initials}
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p
                    className="font-handwriting text-lg font-semibold leading-none"
                    style={{ color: 'var(--accent)' }}
                  >
                    ✧ {dev.role}
                  </p>
                  <h3
                    className="font-handwriting text-3xl sm:text-4xl font-bold leading-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {dev.name}
                  </h3>
                  <p
                    className="font-handwriting text-lg leading-snug pt-0.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {dev.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Finansman — Berke Algün */}
        <div className="relative space-y-4">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px flex-1 max-w-[100px] opacity-40" style={{ backgroundColor: 'var(--border-strong)' }} />
            <span
              className="font-handwriting text-2xl sm:text-3xl font-bold inline-flex items-center gap-2"
              style={{ color: 'var(--accent)' }}
            >
              <Coins className="w-4 h-4" />
              Finansman
            </span>
            <span className="h-px flex-1 max-w-[100px] opacity-40" style={{ backgroundColor: 'var(--border-strong)' }} />
          </div>

          <div
            className="rounded-2xl border p-5 flex items-start gap-4 transition-transform duration-300 hover:-translate-y-0.5 max-w-xl mx-auto"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 font-handwriting text-2xl font-bold border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
              }}
            >
              BA
            </div>
            <div className="space-y-0.5 min-w-0">
              <p
                className="font-handwriting text-lg font-semibold leading-none"
                style={{ color: 'var(--accent)' }}
              >
                ✧ Finansman &amp; Destekçi
              </p>
              <h3
                className="font-handwriting text-3xl sm:text-4xl font-bold leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Berke Algün
              </h3>
              <p
                className="font-handwriting text-lg leading-snug pt-0.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                BOŞLUK&apos;un finansmanını üstlenerek bu projenin ayakta kalmasına ve büyümesine güç veren isim.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Boşluk Korusu & TEMA Vakfı Real Sapling Conditions */}
      <section
        id="tema-kosullari"
        className="rounded-3xl border p-6 sm:p-8 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <TreePine className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold">
              Boşluk Korusu &amp; TEMA Vakfı Fidan Bağışı Koşulları
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Katılım, takip ve bağış süreci hakkında şeffaf bilgilendirme
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Boşluk Korusu&apos;nda her üye kendi seçtiği dijital ağacı günlük küçük alışkanlıklarla
          1 yıl boyunca büyütebilir. Aşağıdaki koşullar sağlandığında kullanıcı adına TEMA Vakfı
          üzerinden 1 gerçek fidan bağışı gerçekleştirilir:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
          {[
            {
              title: '1. Süre & Büyüme Şartı',
              body: 'Ağacın dikim tarihinden itibaren en az 365 gün geçmiş olması ve %100 büyüme seviyesine (3.650 XP) ulaşması gerekir.',
            },
            {
              title: '2. Ceza & Kayıp Yok',
              body: 'Ara verdiğin günlerde ağacın ölmez veya sıfırlanmaz. 3+ gün sulama yapılmazsa yalnızca dinlenme moduna geçer.',
            },
            {
              title: '3. Talep & Doğrulama',
              body: 'İki koşul tamamlandığında Koruluk ekranındaki "Fidan Talebimi Oluştur" butonu açılır ve talep yönetim ekibince incelenir.',
            },
            {
              title: '4. Bağış & Sertifika',
              body: 'Onaylanan her talep için kullanıcı adına 1 adet TEMA Vakfı fidan bağışı yapılır ve dijital sertifika/bağış notu profile işlenir. Her hesap için ilk tamamlanan 1 yıllık ağaç kapsama dahildir.',
            },
          ].map((rule) => (
            <div
              key={rule.title}
              className="rounded-2xl border p-4 space-y-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="font-semibold text-xs" style={{ color: 'var(--accent)' }}>
                {rule.title}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {rule.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Developer Inbox (Visible to Admin) OR Sent Messages (Visible to Signed-In Senders) */}
      {authUser && (isAdmin || messages.length > 0) && (
        <section
          className="rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: isAdmin ? 'var(--accent)' : 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Inbox className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold flex items-center gap-2">
                  {isAdmin ? 'Gelen Mesajlar (Geliştirici Paneli)' : 'Gönderdiğim Destek Mesajları'}
                  {isAdmin && unreadCount > 0 && (
                    <span
                      className="text-[11px] font-mono-num px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      {unreadCount} yeni
                    </span>
                  )}
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {isAdmin
                    ? 'İletişim formundan gelen tüm kahve ve destek mesajları burada canlı listelenir.'
                    : 'Yüksel Kaya’ya ilettiğin mesajların teslim kayıtları.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loadingInbox}
              onClick={() => void refreshMessages()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
              Yenile
            </button>
          </div>

          {messages.length === 0 ? (
            <p
              className="text-sm rounded-xl border p-4 text-center"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              Henüz gelen mesaj yok. Kullanıcılar kahve butonundan mesaj gönderdiğinde burada
              anında görünür.
            </p>
          ) : (
            <div className="space-y-3">
              {messages.map((item) => {
                const isNew = item.status === 'new';
                const formattedDate = item.createdAtIso
                  ? new Date(item.createdAtIso).toLocaleString('tr-TR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Az önce';

                return (
                  <div
                    key={item.messageId}
                    className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: isNew ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-sm">{item.senderName}</span>
                        {item.senderEmail && (
                          <span style={{ color: 'var(--text-muted)' }}>({item.senderEmail})</span>
                        )}
                        <span
                          className="font-semibold px-2 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          {item.coffeeType}
                        </span>
                        <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {formattedDate}
                        </span>
                      </div>
                      <p
                        className="text-sm leading-relaxed break-words"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {item.message}
                      </p>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        {isNew ? (
                          <button
                            type="button"
                            disabled={busyMsgId === item.messageId}
                            onClick={() => void handleMarkRead(item.messageId)}
                            className="min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--success)',
                            }}
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Okundu
                          </button>
                        ) : (
                          <span
                            className="text-[11px] font-medium px-2"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Okundu
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Mesajı sil"
                          disabled={busyMsgId === item.messageId}
                          onClick={() => void handleDeleteMessage(item.messageId)}
                          className="min-h-[34px] min-w-[34px] rounded-lg border inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--danger)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Interactive Coffee Support & Contact Modal */}
      {coffeeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setCoffeeModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <Coffee className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold">Bir Kahve İçin İletişime Geç</h3>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Yüksel Kaya · Fikir Sahibi · Mesajlar doğrudan gelen kutusuna düşer
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setCoffeeModalOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submitted ? (
              <div
                className="rounded-xl border p-5 text-center space-y-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--success)',
                }}
              >
                <div
                  className="w-10 h-10 mx-auto rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--success)' }}
                >
                  <Check className="w-5 h-5" />
                </div>
                <h4 className="font-display font-bold text-lg">
                  Mesajın Yüksel Kaya’ya iletildi{senderName ? `, ${senderName}` : ''}!
                </h4>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  <strong>{chosenCoffeeLabel}</strong> destek mesajın güvenle kaydedildi ve
                  geliştiricinin gelen kutusuna düştü.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCoffeeModalOpen(false)}
                    className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    Tamam
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <span className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                    Kahve Seçimi
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {COFFEE_CHOICES.map((choice) => {
                      const active = selectedCoffee === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => setSelectedCoffee(choice.id)}
                          className="p-3 rounded-xl border text-left cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                          }}
                        >
                          <p
                            className="text-xs font-bold"
                            style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                          >
                            {choice.label}
                          </p>
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {choice.note}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="coffee-sender"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Adın veya Kullanıcı Adın
                  </label>
                  <input
                    id="coffee-sender"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.SENDER_NAME_MAX}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Örn: Oğuzhan"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-sm focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="coffee-note"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Yüksel Kaya’ya Mesajın
                  </label>
                  <textarea
                    id="coffee-note"
                    rows={3}
                    required
                    maxLength={BLUEPRINT_LIMITS.CONTACT_MESSAGE_MAX}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Eline sağlık, yeni fikirlerim ve kahve desteğim için iletişime geçmek istiyorum..."
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none resize-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                {submitError && (
                  <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                    {submitError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyContact()}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Kopyalandı' : 'Metni Kopyala'}
                  </button>

                  {authUser ? (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <Send className="w-4 h-4" />
                      {submitting ? 'Gönderiliyor...' : 'Mesajı Gönder'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void onSignIn()}
                      className="min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <LogIn className="w-4 h-4" />
                      Google ile Giriş Yap & Gönder
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
