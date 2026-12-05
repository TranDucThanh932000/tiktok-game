'use client';

import { useState, type CSSProperties } from 'react';

const HEARTS = ['♥', '💗', '💖', '💕', '💘'];
const COLORS = ['#ee6aa7', '#ffb3d1', '#b57edc', '#ffd166', '#ff6f91', '#7bdff2'];

type Vars = CSSProperties & Record<`--${string}`, string | number>;

// Tim bay lên quanh trái tim kết quả; càng hợp nhau càng nhiều tim. Gắn key mới để bắn đợt mới.
export function FloatingHearts({ percent }: { percent: number }) {
  const [hearts] = useState(() =>
    Array.from({ length: 4 + Math.round(percent / 7) }, () => ({
      char: HEARTS[Math.floor(Math.random() * HEARTS.length)],
      style: {
        left: `${10 + Math.random() * 80}%`,
        fontSize: `${14 + Math.random() * 20}px`,
        animationDelay: `${Math.random() * 1.4}s`,
        animationDuration: `${2.2 + Math.random() * 1.6}s`,
        '--drift': `${(Math.random() * 2 - 1) * 60}px`,
      } as Vars,
    })),
  );
  return (
    <div className="floating-hearts" aria-hidden>
      {hearts.map((heart, i) => (
        <span key={i} style={heart.style}>
          {heart.char}
        </span>
      ))}
    </div>
  );
}

// Pháo hoa phủ cả màn hình, mỗi chùm 14 hạt bắn ra theo vòng tròn.
export function Fireworks() {
  const [bursts] = useState(() =>
    Array.from({ length: 6 }, (_, b) => ({
      style: { left: `${12 + Math.random() * 76}%`, top: `${12 + Math.random() * 45}%` },
      particles: Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const distance = 70 + Math.random() * 60;
        return {
          '--dx': `${Math.cos(angle) * distance}px`,
          '--dy': `${Math.sin(angle) * distance}px`,
          background: COLORS[(b + i) % COLORS.length],
          animationDelay: `${b * 0.25}s`,
        } as Vars;
      }),
    })),
  );
  return (
    <div className="fireworks" aria-hidden>
      {bursts.map((burst, b) => (
        <div key={b} className="burst" style={burst.style}>
          {burst.particles.map((style, i) => (
            <span key={i} style={style} />
          ))}
        </div>
      ))}
    </div>
  );
}
