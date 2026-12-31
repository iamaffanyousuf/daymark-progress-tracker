import React from 'react';
import {MilestoneBadgeDef} from '../types';

interface BadgeEmblemProps {
  shape: MilestoneBadgeDef['shape'];
  unlocked: boolean;
  label: string;
  accentHex?: string;
  size?: number;
}

export const BadgeEmblem: React.FC<BadgeEmblemProps> = ({
  shape,
  unlocked,
  label,
  accentHex = '#0F766E',
  size = 64,
}) => {
  const stroke = unlocked ? accentHex : 'currentColor';
  const fill = unlocked ? `${accentHex}16` : 'transparent';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${
        unlocked
          ? 'text-[#111618] dark:text-[#EEF2F4]'
          : 'text-slate-300 dark:text-slate-700'
      }`}
      style={{width: size, height: size}}
    >
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        {shape === 'circle' && (
          <>
            <circle cx="32" cy="32" r="25" fill={fill} stroke={stroke} strokeWidth="2" />
            <circle cx="32" cy="32" r="19" stroke={stroke} strokeWidth="1" strokeOpacity="0.35" strokeDasharray="3 3" />
          </>
        )}
        {shape === 'diamond' && (
          <path
            d="M32 6 L56 32 L32 58 L8 32 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {shape === 'hex' && (
          <path
            d="M32 6 L54 19 V45 L32 58 L10 45 V19 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {shape === 'arch' && (
          <path
            d="M12 52 V28 A20 20 0 0 1 52 28 V52 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {shape === 'ring' && (
          <>
            <circle cx="32" cy="32" r="25" fill={fill} stroke={stroke} strokeWidth="2.5" />
            <circle cx="32" cy="32" r="17" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.5" />
          </>
        )}
        {shape === 'star' && (
          <path
            d="M32 6 L39.5 23.5 L58 25.5 L44 38 L48 56 L32 46.5 L16 56 L20 38 L6 25.5 L24.5 23.5 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
      </svg>
      <span
        className={`absolute font-mono text-[10px] font-semibold tracking-tight tabular-nums ${
          unlocked
            ? 'text-[#111618] dark:text-[#EEF2F4]'
            : 'text-slate-400 dark:text-slate-600'
        }`}
      >
        {label.replace('Day ', '')}
      </span>
    </div>
  );
};
