'use client';

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import HeartMeter from './HeartMeter';
import { Fireworks, FloatingHearts } from './Effects';
import { readLove, type Reading } from '@/lib/love';
import { playFireworks, playHeartbeat, playReveal } from '@/lib/sound';

type Result = { reading: Reading; me: string; crush: string; run: number };
type HistoryEntry = { key: string; me: string; crush: string; percent: number; at: number };

const FIREWORKS_FROM = 90;
const BEAT_MS = 550;
const MEDALS = ['🥇', '🥈', '🥉', '4', '5'];

export default function LoveGame() {
  const [me, setMe] = useState('');
  const [crush, setCrush] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [sound, setSound] = useState(true);
  // Lịch sử chỉ nằm trong trang, F5 là mất.
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const frame = useRef(0);
  const celebrateTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const soundRef = useRef(true);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(celebrateTimer.current);
    },
    [],
  );

  function show(nameA: string, nameB: string) {
    const reading = readLove(nameA, nameB);
    if (!reading) {
      setError('Nhập đủ tên của bạn và crush nhé!');
      return;
    }
    const a = nameA.trim();
    const b = nameB.trim();
    setError('');
    cancelAnimationFrame(frame.current);
    clearTimeout(celebrateTimer.current);
    setCelebrate(false);
    setResult((prev) => ({ reading, me: a, crush: b, run: (prev?.run ?? 0) + 1 }));
    setShown(0);
    setDone(false);

    const start = performance.now();
    const duration = 900 + reading.percent * 14;
    let lastBeat = -Infinity;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round((1 - (1 - t) ** 3) * reading.percent));
      if (t < 1) {
        if (soundRef.current && now - lastBeat >= BEAT_MS) {
          lastBeat = now;
          playHeartbeat();
        }
        frame.current = requestAnimationFrame(tick);
        return;
      }
      setDone(true);
      setHistory((prev) =>
        [{ key: reading.key, me: a, crush: b, percent: reading.percent, at: Date.now() }, ...prev.filter((e) => e.key !== reading.key)].slice(0, 200),
      );
      if (soundRef.current) playReveal(reading.percent);
      if (reading.percent >= FIREWORKS_FROM) {
        setCelebrate(true);
        if (soundRef.current) playFireworks();
        celebrateTimer.current = setTimeout(() => setCelebrate(false), 3500);
      }
    };
    frame.current = requestAnimationFrame(tick);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    show(me, crush);
  }

  function replay(entry: HistoryEntry) {
    setMe(entry.me);
    setCrush(entry.crush);
    show(entry.me, entry.crush);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const top = [...history].sort((x, y) => y.percent - x.percent || y.at - x.at).slice(0, 5);
  const linesDelay = 0.4 + (result?.reading.scores.length ?? 0) * 0.15;

  return (
    <>
      <section className="card game">
        <button
          type="button"
          className="sound-toggle"
          onClick={() => {
            soundRef.current = !sound;
            setSound(!sound);
          }}
          title={sound ? 'Tắt tiếng' : 'Bật tiếng'}
          aria-label={sound ? 'Tắt tiếng' : 'Bật tiếng'}
        >
          {sound ? '🔊' : '🔇'}
        </button>
        <h1 className="title">Bói Tình Yêu</h1>
        <div className="title-heart" aria-hidden>
          ♥
        </div>

        <form className="love-form" onSubmit={submit}>
          <label className="field">
            <span>Tên của bạn</span>
            <input value={me} onChange={(e) => setMe(e.target.value)} maxLength={30} placeholder="Ví dụ: Minh Anh" autoFocus />
          </label>
          <span className="love-plus" aria-hidden>
            ♥
          </span>
          <label className="field">
            <span>Tên crush</span>
            <input value={crush} onChange={(e) => setCrush(e.target.value)} maxLength={30} placeholder="Ví dụ: Tuấn Kiệt" />
          </label>
          <button className="btn" type="submit">
            Xem độ hợp nhau
          </button>
        </form>
        {error && <p className="error">{error}</p>}

        {result ? (
          <div className="result">
            <p className="intro">Dưới đây là kết quả của công thức mà Dr.Love đã phát minh ra!</p>
            <div className="heart-row">
              <span className="heart-name" title={result.me}>
                {result.me}
              </span>
              <div className="heart-stage">
                <HeartMeter value={shown} label={`${shown}%`} beating={!done} />
                {done && <FloatingHearts key={result.run} percent={result.reading.percent} />}
              </div>
              <span className="heart-name" title={result.crush}>
                {result.crush}
              </span>
            </div>
            {done && (
              <div className="reading" key={result.run}>
                <p className="headline">{result.reading.headline}</p>
                <ul className="scores">
                  {result.reading.scores.map((score, i) => (
                    <li key={score.label} style={{ animationDelay: `${0.15 + i * 0.15}s` }}>
                      <span className="score-label">
                        <span aria-hidden>{score.icon}</span> {score.label}
                      </span>
                      <span className="score-bar">
                        <span
                          style={{ '--w': `${score.value}%`, animationDelay: `${0.25 + i * 0.15}s` } as CSSProperties}
                        />
                      </span>
                      <b className="score-value">{score.value}%</b>
                    </li>
                  ))}
                </ul>
                {result.reading.lines.map((line, i) => (
                  <p key={i} style={{ animationDelay: `${linesDelay + i * 0.35}s` }}>
                    {line}
                  </p>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="result idle">
            <HeartMeter value={0} label="?%" />
            <p className="muted">Nhập tên hai người rồi bấm “Xem độ hợp nhau” để Dr.Love phán nhé!</p>
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="history">
          <div className="card history-card">
            <h2>🕒 Vừa bói</h2>
            <ul>
              {history.slice(0, 8).map((entry) => (
                <li key={entry.key}>
                  <button type="button" onClick={() => replay(entry)}>
                    <span className="pair">
                      {entry.me} <span className="pair-heart">♥</span> {entry.crush}
                    </span>
                    <b>{entry.percent}%</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="card history-card">
            <h2>🏆 Cặp hợp nhất</h2>
            <ol>
              {top.map((entry, i) => (
                <li key={entry.key}>
                  <button type="button" onClick={() => replay(entry)}>
                    <span className="medal">{MEDALS[i]}</span>
                    <span className="pair">
                      {entry.me} <span className="pair-heart">♥</span> {entry.crush}
                    </span>
                    <b>{entry.percent}%</b>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <p className="muted small history-note">Lịch sử chỉ lưu trên trang này, tải lại trang (F5) là mất.</p>
        </section>
      )}

      {celebrate && result && <Fireworks key={result.run} />}
    </>
  );
}
