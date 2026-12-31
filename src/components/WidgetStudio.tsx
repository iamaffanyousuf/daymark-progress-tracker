import React, {useMemo, useState} from 'react';
import {Check, Copy, Download, ExternalLink, Pin} from 'lucide-react';
import {Goal, WidgetConfig, WidgetSize, WidgetSurface} from '../types';
import {ACCENT_STYLES, GENERATED_IMAGES, QUOTES} from '../data/presets';
import {
  getCurrentStreak,
  getGoalDisplayCount,
  getGoalProgressPercent,
  getTodayKey,
} from '../utils/dates';
import {ProgressRing} from './ProgressRing';
import {Heatmap} from './Heatmap';
import {PWAInstallButton} from './PWAInstallButton';

interface WidgetStudioProps {
  goals: Goal[];
  config: WidgetConfig;
  isDark: boolean;
  onChangeConfig: (next: WidgetConfig) => void;
  onToggleCheckIn: (goalId: string, dateKey: string) => void;
  onOpenStandalone: (goalId: string) => void;
}

const SURFACE_CLASSES: Record<WidgetSurface, string> = {
  match:
    'bg-white dark:bg-[#161B1F] text-[#111618] dark:text-[#EEF2F4] border-[#E2E6E9] dark:border-[#262E35]',
  light: 'bg-[#FFFFFF] text-[#111618] border-[#E2E6E9]',
  dark: 'bg-[#101417] text-[#F1F5F7] border-[#262E35]',
  sand: 'bg-[#F6F3EE] text-[#1D1B18] border-[#E3DDD3]',
  slate: 'bg-[#1B2430] text-[#F2F5F8] border-[#2D3948]',
};

