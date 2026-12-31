import React, {useRef, useState} from 'react';
import {MoveHorizontal} from 'lucide-react';
import {ProgressPhotoMeta} from '../types';
import {formatShortDate} from '../utils/dates';

interface PhotoCompareProps {
  photos: ProgressPhotoMeta[];
  photoUrls: Record<string, string>;
}

export const PhotoCompare: React.FC<PhotoCompareProps> = ({photos, photoUrls}) => {
  const [mode, setMode] = useState<'slider' | 'side'>('slider');
  const [leftId, setLeftId] = useState<string>(photos[0]?.id || '');
  const [rightId, setRightId] = useState<string>(photos[photos.length - 1]?.id || '');
  const [split, setSplit] = useState(50);
  const trackRef = useRef<HTMLDivElement>(null);

  if (photos.length < 2) return null;

  const leftPhoto = photos.find((p) => p.id === leftId) || photos[0];
  const rightPhoto = photos.find((p) => p.id === rightId) || photos[photos.length - 1];
  const leftSrc = photoUrls[leftPhoto.id] || leftPhoto.builtinUrl || '';
  const rightSrc = photoUrls[rightPhoto.id] || rightPhoto.builtinUrl || '';

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100));
    setSplit(pct);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <select
            aria-label="Before photo"
            value={leftPhoto.id}
            onChange={(e) => setLeftId(e.target.value)}
            className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#161B1F] px-3 py-1.5 text-xs text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
          >
            {photos.map((p) => (
              <option key={p.id} value={p.id}>
                Day {p.dayNumber} · {formatShortDate(p.date)}
              </option>
            ))}
          </select>
          <span className="text-xs text-[#8E9AA3]">vs</span>
          <select
            aria-label="After photo"
            value={rightPhoto.id}
            onChange={(e) => setRightId(e.target.value)}
            className="rounded-lg border border-[#E2E6E9] dark:border-[#262E35] bg-white dark:bg-[#161B1F] px-3 py-1.5 text-xs text-[#111618] dark:text-[#EEF2F4] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
          >
            {photos.map((p) => (
              <option key={p.id} value={p.id}>
                Day {p.dayNumber} · {formatShortDate(p.date)}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F1F3F5] dark:bg-[#1E252B]">
          <button
            type="button"
            onClick={() => setMode('slider')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'slider'
                ? 'bg-white dark:bg-[#161B1F] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                : 'text-[#647077] dark:text-[#8E9AA3]'
            }`}
          >
            Slider
          </button>
          <button
            type="button"
            onClick={() => setMode('side')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'side'
                ? 'bg-white dark:bg-[#161B1F] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                : 'text-[#647077] dark:text-[#8E9AA3]'
            }`}
          >
            Side by side
          </button>
        </div>
      </div>

      {mode === 'slider' ? (
        <div
          ref={trackRef}
          className="relative aspect-[4/3] w-full max-w-2xl overflow-hidden rounded-xl border border-[#E2E6E9] dark:border-[#262E35] bg-[#F1F3F5] dark:bg-[#1E252B] select-none touch-none"
          onPointerMove={(e) => {
            if (e.buttons === 1) updateFromClientX(e.clientX);
          }}
          onPointerDown={(e) => updateFromClientX(e.clientX)}
        >
          {rightSrc && (
            <img
              src={rightSrc}
              alt={rightPhoto.caption || `Day ${rightPhoto.dayNumber}`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
              draggable={false}
            />
          )}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{clipPath: `inset(0 ${100 - split}% 0 0)`}}
          >
            {leftSrc && (
              <img
                src={leftSrc}
                alt={leftPhoto.caption || `Day ${leftPhoto.dayNumber}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                draggable={false}
              />
            )}
          </div>

          <div
            className="absolute top-0 bottom-0 w-px bg-white/90 shadow-sm pointer-events-none"
            style={{left: `${split}%`}}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-[#111618] shadow-md flex items-center justify-center">
              <MoveHorizontal className="w-4 h-4" />
            </div>
          </div>

          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/55 text-white text-[11px] font-medium backdrop-blur-sm tabular-nums">
            Day {leftPhoto.dayNumber}
          </div>
          <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-black/55 text-white text-[11px] font-medium backdrop-blur-sm tabular-nums">
            Day {rightPhoto.dayNumber}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[leftPhoto, rightPhoto].map((p, idx) => {
            const src = idx === 0 ? leftSrc : rightSrc;
            return (
              <figure key={`${p.id}-${idx}`} className="space-y-2">
                <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#E2E6E9] dark:border-[#262E35] bg-[#F1F3F5] dark:bg-[#1E252B]">
                  {src && (
                    <img
                      src={src}
                      alt={p.caption || `Day ${p.dayNumber}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <figcaption className="text-xs text-[#647077] dark:text-[#8E9AA3] tabular-nums">
                  Day {p.dayNumber} · {formatShortDate(p.date)}
                  {p.caption ? ` · ${p.caption}` : ''}
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );
};
