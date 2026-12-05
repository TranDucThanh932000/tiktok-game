'use client';

import { useEffect, useMemo, useState } from 'react';
import type { GiftEvent } from '@/lib/tiktok/gifts';
import type { LiveMessage, LiveStatus } from '@/lib/tiktok/live-hub';

const MAX_ROWS = 2000;

// Quà combo tới thành nhiều gói cùng streakKey: cộng dồn vào dòng đang chạy combo và đưa lên đầu.
function addGift(rows: GiftEvent[], gift: GiftEvent): GiftEvent[] {
  const index = gift.streakKey !== gift.id ? rows.findIndex((row) => row.streakKey === gift.streakKey && row.streaking) : -1;
  if (index === -1) return [gift, ...rows].slice(0, MAX_ROWS);
  const row = rows[index];
  const merged = { ...row, count: row.count + gift.count, streaking: gift.streaking, at: gift.at };
  return [merged, ...rows.slice(0, index), ...rows.slice(index + 1)];
}

const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour12: false });

export default function GiftDashboard() {
  const [rows, setRows] = useState<GiftEvent[]>([]);
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [online, setOnline] = useState(false);
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const source = new EventSource('/api/live');
    source.onopen = () => setOnline(true);
    source.onerror = () => setOnline(false);
    source.onmessage = (event) => {
      const message = JSON.parse(event.data) as LiveMessage;
      if (message.type === 'status') setStatus(message.status);
      if (message.type === 'gift') setRows((prev) => addGift(prev, message.gift));
    };
    return () => source.close();
  }, []);

  const stats = useMemo(() => {
    const people = new Set(rows.map((row) => row.userId || row.uniqueId || row.nickname));
    return {
      gifts: rows.reduce((sum, row) => sum + row.count, 0),
      people: people.size,
      coins: rows.reduce((sum, row) => sum + row.count * row.diamonds, 0),
    };
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => [row.nickname, row.uniqueId, row.userId, row.giftName].some((v) => v.toLowerCase().includes(q)));
  }, [rows, query]);

  async function sendTestGift() {
    setSending(true);
    try {
      await fetch('/api/live/test', { method: 'POST' });
    } finally {
      setSending(false);
    }
  }

  const state = !online ? 'error' : status?.state ?? 'waiting';
  const statusText = !online ? 'Đang kết nối tới server...' : status?.text ?? 'Đang kết nối...';

  return (
    <section className="card dashboard">
      <header className="dash-head">
        <div>
          <h1 className="title title-left">Dashboard quà</h1>
          <p className={`live-status ${state}`}>
            <span className="dot" />
            {statusText}
          </p>
        </div>
        <div className="dash-actions">
          <button className="btn btn-ghost" type="button" onClick={sendTestGift} disabled={sending}>
            Gửi quà thử
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setRows([])} disabled={!rows.length}>
            Xóa danh sách
          </button>
        </div>
      </header>

      <div className="stats">
        <div>
          <b>{stats.gifts.toLocaleString('vi-VN')}</b>
          <span>lượt quà</span>
        </div>
        <div>
          <b>{stats.people.toLocaleString('vi-VN')}</b>
          <span>người tặng</span>
        </div>
        <div>
          <b>{stats.coins.toLocaleString('vi-VN')}</b>
          <span>xu</span>
        </div>
      </div>

      <input
        className="search"
        placeholder="Tìm theo tên, ID hoặc tên quà..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <p className="muted small">Danh sách chỉ nằm trên trang này, tải lại trang (F5) là mất.</p>

      <div className="table-wrap">
        <table className="gift-table">
          <thead>
            <tr>
              <th>Giờ</th>
              <th>Người tặng</th>
              <th>ID</th>
              <th>Quà</th>
              <th className="num">Xu</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.streakKey === row.id ? row.id : `${row.streakKey}:${row.id}`} className={row.streaking ? 'streaking' : ''}>
                <td className="time">{timeOf(row.at)}</td>
                <td>
                  <div className="who">
                    {row.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.avatar} alt="" referrerPolicy="no-referrer" loading="lazy" />
                    ) : (
                      <span className="avatar-fallback">{row.nickname.slice(0, 1).toUpperCase()}</span>
                    )}
                    <span>{row.nickname}</span>
                  </div>
                </td>
                <td className="ids">
                  {row.uniqueId && <span>@{row.uniqueId}</span>}
                  {row.userId && <small>{row.userId}</small>}
                </td>
                <td>
                  <span className="gift-name">{row.giftName}</span>
                  <span className="gift-count">×{row.count}</span>
                </td>
                <td className="num">{(row.diamonds * row.count).toLocaleString('vi-VN')}</td>
              </tr>
            ))}
            {!visible.length && (
              <tr>
                <td colSpan={5} className="empty">
                  {rows.length ? 'Không có quà nào khớp với ô tìm kiếm' : 'Chưa có ai tặng quà. Quà mới sẽ hiện ở đây ngay khi có.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
