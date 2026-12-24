import React, { useMemo, useState } from 'react';
import { Coffee, Flame, Leaf, Send } from 'lucide-react';
import { resolveDailyCampfireQuestion } from '../data/campfirePrompts';
import {
  getLocalCampfireReactions,
  setLocalCampfireReaction,
} from '../services/ritualsService';
import {
  RITUAL_LIMITS,
  type CampfireAnswerRecord,
  type CampfireQuestionRecord,
  type CampfireReactionType,
} from '../types/bosluk';

interface CampfireCardProps {
  dateKey: string;
  currentUid: string | null;
  adminQuestions: CampfireQuestionRecord[];
  answers: CampfireAnswerRecord[];
  onSubmitAnswer: (text: string) => Promise<void> | void;
  onReact: (targetUid: string, reaction: CampfireReactionType, delta: 1 | -1) => Promise<void> | void;
}

const REACTION_META: { key: CampfireReactionType; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { key: 'tea', label: 'Çay', Icon: Coffee },
  { key: 'leaf', label: 'Yaprak', Icon: Leaf },
  { key: 'fire', label: 'Ateş', Icon: Flame },
];

export const CampfireCard: React.FC<CampfireCardProps> = ({
  dateKey,
  currentUid,
  adminQuestions,
  answers,
  onSubmitAnswer,
  onReact,
}) => {
  const question = useMemo(
    () => resolveDailyCampfireQuestion(dateKey, adminQuestions),
    [dateKey, adminQuestions]
  );

  const myAnswer = useMemo(() => {
    const id = currentUid || 'guest_local';
    return answers.find((a) => a.uid === id) || null;
  }, [answers, currentUid]);

  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reactionTick, setReactionTick] = useState(0);

  const handleSubmit = async () => {
    const clean = text.trim();
    if (!clean || myAnswer || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitAnswer(clean);
      setText('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReaction = async (targetUid: string, key: CampfireReactionType) => {
    const state = getLocalCampfireReactions(dateKey, targetUid);
    const nextActive = !state[key];
    setLocalCampfireReaction(dateKey, targetUid, key, nextActive);
    setReactionTick((t) => t + 1);
    await onReact(targetUid, key, nextActive ? 1 : -1);
  };

  return (
    <section
      className="rounded-3xl border p-5 sm:p-6 space-y-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      data-reaction-tick={reactionTick}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
        >
          <Flame className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            Gece Lambası · Günün Sorusu
          </div>
          <h3 className="font-display text-lg sm:text-xl font-bold mt-0.5 leading-snug" style={{ color: 'var(--text-primary)' }}>
            {question}
          </h3>
        </div>
      </div>

      {myAnswer ? (
        <div
          className="rounded-2xl border px-4 py-3 text-sm"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
        >
          <span className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--accent)' }}>
            Bugünkü cevabın (+10 XP alındı)
          </span>
          {myAnswer.text}
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              maxLength={RITUAL_LIMITS.CAMPFIRE_ANSWER_MAX}
              placeholder="Tek bir kısa cevap bırak (+10 XP)..."
              className="flex-1 px-4 py-2.5 rounded-2xl border text-sm outline-none"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              disabled={!text.trim() || submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Send className="w-3.5 h-3.5" />
              Paylaş
            </button>
          </div>
          <div className="text-[11px] text-right" style={{ color: 'var(--text-muted)' }}>
            {text.length}/{RITUAL_LIMITS.CAMPFIRE_ANSWER_MAX}
          </div>
        </div>
      )}

      {answers.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
          {answers.slice(0, 6).map((ans) => {
            const localState = getLocalCampfireReactions(dateKey, ans.uid);
            return (
              <div
                key={ans.uid}
                className="rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <div>
                  <div className="text-[11px] font-semibold mb-1" style={{ color: 'var(--accent)' }}>
                    {ans.authorName}
                  </div>
                  <p className="text-xs leading-relaxed break-words" style={{ color: 'var(--text-primary)' }}>
                    {ans.text}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {REACTION_META.map(({ key, label, Icon }) => {
                    const active = localState[key];
                    const count = ans.reactions[key] || 0;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void handleReaction(ans.uid, key)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                          backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                        aria-label={label}
                        title={label}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
