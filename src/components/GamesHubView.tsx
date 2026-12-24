import React from 'react';
import { Coffee, Grid3X3, HelpCircle, LayoutGrid, Target } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  DailyGuessQuestionRecord,
  DailyGuessResultRecord,
  FocusSessionRecord,
  UserProfileData,
  WeeklyChallengeRecord,
} from '../types/bosluk';
import { CalmMemoryGame } from './CalmMemoryGame';
import { FocusBrewView, type FocusBrewController } from './FocusBrewView';
import { ThreeClueGuessView } from './ThreeClueGuessView';
import { WeeklyChallengesView } from './WeeklyChallengesView';
import { WordleView } from './WordleView';

export type GameSubTab = 'focus' | 'wordle' | 'memory' | 'guess' | 'weekly';

interface GamesHubViewProps {
  dateKey: string;
  activeSubTab: GameSubTab;
  onChangeSubTab: (tab: GameSubTab) => void;
  focusBrew: FocusBrewController;
  recentFocusSessions: FocusSessionRecord[];
  onMemoryRoundComplete: (params: { xpEarned: number; label: string }) => Promise<void> | void;
  adminGuessQuestions: DailyGuessQuestionRecord[];
  todayGuessResult: DailyGuessResultRecord | null;
  onFinishGuessDay: (result: Omit<DailyGuessResultRecord, 'createdAtMs'>) => Promise<void> | void;
  weeklyChallenge: WeeklyChallengeRecord;
  totalCompletedWeeks: number;
  onClaimWeeklyBonus: () => Promise<void> | void;
  wordleAuthUser: User | null;
  wordleProfile: UserProfileData;
  onWordleSignIn: () => Promise<void>;
  wordleAuthBusy?: boolean;
  onOpenReminders?: () => void;
  remindersEnabled?: boolean;
  onWordleGameFinished?: (won: boolean) => void;
}

const SUB_TABS: { id: GameSubTab; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'focus', label: 'Odak Modu', Icon: Coffee },
  { id: 'wordle', label: 'Kelime', Icon: Grid3X3 },
  { id: 'memory', label: 'Huzurlu Hafıza', Icon: LayoutGrid },
  { id: 'guess', label: '3 İpucunda Bil', Icon: HelpCircle },
  { id: 'weekly', label: 'Haftalık Hedefler', Icon: Target },
];

export const GamesHubView: React.FC<GamesHubViewProps> = ({
  dateKey,
  activeSubTab,
  onChangeSubTab,
  focusBrew,
  recentFocusSessions,
  onMemoryRoundComplete,
  adminGuessQuestions,
  todayGuessResult,
  onFinishGuessDay,
  weeklyChallenge,
  totalCompletedWeeks,
  onClaimWeeklyBonus,
  wordleAuthUser,
  wordleProfile,
  onWordleSignIn,
  wordleAuthBusy = false,
  onOpenReminders,
  remindersEnabled = false,
  onWordleGameFinished,
}) => {
  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Dinlenme &amp; Oyun
        </h1>
        <p className="text-sm mt-1.5 max-w-2xl" style={{ color: 'var(--text-muted)' }}>
          Sakin molalar, günlük kelime bulmacası, reklamsız mini oyunlar ve haftalık yumuşak hedefler. Buradaki her küçük adım merkezi XP’ne ve ağacına işlenir.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {SUB_TABS.map(({ id, label, Icon }) => {
          const active = activeSubTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSubTab(id)}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-2xl border text-xs sm:text-sm font-semibold cursor-pointer transition-all"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: active ? 'var(--bg-surface)' : 'var(--bg-subtle)',
                color: active ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {activeSubTab === 'focus' && (
        <FocusBrewView
          controller={focusBrew}
          recentSessions={recentFocusSessions}
        />
      )}

      {activeSubTab === 'wordle' && (
        <WordleView
          authUser={wordleAuthUser}
          profile={wordleProfile}
          onSignIn={onWordleSignIn}
          authBusy={wordleAuthBusy}
          onOpenReminders={onOpenReminders}
          remindersEnabled={remindersEnabled}
          onGameFinished={onWordleGameFinished}
        />
      )}

      {activeSubTab === 'memory' && (
        <CalmMemoryGame onRoundComplete={onMemoryRoundComplete} />
      )}

      {activeSubTab === 'guess' && (
        <ThreeClueGuessView
          dateKey={dateKey}
          adminQuestions={adminGuessQuestions}
          todayResult={todayGuessResult}
          onFinishDay={onFinishGuessDay}
        />
      )}

      {activeSubTab === 'weekly' && (
        <WeeklyChallengesView
          challenge={weeklyChallenge}
          totalCompletedWeeks={totalCompletedWeeks}
          onClaimBonus={onClaimWeeklyBonus}
        />
      )}
    </div>
  );
};
