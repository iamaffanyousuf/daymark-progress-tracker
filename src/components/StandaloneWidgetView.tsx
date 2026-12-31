import React from 'react';
import {ArrowLeft, Check} from 'lucide-react';
import {Goal} from '../types';
import {ACCENT_STYLES, GENERATED_IMAGES, QUOTES} from '../data/presets';
import {
  getCurrentStreak,
  getGoalDisplayCount,
  getGoalProgressPercent,
  getTodayKey,
} from '../utils/dates';
import {ProgressRing} from './ProgressRing';

interface StandaloneWidgetViewProps {
  goal: Goal;
  isDark: boolean;
  onToggleCheckIn: (goalId: string, dateKey: string) => void;
  onExit: () => void;
}

export const StandaloneWidgetView: React.FC<StandaloneWidgetViewProps> = ({
  goal,
  isDark,
  onToggleCheckIn,
  onExit,
}) => {
  const today = getTodayKey();
  const accent = ACCENT_STYLES[goal.accent];
  const accentHex = isDark ? accent.darkHex : accent.hex;
  const count = getGoalDisplayCount(goal, today);
  const streak = getCurrentStreak(goal, today);
  const pct = getGoalProgressPercent(goal, today);
  const checkedToday = goal.checkedDates.includes(today);
  const nextBenefit = [...goal.benefits]
    .sort((a, b) => a.day - b.day)
    .find((b) => count < b.day);
  const quote =
    goal.customQuotes && goal.customQuotes.length > 0
      ? goal.customQuotes[count % goal.customQuotes.length]
      : QUOTES.find((q) => q.categories.includes(goal.category)) || QUOTES[0];

  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-center p-6 bg-[#F3F5F6] dark:bg-[#0B0D0F] text-[#111618] dark:text-[#EEF2F4]">
      {isDark && (
        <img
          src={GENERATED_IMAGES.darkSlate}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none"
        />
      )}

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="rounded-[32px] bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-8 shadow-2xl space-y-6">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-[#647077] dark:text-[#8E9AA3]">
              Daymark · {goal.category}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#647077] dark:text-[#8E9AA3]">
              {pct}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-6">
            <div>
              <div className="text-6xl font-bold font-display tabular-nums tracking-tight leading-none">
                Day {count}
              </div>
              <p className="mt-2 text-sm text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                of {goal.targetDays} days · {streak}d streak
              </p>
            </div>
            <ProgressRing percent={pct} size={76} strokeWidth={5.5} color={accentHex} />
          </div>

          <div>
            <h1 className="text-xl font-semibold">{goal.title}</h1>
            {nextBenefit && (
              <p className="mt-1.5 text-xs text-[#647077] dark:text-[#8E9AA3]">
                Next benefit at Day {nextBenefit.day}: {nextBenefit.title}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleCheckIn(goal.id, today)}
            className={`w-full py-3.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
              checkedToday
                ? 'bg-[#EEF2F4] dark:bg-[#222A30] text-[#111618] dark:text-[#EEF2F4]'
                : 'text-white'
            }`}
            style={!checkedToday ? {backgroundColor: accentHex} : undefined}
          >
            <Check className="w-4 h-4" />
            {checkedToday ? 'Checked in today' : `Check in Day ${Math.max(1, count + 1)}`}
          </button>

          <p className="pt-4 border-t border-[#EDF0F2] dark:border-[#222A30] text-xs italic text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
            &ldquo;{quote.text}&rdquo; — {quote.author}
          </p>
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Open full Daymark app
          </button>
        </div>
      </div>
    </div>
  );
};
