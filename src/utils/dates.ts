import {Goal, GoalMode} from '../types';

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return formatDateKey(d);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  const msPerDay = 86400000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function formatShortDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function getWeekdayShort(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', {
    weekday: 'short',
  });
}

export function getRecentDays(count: number, endKey: string = getTodayKey()): string[] {
  const list: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    list.push(addDays(endKey, -i));
  }
  return list;
}

export function getGoalDayNumber(goal: Goal, onDateKey: string = getTodayKey()): number {
  const elapsed = diffDays(goal.startDate, onDateKey) + 1;
  return Math.max(0, elapsed);
}

export function getCurrentStreak(goal: Goal, referenceDate: string = getTodayKey()): number {
  const checked = new Set(goal.checkedDates);
  if (goal.mode === GoalMode.ABSTAIN) {
    // In abstinence mode, checked dates count explicitly logged clean days,
    // and if the user hasn't broken their streak since startDate, we count consecutive
    // days ending today or yesterday if today isn't checked yet.
    const checkedStreak = countTrailingStreak(checked, referenceDate);
    if (checkedStreak > 0) return checkedStreak;
    return 0;
  }
  return countTrailingStreak(checked, referenceDate);
}

function countTrailingStreak(checked: Set<string>, referenceDate: string): number {
  let cursor = referenceDate;
  if (!checked.has(cursor)) {
    const yesterday = addDays(referenceDate, -1);
    if (!checked.has(yesterday)) return 0;
    cursor = yesterday;
  }
  let streak = 0;
  while (checked.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function getBestStreak(goal: Goal): number {
  const sorted = [...new Set(goal.checkedDates)].sort();
  let max = goal.bestStreakRecord || 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && diffDays(prev, d) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > max) max = run;
    prev = d;
  }
  for (const h of goal.streakHistory) {
    if (h.days > max) max = h.days;
  }
  return max;
}

export function getGoalProgressPercent(goal: Goal, referenceDate: string = getTodayKey()): number {
  const current =
    goal.mode === GoalMode.ABSTAIN
      ? getCurrentStreak(goal, referenceDate)
      : goal.checkedDates.filter((d) => d >= goal.startDate).length;
  if (goal.targetDays <= 0) return 0;
  return Math.min(100, Math.round((current / goal.targetDays) * 100));
}

export function getGoalDisplayCount(goal: Goal, referenceDate: string = getTodayKey()): number {
  return goal.mode === GoalMode.ABSTAIN
    ? getCurrentStreak(goal, referenceDate)
    : goal.checkedDates.filter((d) => d >= goal.startDate).length;
}

export function getTargetDateKey(goal: Goal): string {
  return addDays(goal.startDate, Math.max(0, goal.targetDays - 1));
}

export function getHeatmapWeeks(weeks: number, endKey: string = getTodayKey()): string[][] {
  const endDate = parseDateKey(endKey);
  const endDayOfWeek = endDate.getDay(); // 0=Sun..6=Sat
  const lastSaturday = addDays(endKey, 6 - endDayOfWeek);
  const totalDays = weeks * 7;
  const startKey = addDays(lastSaturday, -(totalDays - 1));
  const result: string[][] = [];
  let cursor = startKey;
  for (let w = 0; w < weeks; w++) {
    const col: string[] = [];
    for (let d = 0; d < 7; d++) {
      col.push(cursor);
      cursor = addDays(cursor, 1);
    }
    result.push(col);
  }
  return result;
}