export const WidgetStudio: React.FC<WidgetStudioProps> = ({
  goals,
  config,
  isDark,
  onChangeConfig,
  onToggleCheckIn,
  onOpenStandalone,
}) => {
  const [copied, setCopied] = useState(false);
  const today = getTodayKey();

  const selectedGoal = goals.find((g) => g.id === config.goalId) || goals[0];
  const effectiveDark =
    config.surface === 'dark' ||
    config.surface === 'slate' ||
    (config.surface === 'match' && isDark);

  const mutedText = effectiveDark ? 'text-[#9BA8B2]' : 'text-[#647077]';
  const subtleBorder = effectiveDark ? 'border-white/10' : 'border-black/10';

  const heatmapCounts = useMemo(() => {
    const map: Record<string, number> = {};
    if (selectedGoal) {
      selectedGoal.checkedDates.forEach((d) => {
        map[d] = 1;
      });
    }
    return map;
  }, [selectedGoal]);

  if (!selectedGoal) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-12 text-center">
        <p className="text-sm text-[#647077] dark:text-[#8E9AA3]">
          Create a goal first to design and pin your home screen widget.
        </p>
      </div>
    );
  }

  const accent = ACCENT_STYLES[selectedGoal.accent];
  const accentHex = effectiveDark ? accent.darkHex : accent.hex;
  const count = getGoalDisplayCount(selectedGoal, today);
  const pct = getGoalProgressPercent(selectedGoal, today);
  const streak = getCurrentStreak(selectedGoal, today);
  const checkedToday = selectedGoal.checkedDates.includes(today);
  const nextBenefit = [...selectedGoal.benefits]
    .sort((a, b) => a.day - b.day)
    .find((b) => count < b.day);
  const quote =
    selectedGoal.customQuotes && selectedGoal.customQuotes.length > 0
      ? selectedGoal.customQuotes[count % selectedGoal.customQuotes.length]
      : QUOTES.find((q) => q.categories.includes(selectedGoal.category)) || QUOTES[0];

  const widgetUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?widget=${encodeURIComponent(selectedGoal.id)}`
      : `/?widget=${encodeURIComponent(selectedGoal.id)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(widgetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    const isWide = config.size === 'medium' || config.size === 'strip';
    canvas.width = isWide ? 1080 : 900;
    canvas.height = config.size === 'strip' ? 320 : config.size === 'medium' ? 540 : 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgHex =
      config.surface === 'dark'
        ? '#101417'
        : config.surface === 'sand'
          ? '#F6F3EE'
          : config.surface === 'slate'
            ? '#1B2430'
            : config.surface === 'light'
              ? '#FFFFFF'
              : isDark
                ? '#161B1F'
                : '#FFFFFF';
    const fgHex = effectiveDark ? '#F1F5F7' : '#111618';
    const subHex = effectiveDark ? '#9BA8B2' : '#647077';

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle border frame
    ctx.strokeStyle = effectiveDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    // Title
    ctx.fillStyle = subHex;
    ctx.font = '500 26px "DM Sans", sans-serif';
    ctx.fillText(selectedGoal.category, 68, 86);

    ctx.fillStyle = fgHex;
    ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(selectedGoal.title, 68, 142);

    // Day hero number
    const numY = config.size === 'strip' ? 245 : 320;
    ctx.fillStyle = fgHex;
    ctx.font = '700 132px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Day ${count}`, 68, numY);

    ctx.fillStyle = subHex;
    ctx.font = '500 30px "JetBrains Mono", monospace';
    const metaLine = `of ${selectedGoal.targetDays} days  ·  ${pct}% complete  ·  ${streak}d streak`;
    ctx.fillText(metaLine, 68, numY + 54);

    // Progress bar
    const barY = config.size === 'strip' ? 270 : numY + 100;
    const barW = canvas.width - 136;
    ctx.fillStyle = effectiveDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(68, barY, barW, 16);
    ctx.fillStyle = accentHex;
    ctx.fillRect(68, barY, Math.max(12, barW * (pct / 100)), 16);

    if (config.showQuote && config.size !== 'strip') {
      ctx.fillStyle = subHex;
      ctx.font = '400 28px "DM Sans", sans-serif';
      const q = `"${quote.text}"`;
      const words = q.split(' ');
      let line = '';
      let y = barY + 90;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > barW) {
          ctx.fillText(line, 68, y);
          line = word;
          y += 40;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, 68, y);
    }

    // Watermark wordmark
    ctx.fillStyle = subHex;
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Daymark', canvas.width - 170, 82);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `daymark-widget-${selectedGoal.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4]">
            Home screen widgets
          </h1>
          <p className="mt-1 text-sm text-[#647077] dark:text-[#8E9AA3] max-w-xl">
            Customize a live widget card, pin it inside Daymark, download as a lock-screen PNG, or save a single-goal shortcut to your home screen.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Live Interactive Preview */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative rounded-2xl border border-[#E2E6E9] dark:border-[#262E35] overflow-hidden p-6 sm:p-10 min-h-[380px] flex items-center justify-center bg-[#EEF1F3] dark:bg-[#0B0D0F]">
            {effectiveDark && (
              <img
                src={GENERATED_IMAGES.darkSlate}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
              />
            )}

            {/* Small Widget 2x2 */}
            {config.size === 'small' && (
              <div
                className={`relative z-10 w-60 h-60 rounded-[28px] border p-5 flex flex-col justify-between shadow-xl ${SURFACE_CLASSES[config.surface]}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`text-[11px] font-medium truncate ${mutedText}`}>
                    {selectedGoal.category}
                  </span>
                  <ProgressRing
                    percent={pct}
                    size={36}
                    strokeWidth={3.5}
                    color={accentHex}
                    trackColor={effectiveDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'}
                  >
                    {config.showPercent ? (
                      <span className="text-[9px] font-mono tabular-nums">{pct}</span>
                    ) : null}
                  </ProgressRing>
                </div>

                <div>
                  <div className="text-5xl font-bold font-display tabular-nums leading-none tracking-tight">
                    {count}
                  </div>
                  <div className={`text-xs mt-1.5 truncate ${mutedText}`}>
                    of {selectedGoal.targetDays} days · {selectedGoal.title}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleCheckIn(selectedGoal.id, today)}
                  className={`w-full py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                    checkedToday
                      ? effectiveDark
                        ? 'bg-white/12 text-white'
                        : 'bg-black/6 text-[#111618]'
                      : 'text-white'
                  }`}
                  style={!checkedToday ? {backgroundColor: accentHex} : undefined}
                >
                  <Check className="w-3.5 h-3.5" />
                  {checkedToday ? 'Checked in' : 'Check in'}
                </button>
              </div>
            )}

            {/* Medium Widget 4x2 */}
            {config.size === 'medium' && (
              <div
                className={`relative z-10 w-full max-w-md rounded-[28px] border p-6 shadow-xl space-y-4 ${SURFACE_CLASSES[config.surface]}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className={`text-xs ${mutedText}`}>
                      {selectedGoal.category} · Day {count} of {selectedGoal.targetDays}
                    </div>
                    <h3 className="text-lg font-semibold truncate mt-0.5">
                      {selectedGoal.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleCheckIn(selectedGoal.id, today)}
                    aria-label={checkedToday ? 'Undo today check-in' : 'Check in today'}
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      checkedToday
                        ? effectiveDark
                          ? 'bg-white/15 text-white'
                          : 'bg-black/8 text-[#111618]'
                        : 'text-white'
                    }`}
                    style={!checkedToday ? {backgroundColor: accentHex} : undefined}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div
                    className={`h-2 w-full rounded-full overflow-hidden ${
                      effectiveDark ? 'bg-white/12' : 'bg-black/8'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{width: `${pct}%`, backgroundColor: accentHex}}
                    />
                  </div>
                  <div className={`flex items-center justify-between text-xs tabular-nums ${mutedText}`}>
                    <span>{streak} day streak</span>
                    {config.showPercent && <span>{pct}%</span>}
                  </div>
                </div>

                {config.showNextBenefit && nextBenefit && (
                  <div className={`pt-3 border-t text-xs ${subtleBorder} ${mutedText}`}>
                    Next milestone: Day {nextBenefit.day} — {nextBenefit.title}
                  </div>
                )}

                {config.showQuote && !nextBenefit && (
                  <p className={`pt-3 border-t text-xs italic ${subtleBorder} ${mutedText}`}>
                    &ldquo;{quote.text}&rdquo;
                  </p>
                )}
              </div>
            )}

            {/* Large Widget 4x4 */}
            {config.size === 'large' && (
              <div
                className={`relative z-10 w-full max-w-md rounded-[28px] border p-6 shadow-xl space-y-5 ${SURFACE_CLASSES[config.surface]}`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className={`text-xs ${mutedText}`}>Daymark · {selectedGoal.category}</div>
                    <h3 className="text-xl font-bold truncate mt-0.5">{selectedGoal.title}</h3>
                  </div>
                  <ProgressRing
                    percent={pct}
                    size={54}
                    strokeWidth={4.5}
                    color={accentHex}
                    trackColor={effectiveDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'}
                  >
                    <span className="text-xs font-mono font-semibold tabular-nums">{count}</span>
                  </ProgressRing>
                </div>

                <div className={`py-4 border-t border-b ${subtleBorder}`}>
                  <Heatmap
                    counts={heatmapCounts}
                    maxCount={1}
                    weeks={12}
                    accentHex={accentHex}
                    compact
                  />
                </div>

                {config.showQuote && (
                  <blockquote className={`text-xs leading-relaxed ${mutedText}`}>
                    &ldquo;{quote.text}&rdquo; — {quote.author}
                  </blockquote>
                )}

                <div className="flex items-center justify-between gap-3">
                  <div className={`text-xs tabular-nums ${mutedText}`}>
                    {streak}d streak{config.showPercent ? ` · ${pct}%` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleCheckIn(selectedGoal.id, today)}
                    className={`px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 ${
                      checkedToday
                        ? effectiveDark
                          ? 'bg-white/15 text-white'
                          : 'bg-black/8 text-[#111618]'
                        : 'text-white'
                    }`}
                    style={!checkedToday ? {backgroundColor: accentHex} : undefined}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {checkedToday ? 'Done today' : 'Check in'}
                  </button>
                </div>
              </div>
            )}

            {/* Compact Strip 4x1 */}
            {config.size === 'strip' && (
              <div
                className={`relative z-10 w-full max-w-lg rounded-2xl border px-5 py-3.5 shadow-xl flex items-center justify-between gap-4 ${SURFACE_CLASSES[config.surface]}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <ProgressRing
                    percent={pct}
                    size={38}
                    strokeWidth={3.5}
                    color={accentHex}
                    trackColor={effectiveDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'}
                  >
                    <span className="text-[10px] font-mono font-semibold tabular-nums">{count}</span>
                  </ProgressRing>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{selectedGoal.title}</div>
                    <div className={`text-xs truncate tabular-nums ${mutedText}`}>
                      Day {count} of {selectedGoal.targetDays}
                      {config.showPercent ? ` · ${pct}%` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleCheckIn(selectedGoal.id, today)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                    checkedToday
                      ? effectiveDark
                        ? 'bg-white/15 text-white'
                        : 'bg-black/8 text-[#111618]'
                      : 'text-white'
                  }`}
                  style={!checkedToday ? {backgroundColor: accentHex} : undefined}
                >
                  {checkedToday ? 'Logged' : 'Check in'}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Download widget PNG
            </button>
            <button
              type="button"
              onClick={() => onOpenStandalone(selectedGoal.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-sm font-medium text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#1E252B] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
              Open widget mode
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-sm font-medium text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#1E252B] transition-colors whitespace-nowrap shrink-0"
            >
              <Copy className="w-4 h-4" />
              {copied ? 'Link copied' : 'Copy widget link'}
            </button>
          </div>
        </div>

        {/* Customizer Panel */}
        <aside className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] p-6 space-y-6">
          <div>
            <label className="block text-xs font-medium text-[#647077] dark:text-[#8E9AA3] mb-2">
              Featured goal
            </label>
            <select
              value={selectedGoal.id}
              onChange={(e) => onChangeConfig({...config, goalId: e.target.value})}
              className="w-full rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-[#FAFAFA] dark:bg-[#0E1113] px-3.5 py-2.5 text-sm text-[#111618] dark:text-[#EEF2F4]"
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#647077] dark:text-[#8E9AA3] mb-2">
              Widget size
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-[#F1F3F5] dark:bg-[#0E1113]">
              {(
                [
                  {id: 'small', label: 'Small'},
                  {id: 'medium', label: 'Medium'},
                  {id: 'large', label: 'Large'},
                  {id: 'strip', label: 'Strip'},
                ] as {id: WidgetSize; label: string}[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeConfig({...config, size: s.id})}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    config.size === s.id
                      ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                      : 'text-[#647077] dark:text-[#8E9AA3]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#647077] dark:text-[#8E9AA3] mb-2">
              Surface theme
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 p-1 rounded-xl bg-[#F1F3F5] dark:bg-[#0E1113]">
              {(
                [
                  {id: 'match', label: 'Auto'},
                  {id: 'light', label: 'Light'},
                  {id: 'dark', label: 'Dark'},
                  {id: 'sand', label: 'Sand'},
                  {id: 'slate', label: 'Slate'},
                ] as {id: WidgetSurface; label: string}[]
              ).map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => onChangeConfig({...config, surface: sf.id})}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    config.surface === sf.id
                      ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                      : 'text-[#647077] dark:text-[#8E9AA3]'
                  }`}
                >
                  {sf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EDF0F2] dark:border-[#222A30] space-y-3">
            {[
              {
                key: 'showPercent' as const,
                label: 'Show completion percentage',
              },
              {
                key: 'showQuote' as const,
                label: 'Show daily quote',
              },
              {
                key: 'showNextBenefit' as const,
                label: 'Show next benefit milestone',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 text-sm text-[#323B41] dark:text-[#C7D0D6] cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={config[item.key]}
                  onChange={(e) => onChangeConfig({...config, [item.key]: e.target.checked})}
                  className="w-4 h-4 accent-[#0F766E] rounded"
                />
              </label>
            ))}
          </div>

          <div className="pt-4 border-t border-[#EDF0F2] dark:border-[#222A30]">
            <button
              type="button"
              onClick={() => onChangeConfig({...config, pinnedStrip: !config.pinnedStrip})}
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                config.pinnedStrip
                  ? 'border-[#0F766E] dark:border-[#2DD4BF] text-[#0F766E] dark:text-[#2DD4BF] bg-[#0F766E]/5 dark:bg-[#2DD4BF]/10'
                  : 'border-[#E2E6E9] dark:border-[#262E35] text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#1E252B]'
              }`}
            >
              <Pin className="w-4 h-4" />
              {config.pinnedStrip ? 'Pinned to top of Daymark' : 'Pin mini-widget strip to app'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
