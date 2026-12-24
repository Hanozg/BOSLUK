import React, { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Coffee, Heart, Sparkles } from 'lucide-react';
import type { WeeklyChallengeRecord } from '../types/bosluk';

interface WeeklyChallengesViewProps {
  challenge: WeeklyChallengeRecord;
  totalCompletedWeeks: number;
  onClaimBonus: () => Promise<void> | void;
}

export const WeeklyChallengesView: React.FC<WeeklyChallengesViewProps> = ({
  challenge,
  totalCompletedWeeks,
  onClaimBonus,
}) => {
  const [claiming, setClaiming] = useState(false);

  const goals = [
    {
      id: 'cards',
      title: '1 Kitap veya Dizi kartı tamamla',
      hint: 'Keşfet sayfasından bir Kitap veya Dizi önerisini tamamlandı olarak işaretle.',
      current: Math.min(1, challenge.cardsDone),
      target: 1,
      Icon: BookOpen,
    },
    {
      id: 'jar',
      title: '2 gün Mutluluk Kavanozu’na not bırak',
      hint: 'Günlük sekmesindeki kavanoza iki farklı günde birer cümle yaz.',
      current: Math.min(2, challenge.jarDays),
      target: 2,
      Icon: Heart,
    },
    {
      id: 'focus',
      title: '1 kez Odak Modu (Çay/Kahve) tamamla',
      hint: 'Oyunlar > Odak Modu sekmesinde bir demleme molasını sonuna kadar götür.',
      current: Math.min(1, challenge.focusDone),
      target: 1,
      Icon: Coffee,
    },
  ];

  const allDone = goals.every((g) => g.current >= g.target);
  const doneCount = goals.filter((g) => g.current >= g.target).length;

  const handleClaim = async () => {
    if (!allDone || challenge.bonusClaimed || claiming) return;
    setClaiming(true);
    try {
      await onClaimBonus();
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="rounded-3xl border p-6 sm:p-8 space-y-6"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--accent)' }}>
            Hafta {challenge.weekKey} · Her Pazartesi Yenilenir
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Haftalık Mini Meydan Okuma
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Rekabet yok, sıralama yok. Üç küçük hedefi tamamladığında <strong>+50 XP</strong> ve{' '}
            <strong>Haftanın Ritmi</strong> rozetini kazanırsın.
          </p>
        </div>

        <div
          className="px-4 py-2.5 rounded-2xl border text-center shrink-0 self-start"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="text-lg font-bold" style={{ color: 'var(--accent)' }}>
            {doneCount}/3
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            tamamlandı
          </div>
        </div>
      </div>

      <div className="space-y-3.5">
        {goals.map((goal) => {
          const pct = Math.min(100, Math.round((goal.current / goal.target) * 100));
          const finished = goal.current >= goal.target;
          const Icon = goal.Icon;
          return (
            <div
              key={goal.id}
              className="rounded-2xl border p-4 sm:p-5 transition-colors"
              style={{
                borderColor: finished ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: finished ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {finished ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {goal.title}
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {goal.hint}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold shrink-0" style={{ color: finished ? 'var(--accent)' : 'var(--text-muted)' }}>
                  {goal.current}/{goal.target}
                </span>
              </div>

              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Reward Footer */}
      <div
        className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          borderColor: allDone ? 'var(--accent)' : 'var(--border-hairline)',
          backgroundColor: 'var(--bg-canvas)',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
          >
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Haftanın Ritmi Rozeti &amp; +50 XP
            </div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {totalCompletedWeeks > 0
                ? `Şimdiye kadar ${totalCompletedWeeks} haftayı sakin temponda tamamladın.`
                : '3 hedefin tamamı dolduğunda ödülünü buradan alabilirsin.'}
            </div>
          </div>
        </div>

        {challenge.bonusClaimed ? (
          <div
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
          >
            <CheckCircle2 className="w-4 h-4" />
            Bu Haftanın Ödülü Alındı
          </div>
        ) : (
          <button
            type="button"
            disabled={!allDone || claiming}
            onClick={() => void handleClaim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-45 shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Sparkles className="w-4 h-4" />
            {claiming ? 'Alınıyor...' : '+50 XP Ödülünü Al'}
          </button>
        )}
      </div>
    </div>
  );
};
