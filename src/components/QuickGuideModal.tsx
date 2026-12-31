import React, {useEffect, useState} from 'react';
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Plus,
  Wand2,
  X,
} from 'lucide-react';

interface QuickGuideModalProps {
  open: boolean;
  hasGoals: boolean;
  onClose: () => void;
  onCreateGoal: () => void;
}

const GUIDE_STEPS = [
  {
    icon: Plus,
    label: 'Step 1 of 4',
    title: 'Create your own timeline',
    body: 'Tap New goal to track building a daily habit or breaking one. Pick your target number of days, start date, accent color, and any optional daily checklist steps.',
  },
  {
    icon: CalendarCheck2,
    label: 'Step 2 of 4',
    title: 'Check in from the 7-day bar',
    body: 'Today stays centered so you never have to scroll. Tap any past day to backfill check-ins, and open a goal card to save journal notes, mood ratings, and progress photos.',
  },
  {
    icon: Wand2,
    label: 'Step 3 of 4',
    title: 'Tailored quotes & benefits',
    body: 'Add your own day-by-day benefit milestones or use the AI generator to create tailored quotes and timelines. In Settings, choose Auto, Gemini, ChatGPT, or Grok.',
  },
  {
    icon: LayoutGrid,
    label: 'Step 4 of 4',
    title: 'Heatmaps, widgets & backups',
    body: 'Use Progress and Badges to review streaks, or Widgets to pin a live strip and export cards. Everything stays private on your device with JSON backup in Settings.',
  },
];

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  open,
  hasGoals,
  onClose,
  onCreateGoal,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!open) {
      setVisible(false);
      return;
    }
    setStepIndex(0);
    const frame = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const step = GUIDE_STEPS[stepIndex];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm sm:p-4 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#161B1F] border border-[#E2E6E9] dark:border-[#262E35] shadow-2xl overflow-hidden transition-all duration-300 ${
          visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <span className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3] tabular-nums">
            {step.label}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-lg text-[#647077] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[#0F766E]/10 dark:bg-[#2DD4BF]/15 text-[#0F766E] dark:text-[#2DD4BF] flex items-center justify-center">
            <Icon className="w-5 h-5" />
          </div>

          <div className="space-y-2">
            <h2
              id="quick-guide-title"
              className="text-xl font-bold tracking-tight text-[#111618] dark:text-[#EEF2F4]"
            >
              {step.title}
            </h2>
            <p className="text-sm text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
              {step.body}
            </p>
          </div>

          <div className="flex items-center gap-1.5 pt-2">
            {GUIDE_STEPS.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Go to ${s.label}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-7 bg-[#0F766E] dark:bg-[#2DD4BF]'
                    : 'w-2.5 bg-[#DCE1E5] dark:bg-[#2A333B] hover:bg-[#B6C0C6] dark:hover:bg-[#3C4852]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#EDF0F2] dark:border-[#222A30]">
          <button
            type="button"
            onClick={isFirst ? onClose : () => setStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#647077] dark:text-[#8E9AA3] hover:text-[#111618] dark:hover:text-[#EEF2F4] transition-colors py-2"
          >
            {!isFirst && <ChevronLeft className="w-3.5 h-3.5" />}
            {isFirst ? 'Skip' : 'Back'}
          </button>

          <div className="flex items-center gap-2">
            {isLast ? (
              hasGoals ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white transition-colors"
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg text-[#647077] dark:text-[#8E9AA3] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={onCreateGoal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Create first goal
                  </button>
                </>
              )
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(GUIDE_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F766E] hover:bg-[#0D655E] dark:bg-[#14B8A6] dark:hover:bg-[#0D9488] text-white transition-colors"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
