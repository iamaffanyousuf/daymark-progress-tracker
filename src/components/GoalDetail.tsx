import React, {useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  BenefitMilestone,
  DailyInsight,
  Goal,
  GoalDetailTab,
  GoalMode,
  GoalQuote,
  JournalEntry,
  MoodLevel,
  ProgressPhotoMeta,
} from '../types';
import {ACCENT_STYLES, MILESTONE_BADGES, QUOTES} from '../data/presets';
import {generateGoalInsights} from '../utils/ai';
import {
  formatFullDate,
  formatShortDate,
  getBestStreak,
  getCurrentStreak,
  getGoalDayNumber,
  getGoalDisplayCount,
  getGoalProgressPercent,
  getRecentDays,
  getTargetDateKey,
  getTodayKey,
  getWeekdayShort,
} from '../utils/dates';
import {compressImageFile} from '../utils/image';
import {ProgressRing} from './ProgressRing';
import {Heatmap} from './Heatmap';
import {TrendAreaChart, WeeklyBarChart} from './Charts';
import {PhotoCompare} from './PhotoCompare';
import {BadgeEmblem} from './BadgeEmblem';

interface GoalDetailProps {
  goal: Goal;
  journals: JournalEntry[];
  photos: ProgressPhotoMeta[];
  photoUrls: Record<string, string>;
  isDark: boolean;
  onBack: () => void;
  onToggleCheckIn: (goalId: string, dateKey: string) => void;
  onToggleRoutineItem: (goalId: string, dateKey: string, itemId: string) => void;
  onResetStreak: (goalId: string, note: string) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goalId: string) => void;
  onAddJournal: (entry: JournalEntry, newPhotos: {meta: ProgressPhotoMeta; dataUrl: string}[]) => void;
  onDeleteJournal: (journalId: string) => void;
  onDeletePhoto: (photoId: string) => void;
  onAddBenefit: (goalId: string, day: number, title: string, description: string) => void;
  onUpdateGoalAi: (
    goalId: string,
    updates: {
      benefits?: BenefitMilestone[];
      customQuotes?: GoalQuote[];
      dailyInsight?: DailyInsight;
    }
  ) => void;
}

const MOOD_LABELS: Record<MoodLevel, string> = {
  1: 'Rough',
  2: 'Low',
  3: 'Steady',
  4: 'Good',
  5: 'Strong',
};

