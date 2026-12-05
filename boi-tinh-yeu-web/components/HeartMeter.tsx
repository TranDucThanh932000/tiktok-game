'use client';

import { useId } from 'react';

const HEART =
  'M100 172 C 46 128 12 98 12 58 C 12 30 33 10 60 10 C 78 10 92 20 100 36 C 108 20 122 10 140 10 C 167 10 188 30 188 58 C 188 98 154 128 100 172 Z';
const TOP = 10;
const BOTTOM = 172;
const WAVE =
  'M-200 0 Q -175 -7 -150 0 T -100 0 T -50 0 T 0 0 T 50 0 T 100 0 T 150 0 T 200 0 T 250 0 T 300 0 T 350 0 T 400 0 V 220 H -200 Z';

type Props = { value: number; label: string; beating?: boolean };

export default function HeartMeter({ value, label, beating = false }: Props) {
  const clipId = `heart-${useId().replace(/[^\w-]/g, '')}`;
  const level = BOTTOM - ((BOTTOM - TOP) * Math.min(100, Math.max(0, value))) / 100;

  return (
    <svg viewBox="0 0 200 184" className={`heart-meter${beating ? ' beating' : ''}`} role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <path d={HEART} />
        </clipPath>
      </defs>
      <path d={HEART} fill="#fff" />
      <g clipPath={`url(#${clipId})`}>
        <g transform={`translate(0 ${level})`}>
          <path className="heart-wave" d={WAVE} />
        </g>
      </g>
      <path d={HEART} fill="none" stroke="#7b4a7e" strokeWidth="10" strokeLinejoin="round" />
      <text x="100" y="92" textAnchor="middle" dominantBaseline="middle" className="heart-label">
        {label}
      </text>
    </svg>
  );
}
