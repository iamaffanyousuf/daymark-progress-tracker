import {
  AccentKey,
  AppData,
  GoalCategory,
  MilestoneBadgeDef,
  Quote,
} from '../types';

export const GENERATED_IMAGES = {
  darkSlate: '/src/assets/images/widget_dark_slate_1798312794836.jpg',
};

export const ACCENT_STYLES: Record<
  AccentKey,
  {
    label: string;
    hex: string;
    darkHex: string;
    textClass: string;
    bgSoftClass: string;
    bgSolidClass: string;
    ringStroke: string;
  }
> = {
  teal: {
    label: 'Sage Teal',
    hex: '#0F766E',
    darkHex: '#2DD4BF',
    textClass: 'text-[#0F766E] dark:text-[#2DD4BF]',
    bgSoftClass: 'bg-[#0F766E]/10 dark:bg-[#2DD4BF]/15',
    bgSolidClass: 'bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488]',
    ringStroke: '#0F766E',
  },
  slate: {
    label: 'Slate Blue',
    hex: '#3B5B8C',
    darkHex: '#7BA4DB',
    textClass: 'text-[#3B5B8C] dark:text-[#7BA4DB]',
    bgSoftClass: 'bg-[#3B5B8C]/10 dark:bg-[#7BA4DB]/15',
    bgSolidClass: 'bg-[#3B5B8C] hover:bg-[#314C75] dark:bg-[#608CC8] dark:hover:bg-[#4F78B3]',
    ringStroke: '#3B5B8C',
  },
  amber: {
    label: 'Warm Clay',
    hex: '#B45309',
    darkHex: '#F59E0B',
    textClass: 'text-[#B45309] dark:text-[#FBBF24]',
    bgSoftClass: 'bg-[#B45309]/10 dark:bg-[#F59E0B]/15',
    bgSolidClass: 'bg-[#B45309] hover:bg-[#92400E] dark:bg-[#D97706] dark:hover:bg-[#B45309]',
    ringStroke: '#B45309',
  },
  olive: {
    label: 'Olive',
    hex: '#4D7C0F',
    darkHex: '#A3E635',
    textClass: 'text-[#4D7C0F] dark:text-[#A3E635]',
    bgSoftClass: 'bg-[#4D7C0F]/10 dark:bg-[#A3E635]/15',
    bgSolidClass: 'bg-[#4D7C0F] hover:bg-[#3F6212] dark:bg-[#65A30D] dark:hover:bg-[#4D7C0F]',
    ringStroke: '#4D7C0F',
  },
  plum: {
    label: 'Muted Plum',
    hex: '#6D28D9',
    darkHex: '#A78BFA',
    textClass: 'text-[#6D28D9] dark:text-[#C4B5FD]',
    bgSoftClass: 'bg-[#6D28D9]/10 dark:bg-[#A78BFA]/15',
    bgSolidClass: 'bg-[#6D28D9] hover:bg-[#5B21B6] dark:bg-[#8B5CF6] dark:hover:bg-[#7C3AED]',
    ringStroke: '#6D28D9',
  },
};

export const QUOTES: Quote[] = [
  {
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant',
    categories: [GoalCategory.CODING, GoalCategory.HABIT_BREAK, GoalCategory.HEALTH, GoalCategory.CUSTOM],
  },
  {
    text: 'Patience with small details makes perfect a large work, like the universe.',
    author: 'Rumi',
    categories: [GoalCategory.SKINCARE, GoalCategory.MINDFULNESS, GoalCategory.CUSTOM],
  },
  {
    text: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    author: 'James Clear',
    categories: [GoalCategory.CODING, GoalCategory.HABIT_BREAK, GoalCategory.LEARNING],
  },
  {
    text: 'How we spend our days is, of course, how we spend our lives.',
    author: 'Annie Dillard',
    categories: [GoalCategory.MINDFULNESS, GoalCategory.LEARNING, GoalCategory.CUSTOM],
  },
  {
    text: 'Freedom is what you do with what has been done to you, starting with today.',
    author: 'Adapted from Jean-Paul Sartre',
    categories: [GoalCategory.HABIT_BREAK, GoalCategory.MINDFULNESS],
  },
  {
    text: 'Consistency outperforms intensity when skin, habits, or skills are rebuilding.',
    author: 'Daymark Note',
    categories: [GoalCategory.SKINCARE, GoalCategory.HEALTH, GoalCategory.CODING],
  },
  {
    text: 'First forget inspiration. Habit is more dependable. Habit will sustain you.',
    author: 'Octavia E. Butler',
    categories: [GoalCategory.CODING, GoalCategory.LEARNING, GoalCategory.CUSTOM],
  },
  {
    text: 'He who conquers himself is the mightiest warrior.',
    author: 'Confucius',
    categories: [GoalCategory.HABIT_BREAK, GoalCategory.HEALTH],
  },
  {
    text: 'Gentle repetition heals faster than constant correction.',
    author: 'Daymark Note',
    categories: [GoalCategory.SKINCARE, GoalCategory.MINDFULNESS],
  },
  {
    text: 'A year from now you will wish you had stayed steady today.',
    author: 'Karen Lamb',
    categories: [GoalCategory.CODING, GoalCategory.HABIT_BREAK, GoalCategory.HEALTH, GoalCategory.LEARNING],
  },
];

