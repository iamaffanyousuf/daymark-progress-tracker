import {useEffect, useMemo, useState} from 'react';
import {
  Award,
  BarChart3,
  Check,
  ChevronRight,
  LayoutGrid,
  Loader2,
  Moon,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  CalendarCheck2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AiProviderPreference,
  AppData,
  AppTab,
  BenefitMilestone,
  DailyInsight,
  Goal,
  GoalCategory,
  GoalMode,
  GoalQuote,
  JournalEntry,
  ProgressPhotoMeta,
  ThemeMode,
} from './types';
import {generateGoalInsights} from './utils/ai';
import {
  ACCENT_STYLES,
  createEmptyAppData,
  MILESTONE_BADGES,
  QUOTES,
} from './data/presets';
import {
  addDays,
  formatFullDate,
  formatShortDate,
  getBestStreak,
  getCurrentStreak,
  getGoalDisplayCount,
  getGoalProgressPercent,
  getRecentDays,
  getTargetDateKey,
  getTodayKey,
  getWeekdayShort,
  parseDateKey,
} from './utils/dates';
import {
  applyThemeMode,
  clearAllPhotoBlobs,
  deletePhotoBlob,
  loadAiProvider,
  loadAllPhotoBlobs,
  loadAppData,
  loadGuideSeen,
  loadThemeMode,
  saveAiProvider,
  saveAppData,
  saveGuideSeen,
  savePhotoBlob,
  saveThemeMode,
} from './utils/storage';
import {ProgressRing} from './components/ProgressRing';
import {Heatmap} from './components/Heatmap';
import {WeeklyBarChart} from './components/Charts';
import {BadgeEmblem} from './components/BadgeEmblem';
import {GoalDetail} from './components/GoalDetail';
import {GoalModal} from './components/GoalModal';
import {QuickGuideModal} from './components/QuickGuideModal';
import {WidgetStudio} from './components/WidgetStudio';
import {SettingsDrawer} from './components/SettingsDrawer';
import {StandaloneWidgetView} from './components/StandaloneWidgetView';
import {OfflineIndicator} from './components/PWAInstallButton';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData() || createEmptyAppData());
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());
  const [aiProvider, setAiProvider] = useState<AiProviderPreference>(() => loadAiProvider());
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [quoteSeed, setQuoteSeed] = useState<number>(0);
  const [quoteAiLoading, setQuoteAiLoading] = useState(false);
  const [quoteAiError, setQuoteAiError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideAutoHandled, setGuideAutoHandled] = useState<boolean>(() => loadGuideSeen());

  const [standaloneGoalId, setStandaloneGoalId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('widget');
  });

  const today = getTodayKey();

  // Persist app data on change
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Load IndexedDB photo blobs on mount
  useEffect(() => {
    loadAllPhotoBlobs().then((blobs) => {
      if (Object.keys(blobs).length > 0) {
        setPhotoUrls(blobs);
      }
    });
  }, []);

  // Theme application & system listener
  useEffect(() => {
    const resolved = applyThemeMode(themeMode);
    setIsDark(resolved === 'dark');
    saveThemeMode(themeMode);

    if (themeMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const next = applyThemeMode('system');
      setIsDark(next === 'dark');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themeMode]);

  // Wake the quick guide after a short pause on a fresh workspace
  useEffect(() => {
    if (
      guideAutoHandled ||
      guideOpen ||
      standaloneGoalId ||
      modalOpen ||
      settingsOpen ||
      selectedGoalId ||
      data.goals.length > 0
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setGuideOpen(true);
      setGuideAutoHandled(true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [
    guideAutoHandled,
    guideOpen,
    standaloneGoalId,
    modalOpen,
    settingsOpen,
    selectedGoalId,
    data.goals.length,
  ]);

  const handleCloseGuide = () => {
    setGuideOpen(false);
    setGuideAutoHandled(true);
    saveGuideSeen(true);
  };

  const handleGuideCreateGoal = () => {
    setGuideOpen(false);
    setGuideAutoHandled(true);
    saveGuideSeen(true);
    setEditingGoal(null);
    setModalOpen(true);
  };

  const toggleQuickTheme = () => {
    setThemeMode(isDark ? 'light' : 'dark');
  };

  const handleChangeAiProvider = (provider: AiProviderPreference) => {
    setAiProvider(provider);
    saveAiProvider(provider);
  };

  // Actions
  const handleToggleCheckIn = (goalId: string, dateKey: string) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const exists = g.checkedDates.includes(dateKey);
        const nextDates = exists
          ? g.checkedDates.filter((d) => d !== dateKey)
          : [...g.checkedDates, dateKey].sort();
        const nextBest = Math.max(g.bestStreakRecord, getBestStreak({...g, checkedDates: nextDates}));
        return {
          ...g,
          checkedDates: nextDates,
          bestStreakRecord: nextBest,
        };
      }),
    }));
  };

  const handleToggleRoutineItem = (goalId: string, dateKey: string, itemId: string) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const current = g.routineLog[dateKey] || [];
        const updated = current.includes(itemId)
          ? current.filter((x) => x !== itemId)
          : [...current, itemId];
        return {
          ...g,
          routineLog: {
            ...g.routineLog,
            [dateKey]: updated,
          },
        };
      }),
    }));
  };

  const handleSaveGoal = (goal: Goal) => {
    setData((prev) => {
      const exists = prev.goals.some((g) => g.id === goal.id);
      const nextGoals = exists
        ? prev.goals.map((g) => (g.id === goal.id ? goal : g))
        : [goal, ...prev.goals];
      return {
        ...prev,
        goals: nextGoals,
        widgetConfig:
          prev.widgetConfig.goalId && nextGoals.some((g) => g.id === prev.widgetConfig.goalId)
            ? prev.widgetConfig
            : {...prev.widgetConfig, goalId: goal.id},
      };
    });
    if (!editingGoal) {
      setSelectedGoalId(goal.id);
      setActiveTab('today');
    }
    setEditingGoal(null);
  };

  const handleDeleteGoal = (goalId: string) => {
    const removedPhotoIds = data.photos.filter((p) => p.goalId === goalId).map((p) => p.id);
    removedPhotoIds.forEach((id) => void deletePhotoBlob(id));
    setPhotoUrls((prev) => {
      const copy = {...prev};
      removedPhotoIds.forEach((id) => delete copy[id]);
      return copy;
    });
    setData((prev) => {
      const nextGoals = prev.goals.filter((g) => g.id !== goalId);
      return {
        ...prev,
        goals: nextGoals,
        journals: prev.journals.filter((j) => j.goalId !== goalId),
        photos: prev.photos.filter((p) => p.goalId !== goalId),
        widgetConfig:
          prev.widgetConfig.goalId === goalId
            ? {...prev.widgetConfig, goalId: nextGoals[0]?.id || ''}
            : prev.widgetConfig,
      };
    });
    if (selectedGoalId === goalId) setSelectedGoalId(null);
  };

  const handleResetStreak = (goalId: string, note: string) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const streak = getCurrentStreak(g, today);
        const history =
          streak > 0
            ? [
                {
                  id: `hist-${Date.now()}`,
                  startDate: g.startDate,
                  endDate: addDays(today, -1),
                  days: streak,
                  note: note || undefined,
                },
                ...g.streakHistory,
              ]
            : g.streakHistory;
        const keepBest = Math.max(g.bestStreakRecord, streak);
        const archivedBeforeToday = g.checkedDates.filter((d) => d < g.startDate);
        return {
          ...g,
          startDate: today,
          checkedDates: archivedBeforeToday,
          streakHistory: history,
          bestStreakRecord: keepBest,
        };
      }),
    }));
  };

  const handleAddJournal = (
    entry: JournalEntry,
    newPhotos: {meta: ProgressPhotoMeta; dataUrl: string}[]
  ) => {
    newPhotos.forEach((np) => {
      void savePhotoBlob(np.meta.id, np.dataUrl);
    });
    if (newPhotos.length > 0) {
      setPhotoUrls((prev) => {
        const next = {...prev};
        newPhotos.forEach((np) => {
          next[np.meta.id] = np.dataUrl;
        });
        return next;
      });
    }
    setData((prev) => ({
      ...prev,
      journals: [entry, ...prev.journals],
      photos: [...prev.photos, ...newPhotos.map((np) => np.meta)],
    }));
  };

  const handleDeleteJournal = (journalId: string) => {
    setData((prev) => ({
      ...prev,
      journals: prev.journals.filter((j) => j.id !== journalId),
    }));
  };

  const handleDeletePhoto = (photoId: string) => {
    void deletePhotoBlob(photoId);
    setPhotoUrls((prev) => {
      const next = {...prev};
      delete next[photoId];
      return next;
    });
    setData((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p.id !== photoId),
      journals: prev.journals.map((j) => ({
        ...j,
        photoIds: j.photoIds.filter((id) => id !== photoId),
      })),
    }));
  };

  const handleAddBenefit = (goalId: string, day: number, title: string, description: string) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const next = [
          ...g.benefits,
          {id: `bn-${Date.now()}`, day, title, description},
        ].sort((a, b) => a.day - b.day);
        return {...g, benefits: next};
      }),
    }));
  };

  const handleUpdateGoalAi = (
    goalId: string,
    updates: {
      benefits?: BenefitMilestone[];
      customQuotes?: GoalQuote[];
      dailyInsight?: DailyInsight;
    }
  ) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          benefits: updates.benefits ? [...updates.benefits].sort((a, b) => a.day - b.day) : g.benefits,
          customQuotes: updates.customQuotes ?? g.customQuotes,
          dailyInsight: updates.dailyInsight ?? g.dailyInsight,
        };
      }),
    }));
  };

  const handleGenerateDashboardQuotes = async () => {
    if (data.goals.length === 0) return;
    const targetGoal = data.goals[quoteSeed % data.goals.length];
    setQuoteAiError('');
    setQuoteAiLoading(true);
    try {
      const currentDay = Math.max(1, getGoalDisplayCount(targetGoal, today));
      const res = await generateGoalInsights({
        title: targetGoal.title,
        description: targetGoal.description,
        category: targetGoal.category,
        mode: targetGoal.mode,
        targetDays: targetGoal.targetDays,
        currentDay,
        requestType: 'daily',
        refresh: true,
      });
      handleUpdateGoalAi(targetGoal.id, {
        customQuotes: res.quotes,
        dailyInsight: res.dailyFocus
          ? {
              day: res.dailyFocus.day,
              date: today,
              headline: res.dailyFocus.headline,
              body: res.dailyFocus.body,
            }
          : undefined,
      });
      setQuoteSeed((s) => s + 1);
    } catch (err) {
      setQuoteAiError(err instanceof Error ? err.message : 'Could not generate quotes.');
    } finally {
      setQuoteAiLoading(false);
    }
  };

  const handleImportData = (incoming: AppData, blobs?: Record<string, string>) => {
    setData(incoming);
    if (blobs && typeof blobs === 'object') {
      Object.entries(blobs).forEach(([id, url]) => {
        if (typeof url === 'string' && url.startsWith('data:')) {
          void savePhotoBlob(id, url);
        }
      });
      setPhotoUrls(blobs);
    }
    setSelectedGoalId(null);
  };

  const handleClearAll = () => {
    void clearAllPhotoBlobs();
    setPhotoUrls({});
    setData(createEmptyAppData());
    setSelectedGoalId(null);
  };

  const handleOpenStandalone = (goalId: string) => {
    setStandaloneGoalId(goalId);
    const url = new URL(window.location.href);
    url.searchParams.set('widget', goalId);
    window.history.replaceState({}, '', url.toString());
  };

  const handleExitStandalone = () => {
    setStandaloneGoalId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('widget');
    window.history.replaceState({}, '', url.toString());
  };

  // Computed metrics
  const recent7 = useMemo(() => getRecentDays(7, today), [today]);
  const centeredWeek = useMemo(
    () => [-3, -2, -1, 0, 1, 2, 3].map((offset) => addDays(today, offset)),
    [today]
  );

  const categoriesPresent = useMemo(() => {
    const set = new Set<GoalCategory>();
    data.goals.forEach((g) => set.add(g.category));
    return ['All', ...Array.from(set)];
  }, [data.goals]);

  const visibleGoals = useMemo(() => {
    if (categoryFilter === 'All') return data.goals;
    return data.goals.filter((g) => g.category === categoryFilter);
  }, [data.goals, categoryFilter]);

  const checkedOnSelectedDate = useMemo(
    () => data.goals.filter((g) => g.checkedDates.includes(selectedDate)).length,
    [data.goals, selectedDate]
  );

  const globalBestStreak = useMemo(
    () => data.goals.reduce((max, g) => Math.max(max, getBestStreak(g)), 0),
    [data.goals]
  );

  const totalCheckIns = useMemo(
    () => data.goals.reduce((sum, g) => sum + g.checkedDates.length, 0),
    [data.goals]
  );

  const allHeatmapCounts = useMemo(() => {
    const map: Record<string, number> = {};
    data.goals.forEach((g) => {
      g.checkedDates.forEach((d) => {
        map[d] = (map[d] || 0) + 1;
      });
    });
    return map;
  }, [data.goals]);

  const globalWeeklyBars = useMemo(
    () =>
      recent7.map((d) => ({
        label: getWeekdayShort(d),
        value: data.goals.filter((g) => g.checkedDates.includes(d)).length,
        maxValue: Math.max(1, data.goals.length),
      })),
    [recent7, data.goals]
  );

  const dailyQuote = useMemo(() => {
    const customPool = data.goals.flatMap((g) =>
      (g.customQuotes || []).map((q) => ({...q, goalTitle: g.title}))
    );
    const activeCats = new Set(data.goals.map((g) => g.category));
    const curatedPool = QUOTES.filter((q) => q.categories.some((c) => activeCats.has(c))).map(
      (q) => ({text: q.text, author: q.author, goalTitle: undefined as string | undefined})
    );
    const source = customPool.length > 0 ? customPool : curatedPool.length > 0 ? curatedPool : QUOTES.map((q) => ({text: q.text, author: q.author, goalTitle: undefined as string | undefined}));
    const dayIndex = Math.floor(Date.now() / 86400000);
    return source[(dayIndex + quoteSeed) % source.length];
  }, [data.goals, quoteSeed]);

  const pinnedGoal = data.widgetConfig.pinnedStrip
    ? data.goals.find((g) => g.id === data.widgetConfig.goalId) || data.goals[0]
    : null;

  const badgeStatus = useMemo(
    () =>
      MILESTONE_BADGES.map((b) => {
        let current = 0;
        if (b.kind === 'streak') current = globalBestStreak;
        else if (b.kind === 'journal') current = data.journals.length;
        else if (b.kind === 'photo') current = data.photos.length;
        else if (b.kind === 'goals') current = data.goals.length;
        return {
          badge: b,
          current,
          unlocked: current >= b.threshold,
          pct: Math.min(100, Math.round((current / b.threshold) * 100)),
        };
      }),
    [globalBestStreak, data.journals.length, data.photos.length, data.goals.length]
  );

  const earnedBadgesCount = badgeStatus.filter((b) => b.unlocked).length;

  // Standalone Widget Mode
  if (standaloneGoalId) {
    const goal = data.goals.find((g) => g.id === standaloneGoalId) || data.goals[0];
    if (goal) {
      return (
        <StandaloneWidgetView
          goal={goal}
          isDark={isDark}
          onToggleCheckIn={handleToggleCheckIn}
          onExit={handleExitStandalone}
        />
      );
    }
  }

  const selectedGoal = selectedGoalId ? data.goals.find((g) => g.id === selectedGoalId) || null : null;

  const navItems: {id: AppTab; label: string; icon: typeof CalendarCheck2}[] = [
    {id: 'today', label: 'Today', icon: CalendarCheck2},
    {id: 'progress', label: 'Progress', icon: BarChart3},
    {id: 'badges', label: 'Badges', icon: Award},
    {id: 'widgets', label: 'Widgets', icon: LayoutGrid},
  ];

  const handleNavClick = (tab: AppTab) => {
    setActiveTab(tab);
    setSelectedGoalId(null);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0E1113] text-[#111618] dark:text-[#EEF2F4] flex flex-col">
      {/* Strict 3-zone Desktop / Compact Mobile Header */}
      <header className="sticky top-0 z-30 h-16 bg-[#FAFAFA]/90 dark:bg-[#0E1113]/90 backdrop-blur-md border-b border-[#E2E6E9] dark:border-[#222A30]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('today')}
            className="font-display text-lg font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4] whitespace-nowrap shrink-0"
          >
            Daymark
          </button>

          {/* Zone 2: 4 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            {navItems.map((item) => {
              const active = activeTab === item.id && !selectedGoal;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#0F766E] dark:border-[#2DD4BF] text-[#111618] dark:text-[#EEF2F4]'
                      : 'border-transparent text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            New goal
          </button>
        </div>
      </header>

      {/* Optional Pinned Mini-Widget Strip */}
      {pinnedGoal && (
        <div className="bg-white dark:bg-[#14191D] border-b border-[#E2E6E9] dark:border-[#222A30]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setSelectedGoalId(pinnedGoal.id)}
              className="flex items-center gap-3 min-w-0 text-left"
            >
              <ProgressRing
                percent={getGoalProgressPercent(pinnedGoal, today)}
                size={28}
                strokeWidth={3}
                color={isDark ? ACCENT_STYLES[pinnedGoal.accent].darkHex : ACCENT_STYLES[pinnedGoal.accent].hex}
              />
              <span className="text-xs font-medium text-[#111618] dark:text-[#EEF2F4] truncate">
                {pinnedGoal.title}
              </span>
              <span className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums whitespace-nowrap hidden sm:inline">
                Day {getGoalDisplayCount(pinnedGoal, today)} of {pinnedGoal.targetDays}
              </span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleToggleCheckIn(pinnedGoal.id, today)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  pinnedGoal.checkedDates.includes(today)
                    ? 'bg-[#EEF2F4] dark:bg-[#222A30] text-[#111618] dark:text-[#EEF2F4]'
                    : 'bg-[#0F766E] dark:bg-[#14B8A6] text-white'
                }`}
              >
                {pinnedGoal.checkedDates.includes(today) ? 'Logged' : 'Check in'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setData((prev) => ({
                    ...prev,
                    widgetConfig: {...prev.widgetConfig, pinnedStrip: false},
                  }))
                }
                aria-label="Unpin widget strip"
                className="p-1.5 text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 md:pb-12">
        {selectedGoal ? (
          <GoalDetail
            goal={selectedGoal}
            journals={data.journals}
            photos={data.photos}
            photoUrls={photoUrls}
            isDark={isDark}
            onBack={() => setSelectedGoalId(null)}
            onToggleCheckIn={handleToggleCheckIn}
            onToggleRoutineItem={handleToggleRoutineItem}
            onResetStreak={handleResetStreak}
            onEdit={(g) => {
              setEditingGoal(g);
              setModalOpen(true);
            }}
            onDelete={handleDeleteGoal}
            onAddJournal={handleAddJournal}
            onDeleteJournal={handleDeleteJournal}
            onDeletePhoto={handleDeletePhoto}
            onAddBenefit={handleAddBenefit}
            onUpdateGoalAi={handleUpdateGoalAi}
          />
        ) : activeTab === 'today' ? (
          <div className="space-y-8">
            {/* Workspace Greeting & Utility Controls */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                  {formatFullDate(selectedDate)}
                  {selectedDate !== today ? ' · Past day view' : ''}
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4] text-balance">
                  {data.goals.length === 0
                    ? 'Start your first streak'
                    : checkedOnSelectedDate === data.goals.length
                      ? 'Every goal logged today'
                      : `${checkedOnSelectedDate} of ${data.goals.length} checked in`}
                </h1>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#161B1F] text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] hover:bg-[#F5F7F8] dark:hover:bg-[#1E252B] transition-colors whitespace-nowrap min-h-[40px]"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {isDark ? 'Light' : 'Dark'}
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Open settings and backup"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#161B1F] text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] hover:bg-[#F5F7F8] dark:hover:bg-[#1E252B] transition-colors whitespace-nowrap min-h-[40px]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Settings
                </button>
              </div>
            </div>

            {/* Centered 7-Day Date Bar (no horizontal scroll) */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {centeredWeek.map((dateKey) => {
                const isSelected = dateKey === selectedDate;
                const isTodayKey = dateKey === today;
                const isFuture = dateKey > today;
                const dayNum = parseDateKey(dateKey).getDate();
                const dayDoneCount = data.goals.filter((g) => g.checkedDates.includes(dateKey)).length;
                const allDone = !isFuture && data.goals.length > 0 && dayDoneCount === data.goals.length;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    disabled={isFuture}
                    onClick={() => !isFuture && setSelectedDate(dateKey)}
                    className={`w-full py-2 sm:py-2.5 px-1 rounded-xl border transition-colors flex flex-col items-center justify-center gap-0.5 sm:gap-1 min-h-[64px] ${
                      isFuture
                        ? 'bg-transparent text-[#A8B2B8] dark:text-[#4D575F] border-dashed border-[#E2E6E9] dark:border-[#222A30] cursor-default'
                        : isSelected
                          ? 'bg-[#111618] dark:bg-[#EEF2F4] text-white dark:text-[#0E1113] border-transparent shadow-sm'
                          : isTodayKey
                            ? 'bg-white dark:bg-[#161B1F] text-[#111618] dark:text-[#EEF2F4] border-[#0F766E] dark:border-[#2DD4BF]'
                            : 'bg-white dark:bg-[#161B1F] text-[#323B41] dark:text-[#C7D0D6] border-[#E2E6E9] dark:border-[#262E35] hover:border-[#B6C0C6] dark:hover:border-[#39444D]'
                    }`}
                  >
                    <span
                      className={`text-[10px] sm:text-[11px] leading-none ${
                        isSelected
                          ? 'text-white/75 dark:text-[#0E1113]/65'
                          : isTodayKey
                            ? 'text-[#0F766E] dark:text-[#2DD4BF] font-medium'
                            : isFuture
                              ? 'text-[#A8B2B8] dark:text-[#4D575F]'
                              : 'text-[#8E9AA3]'
                      }`}
                    >
                      {getWeekdayShort(dateKey).slice(0, 3)}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums leading-tight">
                      {dayNum}
                    </span>
                    <span
                      className={`text-[9px] sm:text-[10px] font-mono tabular-nums leading-none ${
                        isSelected
                          ? 'text-white/80 dark:text-[#0E1113]/75'
                          : allDone
                            ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                            : isFuture
                              ? 'text-transparent'
                              : 'text-[#8E9AA3]'
                      }`}
                    >
                      {isFuture
                        ? '·'
                        : isTodayKey
                          ? data.goals.length > 0 && dayDoneCount > 0
                            ? `${dayDoneCount}/${data.goals.length}`
                            : 'Today'
                          : data.goals.length === 0
                            ? '—'
                            : `${dayDoneCount}/${data.goals.length}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tailored / Daily Quote — prominently visible above the fold */}
            <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="max-w-2xl space-y-1.5 min-w-0">
                <blockquote className="text-sm sm:text-base font-medium text-[#111618] dark:text-[#EEF2F4] leading-relaxed">
                  &ldquo;{dailyQuote.text}&rdquo;
                </blockquote>
                <p className="text-xs text-[#647077] dark:text-[#8E9AA3]">
                  — {dailyQuote.author}
                  {dailyQuote.goalTitle ? ` · ${dailyQuote.goalTitle}` : ''}
                </p>
                {quoteAiError && (
                  <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] pt-0.5">{quoteAiError}</p>
                )}
              </div>
              <div className="flex items-center gap-4 shrink-0 self-start sm:self-center">
                {data.goals.length > 0 && (
                  <button
                    type="button"
                    onClick={handleGenerateDashboardQuotes}
                    disabled={quoteAiLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline disabled:opacity-50 whitespace-nowrap"
                  >
                    {quoteAiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    {quoteAiLoading ? 'Generating…' : 'AI quote'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQuoteSeed((s) => s + 1)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4] whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Next
                </button>
              </div>
            </section>

            {/* Full-width 4-Column Summary Strip */}
            {data.goals.length > 0 && (
              <section className="grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E2E6E9] dark:border-[#222A30] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6E9] dark:divide-[#222A30]">
                {[
                  {label: 'Active goals', value: String(data.goals.length)},
                  {label: 'Best streak', value: `${globalBestStreak}d`},
                  {label: 'Total days logged', value: String(totalCheckIns)},
                  {label: 'Badges unlocked', value: `${earnedBadgesCount}/${MILESTONE_BADGES.length}`},
                ].map((stat, idx) => (
                  <div
                    key={stat.label}
                    className={`py-4 sm:py-5 ${idx % 2 === 1 ? 'pl-5 lg:pl-6' : 'pr-5 lg:pr-6'} ${
                      idx >= 2 ? 'lg:pl-6' : ''
                    }`}
                  >
                    <div className="text-xs text-[#647077] dark:text-[#8E9AA3]">{stat.label}</div>
                    <div className="mt-1 text-2xl font-bold font-display tabular-nums text-[#111618] dark:text-[#EEF2F4]">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Category Filter Bar */}
            {categoriesPresent.length > 2 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {categoriesPresent.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#111618] dark:bg-[#EEF2F4] text-white dark:text-[#0E1113]'
                          : 'text-[#647077] dark:text-[#8E9AA3] hover:bg-[#ECEFF1] dark:hover:bg-[#1E252B]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Goal Cards Grid */}
            {data.goals.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-12 text-center space-y-4">
                <h2 className="text-lg font-semibold text-[#111618] dark:text-[#EEF2F4]">
                  No goals tracked yet
                </h2>
                <p className="text-sm text-[#647077] dark:text-[#8E9AA3] max-w-md mx-auto leading-relaxed">
                  Create your first timeline to track daily check-ins, journal notes, progress photos, and day-by-day benefits.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoal(null);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] text-white text-sm font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    Create your first goal
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="px-4 py-2.5 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-sm font-medium text-[#323B41] dark:text-[#C7D0D6] hover:bg-[#F1F3F5] dark:hover:bg-[#1E252B]"
                  >
                    How to use
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleGoals.map((goal) => {
                  const accent = ACCENT_STYLES[goal.accent];
                  const accentHex = isDark ? accent.darkHex : accent.hex;
                  const isChecked = goal.checkedDates.includes(selectedDate);
                  const count = getGoalDisplayCount(goal, today);
                  const streak = getCurrentStreak(goal, today);
                  const pct = getGoalProgressPercent(goal, today);
                  const nextBenefit = [...goal.benefits]
                    .sort((a, b) => a.day - b.day)
                    .find((b) => count < b.day);
                  const latestBenefit = [...goal.benefits]
                    .sort((a, b) => b.day - a.day)
                    .find((b) => count >= b.day);

                  return (
                    <article
                      key={goal.id}
                      onClick={() => setSelectedGoalId(goal.id)}
                      className="group rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] hover:border-[#B6C0C6] dark:hover:border-[#39444D] p-6 flex flex-col justify-between gap-5 transition-colors cursor-pointer"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs text-[#647077] dark:text-[#8E9AA3] truncate">
                              <span>{goal.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{goal.mode === GoalMode.ABSTAIN ? 'Reset' : 'Streak'}</span>
                            </div>
                            <h2 className="text-lg font-semibold text-[#111618] dark:text-[#EEF2F4] leading-snug group-hover:text-[#0F766E] dark:group-hover:text-[#2DD4BF] transition-colors">
                              {goal.title}
                            </h2>
                          </div>

                          <ProgressRing percent={pct} size={52} strokeWidth={4} color={accentHex}>
                            <span className="text-[11px] font-mono font-semibold tabular-nums text-[#111618] dark:text-[#EEF2F4]">
                              {pct}%
                            </span>
                          </ProgressRing>
                        </div>

                        <div className="flex items-baseline gap-2">
                          <span className="text-3xl font-bold font-display tabular-nums tracking-tight text-[#111618] dark:text-[#EEF2F4]">
                            Day {count}
                          </span>
                          <span className="text-sm text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                            of {goal.targetDays}
                          </span>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[#ECEFF1] dark:bg-[#1E252B] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{width: `${pct}%`, backgroundColor: accentHex}}
                          />
                        </div>

                        <p className="text-xs text-[#647077] dark:text-[#8E9AA3] leading-relaxed line-clamp-2 min-h-[2.25rem]">
                          {nextBenefit
                            ? `Next at Day ${nextBenefit.day}: ${nextBenefit.title}`
                            : latestBenefit
                              ? `Achieved: ${latestBenefit.title}`
                              : `Target date: ${formatShortDate(getTargetDateKey(goal))}`}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-[#EDF0F2] dark:border-[#222A30] flex items-center justify-between gap-3">
                        <span className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                          {streak}d streak
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleCheckIn(goal.id, selectedDate);
                            }}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[38px] ${
                              isChecked
                                ? 'bg-[#EEF2F4] dark:bg-[#222A30] text-[#111618] dark:text-[#EEF2F4]'
                                : `${accent.bgSolidClass} text-white`
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            {isChecked ? 'Logged' : selectedDate === today ? 'Check in' : 'Mark day'}
                          </button>
                          <ChevronRight className="w-4 h-4 text-[#9BA8B2] group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

          </div>
        ) : activeTab === 'progress' ? (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4]">
                  Progress & heatmaps
                </h1>
                <p className="mt-1 text-sm text-[#647077] dark:text-[#8E9AA3]">
                  Combined consistency, weekly cadence, and photo timeline across every goal.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleQuickTheme}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#161B1F] text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] self-start sm:self-auto"
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {isDark ? 'Light' : 'Dark'}
              </button>
            </div>

            <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                    All-goals activity heatmap
                  </h2>
                  <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5 tabular-nums">
                    {totalCheckIns} total check-ins logged across {data.goals.length} active timelines
                  </p>
                </div>
              </div>
              <Heatmap
                counts={allHeatmapCounts}
                maxCount={Math.max(1, data.goals.length)}
                weeks={24}
                accentHex={isDark ? '#2DD4BF' : '#0F766E'}
              />
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                    Check-ins this week
                  </h3>
                  <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5">
                    Goals logged per day
                  </p>
                </div>
                <WeeklyBarChart
                  data={globalWeeklyBars}
                  accentHex={isDark ? '#2DD4BF' : '#0F766E'}
                />
              </section>

              <section className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
                    Timeline completion
                  </h3>
                  <p className="text-xs text-[#647077] dark:text-[#8E9AA3] mt-0.5">
                    Click any row to open full benefits and logs
                  </p>
                </div>
                {data.goals.length === 0 ? (
                  <p className="text-sm text-[#647077] dark:text-[#8E9AA3] py-6">
                    No active goals yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.goals.map((g) => {
                      const pct = getGoalProgressPercent(g, today);
                      const count = getGoalDisplayCount(g, today);
                      const hex = isDark
                        ? ACCENT_STYLES[g.accent].darkHex
                        : ACCENT_STYLES[g.accent].hex;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedGoalId(g.id)}
                          className="w-full text-left space-y-1.5 group"
                        >
                          <div className="flex items-baseline justify-between text-sm">
                            <span className="font-medium text-[#111618] dark:text-[#EEF2F4] group-hover:text-[#0F766E] dark:group-hover:text-[#2DD4BF] transition-colors truncate pr-3">
                              {g.title}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-[#647077] dark:text-[#8E9AA3] shrink-0">
                              {count}/{g.targetDays} · {pct}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#ECEFF1] dark:bg-[#1E252B] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{width: `${pct}%`, backgroundColor: hex}}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {data.photos.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-semibold text-[#111618] dark:text-[#EEF2F4]">
                    Recent progress photos
                  </h2>
                  <span className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                    {data.photos.length} total
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[...data.photos]
                    .sort((a, b) => (a.date < b.date ? 1 : -1))
                    .map((p) => {
                      const src = photoUrls[p.id] || p.builtinUrl || '';
                      const parent = data.goals.find((g) => g.id === p.goalId);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => parent && setSelectedGoalId(parent.id)}
                          className="text-left space-y-1.5 group"
                        >
                          <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#E2E6E9] dark:border-[#262E35] bg-[#F1F3F5] dark:bg-[#1E252B]">
                            {src && (
                              <img
                                src={src}
                                alt={p.caption}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                              />
                            )}
                          </div>
                          <div className="text-xs font-medium text-[#111618] dark:text-[#EEF2F4] truncate">
                            {parent?.title || 'Goal photo'}
                          </div>
                          <div className="text-[11px] text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                            Day {p.dayNumber} · {formatShortDate(p.date)}
                          </div>
                        </button>
                      );
                    })}
                </div>
              </section>
            )}
          </div>
        ) : activeTab === 'badges' ? (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4]">
                  Milestone badges
                </h1>
                <p className="mt-1 text-sm text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                  {earnedBadgesCount} of {MILESTONE_BADGES.length} earned across streaks, journals, and progress photos.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleQuickTheme}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#161B1F] text-xs font-medium text-[#323B41] dark:text-[#C7D0D6] self-start sm:self-auto"
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {isDark ? 'Light' : 'Dark'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {badgeStatus.map(({badge, current, unlocked, pct}) => (
                <div
                  key={badge.id}
                  className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 flex flex-col items-center text-center gap-3.5"
                >
                  <BadgeEmblem
                    shape={badge.shape}
                    unlocked={unlocked}
                    label={badge.shortLabel}
                    accentHex={isDark ? '#2DD4BF' : '#0F766E'}
                    size={72}
                  />
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-[#111618] dark:text-[#EEF2F4]">
                      {badge.label}
                    </h2>
                    <p className="text-xs text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
                      {badge.description}
                    </p>
                  </div>
                  <div className="w-full space-y-1.5 mt-auto pt-1">
                    <div className="h-1 w-full rounded-full bg-[#ECEFF1] dark:bg-[#1E252B] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: unlocked
                            ? isDark
                              ? '#2DD4BF'
                              : '#0F766E'
                            : isDark
                              ? '#475569'
                              : '#94A3B8',
                        }}
                      />
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#647077] dark:text-[#8E9AA3]">
                      {unlocked ? 'Unlocked' : `${current}/${badge.threshold}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <WidgetStudio
            goals={data.goals}
            config={data.widgetConfig}
            isDark={isDark}
            onChangeConfig={(next) =>
              setData((prev) => ({...prev, widgetConfig: next}))
            }
            onToggleCheckIn={handleToggleCheckIn}
            onOpenStandalone={handleOpenStandalone}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (compact h-16 <= 15% mobile height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#12161A]/95 backdrop-blur-md border-t border-[#E2E6E9] dark:border-[#222A30] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !selectedGoal;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active
                    ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                    : 'text-[#647077] dark:text-[#8E9AA3]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Goal Create / Edit Modal */}
      <GoalModal
        open={modalOpen}
        initialGoal={editingGoal}
        onClose={() => {
          setModalOpen(false);
          setEditingGoal(null);
        }}
        onSave={handleSaveGoal}
      />

      {/* Settings & Backup Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        themeMode={themeMode}
        onChangeTheme={setThemeMode}
        aiProvider={aiProvider}
        onChangeAiProvider={handleChangeAiProvider}
        data={data}
        photoUrls={photoUrls}
        onImportData={handleImportData}
        onOpenGuide={() => setGuideOpen(true)}
        onClearAll={handleClearAll}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Delayed How-to-Use Guide */}
      <QuickGuideModal
        open={guideOpen}
        hasGoals={data.goals.length > 0}
        onClose={handleCloseGuide}
        onCreateGoal={handleGuideCreateGoal}
      />

      <OfflineIndicator />
    </div>
  );
}
