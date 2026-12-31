import React, {useState} from 'react';
import {formatShortDate, getWeekdayShort} from '../utils/dates';

interface BarDatum {
  label: string;
  sublabel?: string;
  value: number;
  maxValue: number;
}

interface BarChartProps {
  data: BarDatum[];
  accentHex?: string;
  height?: number;
  unit?: string;
}

export const WeeklyBarChart: React.FC<BarChartProps> = ({
  data,
  accentHex = '#0F766E',
  height = 156,
  unit = '',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => d.maxValue || d.value));

  return (
    <div className="w-full">
      <div className="flex items-end gap-2 sm:gap-3" style={{height}}>
        {data.map((d, i) => {
          const pct = Math.max(d.value > 0 ? 8 : 3, Math.round((d.value / maxVal) * 100));
          const isHovered = hoveredIdx === i;
          return (
            <div
              key={`${d.label}-${i}`}
              className="flex-1 flex flex-col items-center justify-end h-full group"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <span
                className={`mb-1.5 text-[11px] font-mono tabular-nums transition-opacity ${
                  isHovered || d.value > 0
                    ? 'opacity-100 text-[#111618] dark:text-[#EEF2F4]'
                    : 'opacity-0'
                }`}
              >
                {d.value}
                {unit}
              </span>
              <div className="w-full flex-1 flex items-end rounded-md overflow-hidden bg-[#F1F3F5] dark:bg-[#1E252B] max-w-[44px]">
                <div
                  className="w-full rounded-t-md transition-all duration-300"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: d.value > 0 ? accentHex : 'transparent',
                    opacity: hoveredIdx === null || isHovered ? 1 : 0.45,
                  }}
                />
              </div>
              <span className="mt-2 text-[11px] text-[#647077] dark:text-[#8E9AA3] whitespace-nowrap">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface LineDatum {
  dateKey: string;
  value: number;
}

interface AreaChartProps {
  data: LineDatum[];
  accentHex?: string;
  height?: number;
  yMax?: number;
  yLabels?: string[];
  valueSuffix?: string;
}

export const TrendAreaChart: React.FC<AreaChartProps> = ({
  data,
  accentHex = '#0F766E',
  height = 170,
  yMax,
  valueSuffix = '',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-sm text-[#647077] dark:text-[#8E9AA3]"
        style={{height}}
      >
        Log entries to visualize your trend.
      </div>
    );
  }

  const W = 560;
  const H = height;
  const padX = 14;
  const padY = 18;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;
  const maxVal = yMax ?? Math.max(1, ...data.map((d) => d.value));

  const points = data.map((d, i) => {
    const x = data.length === 1 ? W / 2 : padX + (i / (data.length - 1)) * innerW;
    const y = padY + innerH - (d.value / maxVal) * innerH;
    return {x, y, ...d};
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

  const gradId = `areaGrad-${accentHex.replace('#', '')}`;
  const active = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between mb-2 text-xs text-[#647077] dark:text-[#8E9AA3]">
        <span className="tabular-nums">
          {formatShortDate(active.dateKey)} · {getWeekdayShort(active.dateKey)}
        </span>
        <span className="font-mono font-medium text-[#111618] dark:text-[#EEF2F4] tabular-nums">
          {active.value}
          {valueSuffix}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible"
        style={{height}}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.22" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((t) => {
          const y = padY + innerH - t * innerH;
          return (
            <line
              key={t}
              x1={padX}
              x2={W - padX}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="3 4"
            />
          );
        })}

        {points.length > 1 && <path d={areaPath} fill={`url(#${gradId})`} />}
        <path
          d={linePath}
          fill="none"
          stroke={accentHex}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p, i) => (
          <g key={p.dateKey} onMouseEnter={() => setHoveredIdx(i)}>
            <rect
              x={p.x - innerW / Math.max(2, data.length) / 2}
              y={0}
              width={innerW / Math.max(1, data.length)}
              height={H}
              fill="transparent"
            />
            {(hoveredIdx === i || i === points.length - 1 || points.length <= 10) && (
              <circle
                cx={p.x}
                cy={p.y}
                r={hoveredIdx === i ? 5 : 3.2}
                fill={accentHex}
                stroke="white"
                strokeWidth="1.5"
              />
            )}
          </g>
        ))}
      </svg>
    </div>
  );
};
