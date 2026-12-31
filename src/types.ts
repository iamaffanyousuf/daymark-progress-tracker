export enum GoalCategory {
  SKINCARE = 'Skincare',
  HABIT_BREAK = 'Habit Reset',
  CODING = 'Coding',
  HEALTH = 'Health',
  LEARNING = 'Learning',
  MINDFULNESS = 'Mindfulness',
  CUSTOM = 'Custom',
}

export enum GoalMode {
  BUILD = 'build',
  ABSTAIN = 'abstain',
}

export type AppTab = 'today' | 'progress' | 'badges' | 'widgets';

export type GoalDetailTab = 'timeline' | 'journal' | 'analytics' | 'badges';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AiProviderId = 'gemini' | 'openai' | 'grok';
export type AiProviderPreference = 'auto' | AiProviderId;

export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export type AccentKey = 'teal' | 'slate' | 'amber' | 'olive' | 'plum';

export interface BenefitMilestone {
  id: string;
  day: number;
  title: string;
  description: string;
}

export interface RoutineItem {
  id: string;
  label: string;
}

export interface StreakHistoryEntry {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number;
  note?: string;
}

export interface JournalEntry {
  id: string;
  goalId: string;
  date: string; // YYYY-MM-DD
  note: string;
  mood: MoodLevel;
  energy?: number; // 1-5
  tags: string[];
  photoIds: string[];
  createdAt: string;
}

export interface ProgressPhotoMeta {
  id: string;
  goalId: string;
  date: string; // YYYY-MM-DD
  caption: string;
  dayNumber: number;
  builtinUrl?: string;
}

export interface GoalQuote {
  text: string;
  author: string;
}

export interface DailyInsight {
  day: number;
  date: string; // YYYY-MM-DD
  headline: string;
  body: string;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  mode: GoalMode;
  accent: AccentKey;
  targetDays: number;
  startDate: string; // YYYY-MM-DD (current streak start for abstain, goal start for build)
  coverImage?: string;
  checkedDates: string[]; // YYYY-MM-DD sorted unique
  routineItems: RoutineItem[];
  routineLog: Record<string, string[]>; // date -> completed routine item ids
  benefits: BenefitMilestone[];
  customQuotes?: GoalQuote[];
  dailyInsight?: DailyInsight;
  streakHistory: StreakHistoryEntry[];
  bestStreakRecord: number;
  archived?: boolean;
  createdAt: string;
}

export interface Quote {
  text: string;
  author: string;
  categories: GoalCategory[];
}

export interface MilestoneBadgeDef {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  kind: 'streak' | 'journal' | 'photo' | 'completion' | 'goals';
  threshold: number;
  shape: 'circle' | 'diamond' | 'hex' | 'arch' | 'star' | 'ring';
}

export type WidgetSize = 'small' | 'medium' | 'large' | 'strip';
export type WidgetSurface = 'match' | 'light' | 'dark' | 'sand' | 'slate';

export interface WidgetConfig {
  goalId: string;
  size: WidgetSize;
  surface: WidgetSurface;
  showQuote: boolean;
  showPercent: boolean;
  showNextBenefit: boolean;
  pinnedStrip: boolean;
}

export interface AppData {
  version: number;
  goals: Goal[];
  journals: JournalEntry[];
  photos: ProgressPhotoMeta[];
  widgetConfig: WidgetConfig;
}
