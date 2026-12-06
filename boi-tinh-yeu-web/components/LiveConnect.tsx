'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { parseChannel } from '@/lib/tiktok/channel';
import type { LiveMessage, LiveStatus } from '@/lib/tiktok/live-hub';

const STORAGE_KEY = 'btv-channel';

export default function LiveConnect() {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    setInput(localStorage.getItem(STORAGE_KEY) ?? '');
    const source = new EventSource('/api/live');
    source.onopen = () => setOnline(true);
    source.onerror = () => setOnline(false);
    source.onmessage = (event) => {
      const message = JSON.parse(event.data) as LiveMessage;
      if (message.type === 'status') {
        setStatus(message.status);
        if (message.status.username) setInput((prev) => prev || message.status.username);
      }
    };
    return () => source.close();
  }, []);

  async function connect(event: FormEvent) {
    event.preventDefault();
    const channel = parseChannel(input);
    if (!channel) {
      setError('Tên kênh chưa đúng. Nhập kiểu tinh.tam.2000, @tinh.tam.2000 hoặc dán link TikTok.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/live/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${res.status}`);
      localStorage.setItem(STORAGE_KEY, channel);
      setInput(channel);
    } catch (err) {
      setError(`Không kết nối được: ${err instanceof Error ? err.message : err}`);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await fetch('/api/live/channel', { method: 'DELETE' });
    } finally {
      setBusy(false);
    }
  }

  const state = !online ? 'error' : status?.state ?? 'waiting';
  const text = !online ? 'Đang kết nối tới server...' : status?.text ?? 'Đang tải...';
  const active = Boolean(status?.username) && status?.state !== 'off';

  return (
    <section className="card connect">
      <h1 className="title">Kết nối LIVE</h1>
      <div className="title-heart" aria-hidden>
        📡
      </div>
      <p className="muted">Nhập tên kênh TikTok đang (hoặc sắp) LIVE. Chưa lên LIVE thì app sẽ tự chờ.</p>

      <form className="connect-form" onSubmit={connect}>
        <label className="field">
          <span>Kênh TikTok</span>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="@tinh.tam.2000 hoặc link tiktok.com/@.../live"
            autoFocus
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>
          {active && parseChannel(input) === status?.username ? 'Kết nối lại' : 'Kết nối'}
        </button>
      </form>
      {error && <p className="error">{error}</p>}

      <div className={`connect-status ${state}`}>
        <span className="dot" />
        <div>
          <b>{text}</b>
          {status?.username && <small>Kênh: @{status.username}</small>}
          {state === 'waiting' && status?.username && <small>Đang kiểm tra 15 giây một lần, lên LIVE là tự nối.</small>}
        </div>
        {active && (
          <button type="button" className="btn btn-ghost" onClick={disconnect} disabled={busy}>
            Ngắt
          </button>
        )}
      </div>

      {state === 'connected' && (
        <div className="connect-next">
          <Link href="/" className="btn">
            ♥ Vào Bói tình yêu (bật Tự động)
          </Link>
          <Link href="/dashboard" className="btn btn-ghost">
            🎁 Dashboard quà
          </Link>
        </div>
      )}
    </section>
  );
}