export const MILESTONE_BADGES: MilestoneBadgeDef[] = [
  {
    id: 'streak-1',
    label: 'First Mark',
    shortLabel: 'Day 1',
    description: 'Completed your very first check-in.',
    kind: 'streak',
    threshold: 1,
    shape: 'circle',
  },
  {
    id: 'streak-3',
    label: 'Early Momentum',
    shortLabel: 'Day 3',
    description: 'Three consecutive days logged.',
    kind: 'streak',
    threshold: 3,
    shape: 'diamond',
  },
  {
    id: 'streak-7',
    label: 'First Week',
    shortLabel: 'Day 7',
    description: 'Held steady for a complete seven-day cycle.',
    kind: 'streak',
    threshold: 7,
    shape: 'hex',
  },
  {
    id: 'streak-14',
    label: 'Two Weeks Strong',
    shortLabel: 'Day 14',
    description: 'Fourteen days of uninterrupted follow-through.',
    kind: 'streak',
    threshold: 14,
    shape: 'arch',
  },
  {
    id: 'streak-21',
    label: 'Habit Lock',
    shortLabel: 'Day 21',
    description: 'Three full weeks — a foundational rhythm.',
    kind: 'streak',
    threshold: 21,
    shape: 'ring',
  },
  {
    id: 'streak-30',
    label: 'One Month',
    shortLabel: 'Day 30',
    description: 'Thirty consecutive days completed.',
    kind: 'streak',
    threshold: 30,
    shape: 'star',
  },
  {
    id: 'streak-60',
    label: 'Two Months',
    shortLabel: 'Day 60',
    description: 'Sixty days of durable consistency.',
    kind: 'streak',
    threshold: 60,
    shape: 'hex',
  },
  {
    id: 'streak-90',
    label: 'Quarter Year',
    shortLabel: 'Day 90',
    description: 'Ninety days — deep transformation achieved.',
    kind: 'streak',
    threshold: 90,
    shape: 'diamond',
  },
  {
    id: 'streak-100',
    label: 'The Century',
    shortLabel: 'Day 100',
    description: 'One hundred consecutive days without missing.',
    kind: 'streak',
    threshold: 100,
    shape: 'star',
  },
  {
    id: 'journal-5',
    label: 'Quiet Observer',
    shortLabel: '5 Notes',
    description: 'Recorded five daily journal reflections.',
    kind: 'journal',
    threshold: 5,
    shape: 'arch',
  },
  {
    id: 'photo-3',
    label: 'Visual Record',
    shortLabel: '3 Photos',
    description: 'Captured three progress photos to track change.',
    kind: 'photo',
    threshold: 3,
    shape: 'circle',
  },
  {
    id: 'goals-3',
    label: 'Unified System',
    shortLabel: '3 Goals',
    description: 'Actively tracking three or more timelines together.',
    kind: 'goals',
    threshold: 3,
    shape: 'ring',
  },
];

export function createEmptyAppData(): AppData {
  return {
    version: 1,
    goals: [],
    journals: [],
    photos: [],
    widgetConfig: {
      goalId: '',
      size: 'medium',
      surface: 'match',
      showQuote: true,
      showPercent: true,
      showNextBenefit: true,
      pinnedStrip: false,
    },
  };
}