export const GoalDetail: React.FC<GoalDetailProps> = ({
  goal,
  journals,
  photos,
  photoUrls,
  isDark,
  onBack,
  onToggleCheckIn,
  onToggleRoutineItem,
  onResetStreak,
  onEdit,
  onDelete,
  onAddJournal,
  onDeleteJournal,
  onDeletePhoto,
  onAddBenefit,
  onUpdateGoalAi,
}) => {
  const today = getTodayKey();
  const [tab, setTab] = useState<GoalDetailTab>('timeline');
  const [showResetBox, setShowResetBox] = useState(false);
  const [resetNote, setResetNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Journal composer state
  const [note, setNote] = useState('');
  const [mood, setMood] = useState<MoodLevel>(4);
  const [tagsInput, setTagsInput] = useState('');
  const [journalDate, setJournalDate] = useState(today);
  const [pendingPhotos, setPendingPhotos] = useState<{caption: string; dataUrl: string}[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Inline benefit adder
  const [showAddBenefit, setShowAddBenefit] = useState(false);
  const [newBenDay, setNewBenDay] = useState(7);
  const [newBenTitle, setNewBenTitle] = useState('');
  const [newBenDesc, setNewBenDesc] = useState('');

  // AI generation state
  const [aiLoading, setAiLoading] = useState<'none' | 'daily' | 'benefits' | 'quotes'>('none');
  const [aiError, setAiError] = useState('');
  const [quoteIdx, setQuoteIdx] = useState(0);

  const accent = ACCENT_STYLES[goal.accent];
  const accentHex = isDark ? accent.darkHex : accent.hex;

  const isCheckedToday = goal.checkedDates.includes(today);
  const currentStreak = getCurrentStreak(goal, today);
  const bestStreak = getBestStreak(goal);
  const progressCount = getGoalDisplayCount(goal, today);
  const percent = getGoalProgressPercent(goal, today);
  const targetDate = getTargetDateKey(goal);
  const todayRoutine = goal.routineLog[today] || [];

  const goalJournals = useMemo(
    () =>
      journals
        .filter((j) => j.goalId === goal.id)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt < a.createdAt ? 1 : -1)),
    [journals, goal.id]
  );

  const goalPhotos = useMemo(
    () =>
      photos
        .filter((p) => p.goalId === goal.id)
        .sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : a.dayNumber - b.dayNumber)),
    [photos, goal.id]
  );

  const sortedBenefits = useMemo(
    () => [...goal.benefits].sort((a, b) => a.day - b.day),
    [goal.benefits]
  );

  const unlockedBenefits = sortedBenefits.filter((b) => progressCount >= b.day);
  const nextBenefit = sortedBenefits.find((b) => progressCount < b.day);

  const matchingQuotes = useMemo(() => {
    if (goal.customQuotes && goal.customQuotes.length > 0) return goal.customQuotes;
    return QUOTES.filter((q) => q.categories.includes(goal.category));
  }, [goal.category, goal.customQuotes]);

  const quotePool = matchingQuotes.length > 0 ? matchingQuotes : QUOTES;
  const featuredQuote = quotePool[(progressCount + quoteIdx) % quotePool.length];

  const handleGenerateAiSection = async (requestType: 'daily' | 'benefits' | 'quotes') => {
    setAiError('');
    setAiLoading(requestType);
    try {
      const currentDayNum = Math.max(1, progressCount || getGoalDayNumber(goal, today));
      const res = await generateGoalInsights({
        title: goal.title,
        description: goal.description,
        category: goal.category,
        mode: goal.mode,
        targetDays: goal.targetDays,
        currentDay: currentDayNum,
        requestType,
        refresh: true,
      });
      const updates: {
        benefits?: BenefitMilestone[];
        customQuotes?: GoalQuote[];
        dailyInsight?: DailyInsight;
      } = {};
      if (res.benefits && res.benefits.length > 0) {
        updates.benefits = res.benefits.map((b, i) => ({
          id: `bn-${Date.now()}-${i}`,
          day: b.day,
          title: b.title,
          description: b.description,
        }));
      }
      if (res.quotes && res.quotes.length > 0) {
        updates.customQuotes = res.quotes;
        setQuoteIdx(0);
      }
      if (res.dailyFocus) {
        updates.dailyInsight = {
          day: res.dailyFocus.day,
          date: today,
          headline: res.dailyFocus.headline,
          body: res.dailyFocus.body,
        };
      }
      onUpdateGoalAi(goal.id, updates);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate AI content.');
    } finally {
      setAiLoading('none');
    }
  };

  const heatmapCounts = useMemo(() => {
    const map: Record<string, number> = {};
    goal.checkedDates.forEach((d) => {
      map[d] = 1;
    });
    return map;
  }, [goal.checkedDates]);

  const weeklyBars = useMemo(() => {
    const days = getRecentDays(7, today);
    return days.map((d) => ({
      label: getWeekdayShort(d),
      value: goal.checkedDates.includes(d) ? 1 : 0,
      maxValue: 1,
    }));
  }, [goal.checkedDates, today]);

  const cumulativeSeries = useMemo(() => {
    const days = getRecentDays(Math.min(30, Math.max(7, getGoalDayNumber(goal, today))), today);
    const set = new Set(goal.checkedDates);
    let running = goal.checkedDates.filter((d) => d < days[0]).length;
    return days.map((d) => {
      if (set.has(d)) running += 1;
      return {dateKey: d, value: running};
    });
  }, [goal, today]);

  const moodSeries = useMemo(() => {
    return [...goalJournals]
      .sort((a, b) => (a.date > b.date ? 1 : -1))
      .map((j) => ({dateKey: j.date, value: j.mood}));
  }, [goalJournals]);

  const streakBadges = MILESTONE_BADGES.filter((b) => b.kind === 'streak');

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files.slice(0, 3)) {
        const compressed = await compressImageFile(file);
        setPendingPhotos((prev) => [...prev, {caption: '', dataUrl: compressed}]);
      }
    } catch {
      // Ignore invalid files quietly
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim() && pendingPhotos.length === 0) return;
    const entryId = `j-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const dayNum = Math.max(1, getGoalDayNumber(goal, journalDate));
    const newPhotos = pendingPhotos.map((p, idx) => {
      const pid = `ph-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
      return {
        meta: {
          id: pid,
          goalId: goal.id,
          date: journalDate,
          caption: p.caption.trim() || `Day ${dayNum} progress photo`,
          dayNumber: dayNum,
        } satisfies ProgressPhotoMeta,
        dataUrl: p.dataUrl,
      };
    });
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 6);

    const entry: JournalEntry = {
      id: entryId,
      goalId: goal.id,
      date: journalDate,
      note: note.trim() || `Added ${newPhotos.length} progress photo${newPhotos.length > 1 ? 's' : ''}.`,
      mood,
      tags,
      photoIds: newPhotos.map((np) => np.meta.id),
      createdAt: new Date().toISOString(),
    };

    onAddJournal(entry, newPhotos);
    setNote('');
    setTagsInput('');
    setPendingPhotos([]);
    setMood(4);
    setJournalDate(today);
  };

  const handleAddBenefitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBenTitle.trim()) return;
    onAddBenefit(goal.id, Math.max(1, Number(newBenDay) || 1), newBenTitle.trim(), newBenDesc.trim());
    setNewBenTitle('');
    setNewBenDesc('');
    setShowAddBenefit(false);
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Back + Actions bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4] transition-colors min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          All goals
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(goal)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#1E252B] transition-colors whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete goal"
              className="p-2 rounded-lg text-[#8E9AA3] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1414] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onDelete(goal.id)}
                className="px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-medium whitespace-nowrap"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1.5 text-xs text-[#647077] dark:text-[#8E9AA3]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hero summary */}
      <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#647077] dark:text-[#8E9AA3]">
              <span>{goal.category}</span>
              <span aria-hidden="true">·</span>
              <span>{goal.mode === GoalMode.ABSTAIN ? 'Habit reset' : 'Daily streak'}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Started {formatShortDate(goal.startDate)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Target {formatShortDate(targetDate)}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4] text-balance">
              {goal.title}
            </h1>

            {goal.description && (
              <p className="text-sm text-[#647077] dark:text-[#8E9AA3] leading-relaxed max-w-xl">
                {goal.description}
              </p>
            )}

            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onToggleCheckIn(goal.id, today)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
                  isCheckedToday
                    ? 'bg-[#EEF2F4] dark:bg-[#222A30] text-[#111618] dark:text-[#EEF2F4] hover:opacity-85'
                    : `${accent.bgSolidClass} text-white`
                }`}
              >
                <Check className="w-4 h-4" />
                {isCheckedToday ? 'Logged today · Undo' : `Check in Day ${Math.max(1, progressCount + 1)}`}
              </button>

              {goal.mode === GoalMode.ABSTAIN && (
                <button
                  type="button"
                  onClick={() => setShowResetBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-xs font-medium text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset streak
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#EDF0F2] dark:border-[#222A30]">
            <ProgressRing percent={percent} size={104} strokeWidth={7} color={accentHex}>
              <div className="text-center">
                <div className="text-2xl font-bold font-display tabular-nums text-[#111618] dark:text-[#EEF2F4] leading-none">
                  {progressCount}
                </div>
                <div className="text-[10px] text-[#647077] dark:text-[#8E9AA3] mt-1 tabular-nums">
                  of {goal.targetDays}
                </div>
              </div>
            </ProgressRing>

            <div className="space-y-2.5 text-sm">
              <div>
                <div className="text-xs text-[#647077] dark:text-[#8E9AA3]">Current streak</div>
                <div className="font-mono font-semibold tabular-nums text-[#111618] dark:text-[#EEF2F4]">
                  {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#647077] dark:text-[#8E9AA3]">Best streak</div>
                <div className="font-mono font-semibold tabular-nums text-[#111618] dark:text-[#EEF2F4]">
                  {bestStreak} {bestStreak === 1 ? 'day' : 'days'}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#647077] dark:text-[#8E9AA3]">Completion</div>
                <div className="font-mono font-semibold tabular-nums text-[#111618] dark:text-[#EEF2F4]">
                  {percent}%
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Compassionate streak reset panel */}
        {showResetBox && (
          <div className="mt-6 pt-5 border-t border-[#EDF0F2] dark:border-[#222A30] space-y-3">
            <p className="text-sm text-[#323B41] dark:text-[#C7D0D6]">
              Slipping is part of rebuilding. Your current {currentStreak}-day streak will be saved to history and you can start Day 1 cleanly.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={resetNote}
                onChange={(e) => setResetNote(e.target.value)}
                placeholder="Optional note: what triggered the slip?"
                className="flex-1 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3.5 py-2 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
              />
              <button
                type="button"
                onClick={() => {
                  onResetStreak(goal.id, resetNote.trim());
                  setResetNote('');
                  setShowResetBox(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#B45309] text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                Save history & restart
              </button>
              <button
                type="button"
                onClick={() => setShowResetBox(false)}
                className="px-3 py-2 text-xs text-[#647077] dark:text-[#8E9AA3]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Daily routine steps */}
        {goal.routineItems.length > 0 && (
          <div className="mt-6 pt-5 border-t border-[#EDF0F2] dark:border-[#222A30]">
            <div className="flex items-baseline justify-between mb-3">
              <span className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3]">
                Today&apos;s routine checklist
              </span>
              <span className="text-xs font-mono tabular-nums text-[#647077] dark:text-[#8E9AA3]">
                {todayRoutine.length}/{goal.routineItems.length}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {goal.routineItems.map((item) => {
                const done = todayRoutine.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleRoutineItem(goal.id, today, item.id)}
                    className="flex items-center gap-3 text-left py-2 px-3 rounded-lg hover:bg-[#F5F7F8] dark:hover:bg-[#1E252B] transition-colors min-h-[42px]"
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                        done
                          ? 'border-transparent text-white'
                          : 'border-[#CBD2D6] dark:border-[#3A444D]'
                      }`}
                      style={done ? {backgroundColor: accentHex} : undefined}
                    >
                      {done && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                    <span
                      className={`text-sm ${
                        done
                          ? 'line-through text-[#8E9AA3] dark:text-[#647077]'
                          : 'text-[#111618] dark:text-[#EEF2F4]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Tabs */}
      <nav className="flex items-center gap-6 border-b border-[#E2E6E9] dark:border-[#262E35] overflow-x-auto no-scrollbar">
        {(
          [
            {id: 'timeline', label: 'Benefits & Timeline'},
            {id: 'journal', label: `Journal & Photos (${goalJournals.length})`},
            {id: 'analytics', label: 'Charts & Heatmap'},
            {id: 'badges', label: 'Badges'},
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-3 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#0F766E] dark:border-[#2DD4BF] text-[#111618] dark:text-[#EEF2F4]'
                  : 'border-transparent text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Tab 1: Benefits & Timeline */}
      {tab === 'timeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {aiError && (
              <p className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">{aiError}</p>
            )}

            {/* Tailored Quote Card — prominently visible above the fold */}
            <div className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3]">
                  {goal.customQuotes && goal.customQuotes.length > 0
                    ? `Tailored quote · ${((progressCount + quoteIdx) % quotePool.length) + 1}/${quotePool.length}`
                    : `Reflection for ${goal.category}`}
                </p>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleGenerateAiSection('quotes')}
                    disabled={aiLoading !== 'none'}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline disabled:opacity-50 whitespace-nowrap"
                  >
                    {aiLoading === 'quotes' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Wand2 className="w-3 h-3" />
                    )}
                    New AI quotes
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuoteIdx((n) => n + 1)}
                    aria-label="Next quote"
                    className="p-1 text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <blockquote className="text-base font-medium text-[#111618] dark:text-[#EEF2F4] leading-relaxed">
                &ldquo;{featuredQuote.text}&rdquo;
              </blockquote>
              <p className="text-xs text-[#647077] dark:text-[#8E9AA3]">— {featuredQuote.author}</p>
            </div>

            {/* AI Daily Insight Card */}
            <div className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-5 sm:p-6 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                  {goal.dailyInsight
                    ? `Daily insight · Day ${goal.dailyInsight.day}`
                    : `Daily insight · Day ${Math.max(1, progressCount)}`}
                </span>
                <button
                  type="button"
                  onClick={() => handleGenerateAiSection('daily')}
                  disabled={aiLoading !== 'none'}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {aiLoading === 'daily' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  {goal.dailyInsight ? 'Refresh today' : 'Generate today’s note'}
                </button>
              </div>
              {goal.dailyInsight ? (
                <>
                  <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                    {goal.dailyInsight.headline}
                  </h3>
                  <p className="text-sm text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
                    {goal.dailyInsight.body}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
                  Generate a daily health and mindset reflection tailored to Day {Math.max(1, progressCount)} of &ldquo;{goal.title}&rdquo;.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  Day-by-day benefits
                </h2>
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5 tabular-nums">
                  {unlockedBenefits.length} of {sortedBenefits.length} milestones reached
                  {nextBenefit
                    ? ` · Next in ${Math.max(1, nextBenefit.day - progressCount)} ${
                        nextBenefit.day - progressCount === 1 ? 'day' : 'days'
                      }`
                    : ' · Full timeline completed'}
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <button
                  type="button"
                  onClick={() => handleGenerateAiSection('benefits')}
                  disabled={aiLoading !== 'none'}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {aiLoading === 'benefits' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  {aiLoading === 'benefits' ? 'Generating…' : 'AI timeline'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddBenefit((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4] whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add milestone
                </button>
              </div>
            </div>

            {showAddBenefit && (
              <form
                onSubmit={handleAddBenefitSubmit}
                className="p-4 rounded-xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] space-y-3"
              >
                <div className="grid grid-cols-[80px_1fr] gap-2">
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={newBenDay}
                    onChange={(e) => setNewBenDay(Number(e.target.value))}
                    className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3 py-2 text-sm font-mono tabular-nums text-[#111618] dark:text-[#EEF2F4]"
                    aria-label="Day number"
                  />
                  <input
                    type="text"
                    value={newBenTitle}
                    onChange={(e) => setNewBenTitle(e.target.value)}
                    placeholder="Benefit milestone headline"
                    className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3 py-2 text-sm text-[#111618] dark:text-[#EEF2F4]"
                  />
                </div>
                <input
                  type="text"
                  value={newBenDesc}
                  onChange={(e) => setNewBenDesc(e.target.value)}
                  placeholder="Short description of what changes around this day"
                  className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3 py-2 text-sm text-[#111618] dark:text-[#EEF2F4]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddBenefit(false)}
                    className="px-3 py-1.5 text-xs text-[#647077] dark:text-[#8E9AA3]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-[#0F766E] dark:bg-[#14B8A6]"
                  >
                    Save milestone
                  </button>
                </div>
              </form>
            )}

            <ol className="divide-y divide-[#EDF0F2] dark:divide-[#222A30] border-t border-b border-[#EDF0F2] dark:border-[#222A30]">
              {sortedBenefits.map((b) => {
                const achieved = progressCount >= b.day;
                const remaining = b.day - progressCount;
                const pctToMilestone = achieved
                  ? 100
                  : Math.min(99, Math.round((progressCount / Math.max(1, b.day)) * 100));
                return (
                  <li key={b.id} className="py-5 flex gap-4 sm:gap-5 items-start">
                    <div className="w-14 shrink-0 pt-0.5">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          achieved
                            ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                            : 'text-[#8E9AA3] dark:text-[#647077]'
                        }`}
                      >
                        Day {b.day}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3
                          className={`text-sm sm:text-[15px] font-semibold ${
                            achieved
                              ? 'text-[#111618] dark:text-[#EEF2F4]'
                              : 'text-[#647077] dark:text-[#8E9AA3]'
                          }`}
                        >
                          {b.title}
                        </h3>
                        <span
                          className={`text-xs whitespace-nowrap shrink-0 tabular-nums ${
                            achieved
                              ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                              : 'text-[#8E9AA3] dark:text-[#647077]'
                          }`}
                        >
                          {achieved ? 'Achieved' : `${remaining}d left`}
                        </span>
                      </div>
                      {b.description && (
                        <p className="mt-1 text-sm text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
                          {b.description}
                        </p>
                      )}
                      {!achieved && (
                        <div className="mt-2.5 h-1 w-full max-w-xs rounded-full bg-[#ECEFF1] dark:bg-[#1E252B] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{width: `${pctToMilestone}%`, backgroundColor: accentHex}}
                          />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {goal.category === 'Habit Reset' && (
              <p className="text-xs text-[#8E9AA3] dark:text-[#647077] leading-relaxed">
                Benefit timelines reflect common self-reported milestones and wellness patterns rather than medical guarantees; individual experiences vary.
              </p>
            )}
          </div>

          <aside className="space-y-6">
            {goal.coverImage && (
              <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-[#E2E6E9] dark:border-[#262E35] bg-[#F1F3F5] dark:bg-[#1E252B]">
                <img
                  src={goal.coverImage}
                  alt={goal.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Tab 2: Journal & Photos */}
      {tab === 'journal' && (
        <div className="space-y-10">
          {/* Composer */}
          <form
            onSubmit={handleSaveJournal}
            className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                Add daily journal & photo
              </h2>
              <input
                type="date"
                value={journalDate}
                max={today}
                onChange={(e) => setJournalDate(e.target.value)}
                className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3 py-1.5 text-xs font-mono tabular-nums text-[#111618] dark:text-[#EEF2F4]"
              />
            </div>

            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="How did today feel? Note any skin changes, urges, breakthroughs, or lessons."
              className="w-full rounded-xl border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-4 py-3 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40 resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F1F3F5] dark:bg-[#0E1113]">
                {([1, 2, 3, 4, 5] as MoodLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setMood(lvl)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      mood === lvl
                        ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                        : 'text-[#647077] dark:text-[#8E9AA3]'
                    }`}
                  >
                    {MOOD_LABELS[lvl]}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Tags (comma-separated)"
                className="flex-1 min-w-[180px] max-w-xs rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3 py-1.5 text-xs text-[#111618] dark:text-[#EEF2F4]"
              />
            </div>

            {pendingPhotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {pendingPhotos.map((p, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E6E9] dark:border-[#262E35]">
                      <img src={p.dataUrl} alt="Upload preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setPendingPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove photo"
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={p.caption}
                      onChange={(e) =>
                        setPendingPhotos((prev) =>
                          prev.map((item, i) =>
                            i === idx ? {...item, caption: e.target.value} : item
                          )
                        )
                      }
                      placeholder="Photo caption (optional)"
                      className="w-full rounded-md border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-2.5 py-1 text-xs text-[#111618] dark:text-[#EEF2F4]"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EDF0F2] dark:border-[#222A30]">
              <div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-xs font-medium text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {uploading ? 'Processing…' : 'Attach progress photo'}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
              </div>

              <button
                type="submit"
                disabled={!note.trim() && pendingPhotos.length === 0}
                className="px-5 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white text-sm font-medium disabled:opacity-40 transition-colors"
              >
                Save entry
              </button>
            </div>
          </form>

          {/* Photo Comparison & Gallery */}
          {goalPhotos.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  Progress photos
                </h3>
                <span className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                  {goalPhotos.length} saved
                </span>
              </div>

              {goalPhotos.length >= 2 && (
                <PhotoCompare photos={goalPhotos} photoUrls={photoUrls} />
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-2">
                {goalPhotos.map((p) => {
                  const src = photoUrls[p.id] || p.builtinUrl || '';
                  return (
                    <figure key={p.id} className="group space-y-1.5">
                      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#E2E6E9] dark:border-[#262E35] bg-[#F1F3F5] dark:bg-[#1E252B]">
                        {src && (
                          <img
                            src={src}
                            alt={p.caption}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onDeletePhoto(p.id)}
                          aria-label="Delete photo"
                          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <figcaption className="text-xs text-[#647077] dark:text-[#8E9AA3] truncate tabular-nums">
                        Day {p.dayNumber} · {formatShortDate(p.date)}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          )}

          {/* Chronological Journal Feed */}
          <section className="space-y-4">
            <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
              Journal entries
            </h3>
            {goalJournals.length === 0 ? (
              <p className="text-sm text-[#647077] dark:text-[#8E9AA3] py-6 border-t border-[#EDF0F2] dark:border-[#222A30]">
                No entries yet. Write a quick reflection above to remember how each week felt.
              </p>
            ) : (
              <ul className="divide-y divide-[#EDF0F2] dark:divide-[#222A30] border-t border-b border-[#EDF0F2] dark:border-[#222A30]">
                {goalJournals.map((j) => (
                  <li key={j.id} className="py-5 space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#647077] dark:text-[#8E9AA3]">
                        <span className="font-medium text-[#111618] dark:text-[#EEF2F4] tabular-nums">
                          {formatFullDate(j.date)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Mood: {MOOD_LABELS[j.mood]}</span>
                        {j.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{j.tags.join(', ')}</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteJournal(j.id)}
                        aria-label="Delete journal entry"
                        className="p-1 text-[#8E9AA3] hover:text-[#B91C1C] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-[#323B41] dark:text-[#C7D0D6] leading-relaxed max-w-3xl">
                      {j.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Tab 3: Charts & Heatmap */}
      {tab === 'analytics' && (
        <div className="space-y-8">
          <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                Consistency heatmap
              </h2>
              <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5">
                Tap any past square to add or remove a check-in.
              </p>
            </div>
            <Heatmap
              counts={heatmapCounts}
              maxCount={1}
              weeks={18}
              accentHex={accentHex}
              onSelectDate={(dateKey) => onToggleCheckIn(goal.id, dateKey)}
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  Last 7 days
                </h3>
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5">
                  Daily completion check
                </p>
              </div>
              <WeeklyBarChart data={weeklyBars} accentHex={accentHex} />
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  Cumulative days logged
                </h3>
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5">
                  Steady upward progress over time
                </p>
              </div>
              <TrendAreaChart
                data={cumulativeSeries}
                accentHex={accentHex}
                valueSuffix=" days"
              />
            </section>
          </div>

          {moodSeries.length >= 2 && (
            <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  Journal mood trend
                </h3>
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5">
                  Scale from 1 (Rough) to 5 (Strong)
                </p>
              </div>
              <TrendAreaChart
                data={moodSeries}
                accentHex={accentHex}
                yMax={5}
                valueSuffix="/5"
              />
            </section>
          )}

          {goal.streakHistory.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                Previous attempts
              </h3>
              <ul className="divide-y divide-[#EDF0F2] dark:divide-[#222A30] border-t border-b border-[#EDF0F2] dark:border-[#222A30]">
                {goal.streakHistory.map((h) => (
                  <li key={h.id} className="py-3.5 flex items-baseline justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <span className="font-medium text-[#111618] dark:text-[#EEF2F4] tabular-nums">
                        {h.days} {h.days === 1 ? 'day' : 'days'}
                      </span>
                      <span className="mx-2 text-[#8E9AA3]">·</span>
                      <span className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                        {formatShortDate(h.startDate)} – {formatShortDate(h.endDate)}
                      </span>
                      {h.note && (
                        <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-1">{h.note}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Tab 4: Goal Badges */}
      {tab === 'badges' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {streakBadges.map((b) => {
            const unlocked = bestStreak >= b.threshold;
            const remaining = Math.max(0, b.threshold - bestStreak);
            const pct = unlocked ? 100 : Math.min(99, Math.round((bestStreak / b.threshold) * 100));
            return (
              <div
                key={b.id}
                className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-5 flex flex-col items-center text-center gap-3"
              >
                <BadgeEmblem
                  shape={b.shape}
                  unlocked={unlocked}
                  label={b.shortLabel}
                  accentHex={accentHex}
                />
                <div>
                  <div className="text-sm font-semibold text-[#111618] dark:text-[#EEF2F4]">
                    {b.label}
                  </div>
                  <div className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5 tabular-nums">
                    {unlocked ? 'Unlocked' : `${remaining} days left`}
                  </div>
                </div>
                {!unlocked && (
                  <div className="w-full h-1 rounded-full bg-[#ECEFF1] dark:bg-[#1E252B] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{width: `${pct}%`, backgroundColor: accentHex}}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
