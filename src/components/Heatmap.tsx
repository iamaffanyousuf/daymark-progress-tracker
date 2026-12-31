import React, {useMemo, useState} from 'react';
import {formatShortDate, getHeatmapWeeks, getTodayKey, parseDateKey} from '../utils/dates';

interface HeatmapProps {
  /** Map of YYYY-MM-DD -> count (0..maxCount) */
  counts: Record<string, number>;
  maxCount?: number;
  weeks?: number;
  accentHex?: string;
  onSelectDate?: (dateKey: string) => void;
  selectedDate?: string;
  compact?: boolean;
}

const WEEKDAY_LABELS = ['', 'M', '', 'W', '', 'F', ''];

export const Heatmap: React.FC<HeatmapProps> = ({
  counts,
  maxCount = 1,
  weeks = 16,
  accentHex = '#0F766E',
  onSelectDate,
  selectedDate,
  compact = false,
}) => {
  const [hovered, setHovered] = useState<{date: string; count: number} | null>(null);
  const today = getTodayKey();
  const grid = useMemo(() => getHeatmapWeeks(weeks, today), [weeks, today]);

  const monthLabels = useMemo(() => {
    const labels: {index: number; text: string}[] = [];
    let lastMonth = -1;
    grid.forEach((col, i) => {
      const m = parseDateKey(col[0]).getMonth();
      if (m !== lastMonth) {
        labels.push({
          index: i,
          text: parseDateKey(col[0]).toLocaleDateString('en-US', {month: 'short'}),
        });
        lastMonth = m;
      }
    });
    return labels;
  }, [grid]);

  const cellSize = compact ? 10 : 13;
  const gap = compact ? 3 : 4;

  const getOpacity = (count: number) => {
    if (count <= 0) return 0;
    const ratio = count / Math.max(1, maxCount);
    if (ratio >= 0.99) return 1;
    if (ratio >= 0.66) return 0.72;
    if (ratio >= 0.33) return 0.48;
    return 0.28;
  };

  return (
    <div className="w-full">
      <div className="overflow-x-auto no-scrollbar pb-1">
        <div className="inline-flex flex-col min-w-max">
          {!compact && (
            <div className="flex mb-1.5 pl-6 relative h-4">
              {monthLabels.map((m) => (
                <span
                  key={`${m.text}-${m.index}`}
                  className="absolute text-[11px] text-[#647077] dark:text-[#8E9AA3] whitespace-nowrap"
                  style={{left: `${24 + m.index * (cellSize + gap)}px`}}
                >
                  {m.text}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-start gap-2">
            {!compact && (
              <div
                className="flex flex-col justify-between text-[10px] text-[#8E9AA3] dark:text-[#647077] pr-1 select-none"
                style={{gap: `${gap}px`}}
              >
                {WEEKDAY_LABELS.map((lbl, idx) => (
                  <span
                    key={idx}
                    className="flex items-center justify-end"
                    style={{height: `${cellSize}px`, width: '14px'}}
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            <div className="flex" style={{gap: `${gap}px`}}>
              {grid.map((col, wIdx) => (
                <div key={wIdx} className="flex flex-col" style={{gap: `${gap}px`}}>
                  {col.map((dateKey) => {
                    const isFuture = dateKey > today;
                    const count = counts[dateKey] || 0;
                    const opacity = getOpacity(count);
                    const isSelected = selectedDate === dateKey;
                    const isToday = dateKey === today;
                    return (
                      <button
                        key={dateKey}
                        type="button"
                        disabled={isFuture || !onSelectDate}
                        onMouseEnter={() => !isFuture && setHovered({date: dateKey, count})}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => !isFuture && onSelectDate && onSelectDate(dateKey)}
                        aria-label={`${formatShortDate(dateKey)}: ${count} logged`}
                        style={{
                          width: `${cellSize}px`,
                          height: `${cellSize}px`,
                          backgroundColor: isFuture
                            ? 'transparent'
                            : opacity > 0
                              ? accentHex
                              : undefined,
                          opacity: isFuture ? 0.15 : opacity > 0 ? opacity : 1,
                        }}
                        className={`rounded-[3px] transition-transform duration-150 ${
                          opacity === 0 && !isFuture
                            ? 'bg-[#ECEFF1] dark:bg-[#1E252B]'
                            : ''
                        } ${
                          isSelected
                            ? 'ring-2 ring-offset-1 ring-[#111618] dark:ring-[#EEF2F4] dark:ring-offset-[#161B1F]'
                            : isToday
                              ? 'ring-1 ring-[#647077] dark:ring-[#8E9AA3]'
                              : ''
                        } ${!isFuture && onSelectDate ? 'hover:scale-125' : 'cursor-default'}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="mt-2.5 flex items-center justify-between gap-4 text-xs text-[#647077] dark:text-[#8E9AA3]">
          <span className="truncate tabular-nums">
            {hovered
              ? `${formatShortDate(hovered.date)} · ${hovered.count} ${
                  hovered.count === 1 ? 'check-in' : 'check-ins'
                }`
              : onSelectDate
                ? 'Tap any day to inspect or toggle check-in'
                : `Last ${weeks} weeks`}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px]">Less</span>
            {[0, 0.28, 0.56, 0.8, 1].map((lvl, i) => (
              <span
                key={i}
                className={`w-2.5 h-2.5 rounded-[2px] ${
                  lvl === 0 ? 'bg-[#ECEFF1] dark:bg-[#1E252B]' : ''
                }`}
                style={lvl > 0 ? {backgroundColor: accentHex, opacity: lvl} : undefined}
              />
            ))}
            <span className="text-[11px]">More</span>
          </div>
        </div>
      )}
    </div>
  );
};
