import React, {useEffect, useState} from 'react';
import {Loader2, Plus, Trash2, Wand2, X} from 'lucide-react';
import {
  AccentKey,
  BenefitMilestone,
  DailyInsight,
  Goal,
  GoalCategory,
  GoalMode,
  GoalQuote,
  RoutineItem,
} from '../types';
import {ACCENT_STYLES} from '../data/presets';
import {getTodayKey} from '../utils/dates';
import {generateGoalInsights} from '../utils/ai';

interface GoalModalProps {
  open: boolean;
  initialGoal?: Goal | null;
  onClose: () => void;
  onSave: (goal: Goal) => void;
}

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const GoalModal: React.FC<GoalModalProps> = ({open, initialGoal, onClose, onSave}) => {
  const isEditing = Boolean(initialGoal);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GoalCategory>(GoalCategory.CUSTOM);
  const [mode, setMode] = useState<GoalMode>(GoalMode.BUILD);
  const [accent, setAccent] = useState<AccentKey>('teal');
  const [targetDays, setTargetDays] = useState(30);
  const [startDate, setStartDate] = useState(getTodayKey());
  const [coverImage, setCoverImage] = useState<string | undefined>(undefined);
  const [routineItems, setRoutineItems] = useState<RoutineItem[]>([]);
  const [benefits, setBenefits] = useState<BenefitMilestone[]>([]);

  const [newRoutine, setNewRoutine] = useState('');
  const [newBenDay, setNewBenDay] = useState(7);
  const [newBenTitle, setNewBenTitle] = useState('');
  const [newBenDesc, setNewBenDesc] = useState('');
  const [customQuotes, setCustomQuotes] = useState<GoalQuote[] | undefined>(undefined);
  const [dailyInsight, setDailyInsight] = useState<DailyInsight | undefined>(undefined);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [aiError, setAiError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setAiError('');
    setAiMessage('');
    if (initialGoal) {
      setTitle(initialGoal.title);
      setDescription(initialGoal.description);
      setCategory(initialGoal.category);
      setMode(initialGoal.mode);
      setAccent(initialGoal.accent);
      setTargetDays(initialGoal.targetDays);
      setStartDate(initialGoal.startDate);
      setCoverImage(initialGoal.coverImage);
      setRoutineItems(initialGoal.routineItems);
      setBenefits(initialGoal.benefits);
      setCustomQuotes(initialGoal.customQuotes);
      setDailyInsight(initialGoal.dailyInsight);
    } else {
      setTitle('');
      setDescription('');
      setCategory(GoalCategory.CUSTOM);
      setMode(GoalMode.BUILD);
      setAccent('teal');
      setTargetDays(30);
      setStartDate(getTodayKey());
      setCoverImage(undefined);
      setRoutineItems([]);
      setBenefits([]);
      setCustomQuotes(undefined);
      setDailyInsight(undefined);
    }
  }, [open, initialGoal]);

  if (!open) return null;

  const addRoutineItem = () => {
    const trimmed = newRoutine.trim();
    if (!trimmed) return;
    setRoutineItems((prev) => [...prev, {id: uid('rt'), label: trimmed}]);
    setNewRoutine('');
  };

  const addBenefit = () => {
    const t = newBenTitle.trim();
    if (!t) return;
    const day = Math.max(1, Number(newBenDay) || 1);
    setBenefits((prev) =>
      [...prev, {id: uid('bn'), day, title: t, description: newBenDesc.trim()}]
        .sort((a, b) => a.day - b.day)
    );
    setNewBenTitle('');
    setNewBenDesc('');
    setNewBenDay(day + 7);
  };

  const handleGenerateAi = async () => {
    if (!title.trim()) {
      setAiError('Enter a goal title first so AI can tailor benefits and quotes.');
      return;
    }
    setAiError('');
    setAiMessage('');
    setAiLoading(true);
    try {
      const res = await generateGoalInsights({
        title: title.trim(),
        description: description.trim(),
        category,
        mode,
        targetDays: Math.max(1, Math.min(3650, Number(targetDays) || 30)),
        currentDay: 1,
        requestType: 'all',
      });
      if (res.benefits && res.benefits.length > 0) {
        setBenefits(
          res.benefits.map((b) => ({
            id: uid('bn'),
            day: b.day,
            title: b.title,
            description: b.description,
          }))
        );
      }
      if (res.quotes && res.quotes.length > 0) {
        setCustomQuotes(res.quotes);
      }
      if (res.dailyFocus) {
        setDailyInsight({
          day: res.dailyFocus.day,
          date: getTodayKey(),
          headline: res.dailyFocus.headline,
          body: res.dailyFocus.body,
        });
      }
      setAiMessage(
        `Generated ${res.benefits?.length || 0} benefits and ${res.quotes?.length || 0} quotes for this goal.`
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not generate AI content.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please give your goal a short title.');
      return;
    }
    const cleanDays = Math.max(1, Math.min(3650, Number(targetDays) || 30));
    const goal: Goal = initialGoal
      ? {
          ...initialGoal,
          title: title.trim(),
          description: description.trim(),
          category,
          mode,
          accent,
          targetDays: cleanDays,
          startDate,
          coverImage,
          routineItems,
          benefits: [...benefits].sort((a, b) => a.day - b.day),
          customQuotes,
          dailyInsight,
        }
      : {
          id: uid('goal'),
          title: title.trim(),
          description: description.trim(),
          category,
          mode,
          accent,
          targetDays: cleanDays,
          startDate,
          coverImage,
          checkedDates: [],
          routineItems,
          routineLog: {},
          benefits: [...benefits].sort((a, b) => a.day - b.day),
          customQuotes,
          dailyInsight,
          streakHistory: [],
          bestStreakRecord: 0,
          createdAt: getTodayKey(),
        };
    onSave(goal);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EDF0F2] dark:border-[#222A30] shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-[#111618] dark:text-[#EEF2F4]">
              {isEditing ? 'Edit goal' : 'Create a new goal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#647077] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 flex-1">
          <form id="goal-form" onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <p className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">{error}</p>
              )}

              <div>
                <label className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                  Goal title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 21-Day Skin Barrier Repair"
                  className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3.5 py-2.5 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                  Why it matters (optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short note to remind yourself on low-motivation days"
                  className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3.5 py-2 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GoalCategory)}
                    className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2.5 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  >
                    {Object.values(GoalCategory).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                    Target days
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={targetDays}
                    onChange={(e) => setTargetDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2.5 text-sm font-mono tabular-nums text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                    Start date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2.5 text-sm font-mono tabular-nums text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                    Tracking mode
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F1F3F5] dark:bg-[#0E1113]">
                    <button
                      type="button"
                      onClick={() => setMode(GoalMode.BUILD)}
                      className={`py-2 text-xs font-medium rounded-md transition-colors ${
                        mode === GoalMode.BUILD
                          ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                          : 'text-[#647077] dark:text-[#8E9AA3]'
                      }`}
                    >
                      Build a streak
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode(GoalMode.ABSTAIN)}
                      className={`py-2 text-xs font-medium rounded-md transition-colors ${
                        mode === GoalMode.ABSTAIN
                          ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                          : 'text-[#647077] dark:text-[#8E9AA3]'
                      }`}
                    >
                      Break a habit
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] mb-1.5">
                    Accent color
                  </span>
                  <div className="flex items-center gap-2.5 h-[42px]">
                    {(Object.keys(ACCENT_STYLES) as AccentKey[]).map((key) => {
                      const active = accent === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setAccent(key)}
                          aria-label={ACCENT_STYLES[key].label}
                          className={`w-7 h-7 rounded-full transition-transform ${
                            active
                              ? 'scale-110 ring-2 ring-offset-2 ring-[#111618] dark:ring-[#EEF2F4] dark:ring-offset-[#161B1F]'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                          style={{backgroundColor: ACCENT_STYLES[key].hex}}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Daily Routine Checklist */}
              <div className="pt-4 border-t border-[#EDF0F2] dark:border-[#222A30] space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[#323B41] dark:text-[#C7D0D6]">
                    Daily checklist steps (optional)
                  </span>
                  <span className="text-[11px] text-[#8E9AA3] tabular-nums">
                    {routineItems.length} steps
                  </span>
                </div>
                {routineItems.length > 0 && (
                  <ul className="space-y-1.5">
                    {routineItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-sm text-[#323B41] dark:text-[#C7D0D6] py-1.5 border-b border-[#F1F3F5] dark:border-[#1E252B]"
                      >
                        <span className="truncate">{item.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRoutineItems((prev) => prev.filter((r) => r.id !== item.id))
                          }
                          aria-label={`Remove ${item.label}`}
                          className="p-1 text-[#8E9AA3] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newRoutine}
                    onChange={(e) => setNewRoutine(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addRoutineItem();
                      }
                    }}
                    placeholder="Add step (e.g. Apply ceramide cream)"
                    className="flex-1 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  />
                  <button
                    type="button"
                    onClick={addRoutineItem}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {/* Day-by-Day Benefits Editor */}
              <div className="pt-4 border-t border-[#EDF0F2] dark:border-[#222A30] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#323B41] dark:text-[#C7D0D6]">
                    Day-by-day benefits timeline · {benefits.length} milestones
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateAi}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#0F766E]/40 dark:border-[#2DD4BF]/40 text-[#0F766E] dark:text-[#2DD4BF] hover:bg-[#0F766E]/8 dark:hover:bg-[#2DD4BF]/10 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    {aiLoading ? 'Generating…' : 'Generate benefits & quotes'}
                  </button>
                </div>
                {aiError && (
                  <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{aiError}</p>
                )}
                {aiMessage && (
                  <p className="text-xs text-[#0F766E] dark:text-[#2DD4BF]">{aiMessage}</p>
                )}
                {benefits.length > 0 && (
                  <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {benefits.map((b) => (
                      <li
                        key={b.id}
                        className="flex items-start justify-between gap-3 py-1.5 border-b border-[#F1F3F5] dark:border-[#1E252B]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-medium text-[#0F766E] dark:text-[#2DD4BF] tabular-nums">
                              Day {b.day}
                            </span>
                            <span className="font-medium text-[#111618] dark:text-[#EEF2F4] truncate">
                              {b.title}
                            </span>
                          </div>
                          {b.description && (
                            <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5 line-clamp-2">
                              {b.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setBenefits((prev) => prev.filter((x) => x.id !== b.id))}
                          aria-label={`Remove ${b.title}`}
                          className="p-1 text-[#8E9AA3] hover:text-[#B91C1C] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-[76px_1fr] gap-2">
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={newBenDay}
                    onChange={(e) => setNewBenDay(Number(e.target.value))}
                    aria-label="Benefit day number"
                    className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2 text-sm font-mono tabular-nums text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  />
                  <input
                    type="text"
                    value={newBenTitle}
                    onChange={(e) => setNewBenTitle(e.target.value)}
                    placeholder="Benefit headline (e.g. Deeper sleep quality)"
                    className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBenDesc}
                    onChange={(e) => setNewBenDesc(e.target.value)}
                    placeholder="Short explanation (optional)"
                    className="flex-1 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#0E1113] px-3 py-2 text-sm text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                  />
                  <button
                    type="button"
                    onClick={addBenefit}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </form>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#EDF0F2] dark:border-[#222A30] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg text-[#647077] dark:text-[#8E9AA3] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="goal-form"
            className="px-5 py-2 text-sm font-medium rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white transition-colors"
          >
            {isEditing ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      </div>
    </div>
  );
};
