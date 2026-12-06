'use client';

import { useState, type FormEvent } from 'react';
import { NUMEROLOGY_COINS, type QueueEntry, type Viewer } from '@/lib/auto-queue';
import { TEST_NAMES } from '@/lib/test-viewers';

const MAX_SHOWN = 14;

export function Avatar({ viewer, size = 40 }: { viewer: Viewer; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (viewer.avatar && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="avatar" src={viewer.avatar} alt="" referrerPolicy="no-referrer" style={style} onError={() => setBroken(true)} />
    );
  }
  return (
    <span className="avatar avatar-fallback" style={style}>
      {Array.from(viewer.nickname)[0]?.toUpperCase() ?? '?'}
    </span>
  );
}

export function PriceBoard() {
  return (
    <div className="price-board" aria-label="Bảng giá">
      <div>
        <b>1 💎</b> Bói tình yêu
      </div>
      <div>
        <b>{NUMEROLOGY_COINS} 💎</b> Thần số học
      </div>
      <small>
        Tên 1 + Tên 2
        <br />
        Họ tên dd/mm/yyyy
      </small>
    </div>
  );
}

export function QueueStrip({ entries }: { entries: QueueEntry[] }) {
  const shown = entries.slice(0, MAX_SHOWN);
  return (
    <div className="queue">
      <div className="queue-title">Hàng chờ ({entries.length})</div>
      {entries.length ? (
        <ol className="queue-list">
          {shown.map((entry, i) => {
            const waiting = !entry.request;
            const name = entry.viewer.nickname;
            return (
              <li
                key={entry.id}
                className={`${waiting ? 'waiting' : ''} ${entry.coins ? 'paid' : 'free'}`}
                title={waiting ? `${name}: đang chờ bình luận` : name}
              >
                <span className="queue-pos">{i + 1}</span>
                <Avatar viewer={entry.viewer} />
                <span className="queue-kind">{entry.kind === 'numerology' ? '🔢' : '♥'}</span>
                <span className="queue-name">{name}</span>
                <span className="queue-coins">{waiting ? '⏳ chờ bình luận' : entry.coins ? `${entry.coins} 💎` : 'miễn phí'}</span>
              </li>
            );
          })}
          {entries.length > shown.length && <li className="queue-more">+{entries.length - shown.length}</li>}
        </ol>
      ) : (
        <p className="queue-empty">Bình luận “Tên 1 + Tên 2” để được bói nhé!</p>
      )}
    </div>
  );
}

export function NowPlaying({ entry }: { entry: QueueEntry }) {
  return (
    <div className="now-playing">
      <Avatar viewer={entry.viewer} size={34} />
      <span>
        {entry.kind === 'numerology' ? 'Xem thần số học cho' : 'Đang bói cho'} <b>{entry.viewer.nickname}</b>
      </span>
      {entry.coins > 0 && <span className="now-coins">{entry.coins} 💎</span>}
    </div>
  );
}

// Gửi bình luận/quà giả qua server để thử chế độ tự động khi chưa LIVE.
export function TestPanel() {
  const [viewer, setViewer] = useState(0);
  const [text, setText] = useState('');

  const send = (body: object) =>
    fetch('/api/live/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ viewer, ...body }) });

  function comment(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    void send({ kind: 'comment', text });
    setText('');
  }

  return (
    <details className="test-panel">
      <summary>Thử không cần LIVE</summary>
      <form onSubmit={comment}>
        <select value={viewer} onChange={(e) => setViewer(Number(e.target.value))} aria-label="Người xem thử">
          {TEST_NAMES.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="An + Bình hoặc Nguyễn Văn An 12/05/1995" maxLength={200} />
        <button type="submit" className="btn btn-ghost">
          Bình luận
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void send({ kind: 'gift', coins: 1 })}>
          Tặng 1 💎
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void send({ kind: 'gift', coins: NUMEROLOGY_COINS })}>
          Tặng {NUMEROLOGY_COINS} 💎
        </button>
      </form>
    </details>
  );
}
