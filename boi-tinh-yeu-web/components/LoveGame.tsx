'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import HeartMeter from './HeartMeter';
import { Fireworks, FloatingHearts } from './Effects';
import { NowPlaying, PriceBoard, QueueStrip, TestPanel } from './AutoPanel';
import { NumerologyView } from './Numerology';
import { AutoQueue, type QueueEntry, type Viewer } from '@/lib/auto-queue';
import { readLove, type Reading } from '@/lib/love';
import { calculate, formatBirth, type NumerologyResult } from '@/lib/numerology';
import { playFireworks, playHeartbeat, playReveal } from '@/lib/sound';
import type { CommentEvent, GiftEvent } from '@/lib/tiktok/gifts';
import type { LiveMessage, LiveStatus } from '@/lib/tiktok/live-hub';

type Result = { reading: Reading; me: string; crush: string; run: number };
type HistoryEntry = { key: string; me: string; crush: string; percent: number; at: number };
type NumerologyShown = { name: string; birth: string; result: NumerologyResult; run: number; ready: boolean };

const FIREWORKS_FROM = 90;
const BEAT_MS = 550;
const MEDALS = ['🥇', '🥈', '🥉', '4', '5'];
// Chế độ tự động: giữ kết quả bao lâu (tính từ lúc trái tim đổ xong) rồi sang người tiếp theo.
const LOVE_HOLD_MS = 5_000;
const NUMEROLOGY_HOLD_MS = 10_000;
// Thời gian hiện ô họ tên + ngày sinh đã điền trước khi ra kết quả thần số học.
const NUMEROLOGY_TYPING_MS = 1_200;
// Khung LIVE dọc 9:16.
const STAGE_W = 540;
const STAGE_H = 960;

const viewerOf = (event: CommentEvent | GiftEvent): Viewer => ({
  key: event.userId || event.uniqueId || event.nickname,
  nickname: event.nickname,
  uniqueId: event.uniqueId,
  avatar: event.avatar,
});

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
  const animTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const celebrateTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const soundRef = useRef(true);

  // Chế độ tự động. Hàng chờ chỉ nằm trong trang, F5 là mất.
  const [auto, setAuto] = useState(false);
  const [live, setLive] = useState<Pick<LiveStatus, 'state' | 'text'> | null>(null);
  const [, setQueueVersion] = useState(0);
  const [turn, setTurn] = useState<QueueEntry | null>(null);
  const [numView, setNumView] = useState<NumerologyShown | null>(null);
  const queueRef = useRef<AutoQueue | null>(null);
  const giftStreaks = useRef(new Set<string>());
  const turnTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Id lượt tự động đang chạy; callback của lượt cũ (đã tắt tự động) sẽ bị bỏ qua.
  const turnId = useRef(0);
  const queue = () => (queueRef.current ??= new AutoQueue());
  const bump = () => setQueueVersion((v) => v + 1);
  const scrollFrame = useRef(0);
  // Vùng kết quả cuộn được bên trong khung LIVE.
  const scrollBox = useRef<HTMLDivElement>(null);
  // Khung LIVE vẽ ở kích thước cố định STAGE_W×STAGE_H rồi phóng to/thu nhỏ cho vừa cửa sổ.
  const [stageScale, setStageScale] = useState(1);
  const [toolsRoom, setToolsRoom] = useState(false);

  // Cuộn mượt vùng kết quả tới vị trí y trong `duration` ms. Gọi lần mới thì hủy lần cuộn cũ.
  function scrollToY(y: number, duration: number) {
    cancelAnimationFrame(scrollFrame.current);
    const box = scrollBox.current;
    if (!box) return;
    const from = box.scrollTop;
    const to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, y));
    if (Math.abs(to - from) < 2) return;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      box.scrollTop = from + (to - from) * eased;
      if (t < 1) scrollFrame.current = requestAnimationFrame(step);
    };
    scrollFrame.current = requestAnimationFrame(step);
  }

  // Cuộn xuống tới khi thấy hết đáy phần tử (không cuộn ngược lên). Dùng offsetTop vì khung đang bị scale.
  function scrollToBottomOf(selector: string, duration: number) {
    const box = scrollBox.current;
    const el = box?.querySelector<HTMLElement>(selector);
    if (!box || !el) return;
    let top = 0;
    for (let n: HTMLElement | null = el; n && n !== box; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
    const target = top + el.offsetHeight - box.clientHeight + 16;
    if (target > box.scrollTop) scrollToY(target, duration);
  }

  useEffect(() => {
    if (!auto) return;
    const fit = () => {
      const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
      setStageScale(scale);
      setToolsRoom((window.innerWidth - STAGE_W * scale) / 2 >= 260);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [auto]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(scrollFrame.current);
      clearTimeout(animTimer.current);
      clearTimeout(celebrateTimer.current);
      clearTimeout(turnTimer.current);
    },
    [],
  );

  // Chế độ tự động: cuộn theo lượt bói để người xem đọc được kết quả.
  useEffect(() => {
    if (!auto || !turn) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (turn.kind === 'numerology') {
      if (!numView?.ready) scrollToY(0, 400);
      else timer = setTimeout(() => scrollToBottomOf('.numerology-result', NUMEROLOGY_HOLD_MS - 3_000), 1_500);
    } else if (!done) {
      scrollToY(0, 600);
    } else {
      // Các dòng nhận xét hiện dần trong khoảng 3,5 giây, cuộn cùng nhịp.
      scrollToBottomOf('.reading', 3_500);
    }
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, turn, done, numView?.ready]);

  // Người dùng tự lăn chuột/vuốt thì dừng cuộn tự động của lượt hiện tại.
  useEffect(() => {
    if (!auto) return;
    const stop = () => cancelAnimationFrame(scrollFrame.current);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    return () => {
      stop();
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    };
  }, [auto]);

  useEffect(() => {
    if (!auto) return;
    setLive({ state: 'waiting', text: 'Đang kết nối tới server...' });
    const source = new EventSource('/api/live?comments=1');
    source.onerror = () => setLive({ state: 'error', text: 'Mất kết nối tới server, đang thử lại...' });
    source.onmessage = (event) => {
      const message = JSON.parse(event.data) as LiveMessage;
      if (message.type === 'status') setLive(message.status);
      if (message.type === 'comment' && queue().comment(viewerOf(message.comment), message.comment.text)) bump();
      if (message.type === 'gift') {
        // Một chuỗi combo gửi về nhiều gói cùng streakKey: chỉ tính là một lần tặng.
        const seen = giftStreaks.current;
        if (seen.has(message.gift.streakKey)) return;
        seen.add(message.gift.streakKey);
        if (seen.size > 2_000) seen.delete(seen.values().next().value!);
        // Xét giá của một món quà (không nhân số lượng, không cộng dồn). Quà nào cũng ít nhất 1 xu.
        const coins = Math.max(1, message.gift.diamonds);
        if (queue().gift(viewerOf(message.gift), coins)) bump();
      }
    };
    return () => source.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  // Rảnh thì lấy người tiếp theo trong hàng chờ.
  useEffect(() => {
    if (!auto || turn) return;
    const entry = queue().next();
    if (!entry?.request) return;
    bump();
    const id = entry.id;
    const finish = () => {
      if (turnId.current !== id) return;
      turnId.current = 0;
      setNumView(null);
      setTurn(null);
    };
    turnId.current = id;
    setTurn(entry);
    const request = entry.request;
    if (request.kind === 'love') {
      setNumView(null);
      setMe(request.a);
      setCrush(request.b);
      const started = show(request.a, request.b, () => {
        if (turnId.current === id) turnTimer.current = setTimeout(finish, LOVE_HOLD_MS);
      });
      if (!started) finish();
    } else {
      // Điền họ tên + ngày sinh vào ô trước, một lúc sau mới "chạy" ra kết quả.
      const shownNum = { name: request.name, birth: formatBirth(request.birth), result: calculate(request.name, request.birth), run: id };
      setNumView({ ...shownNum, ready: false });
      turnTimer.current = setTimeout(() => {
        if (turnId.current !== id) return;
        setNumView({ ...shownNum, ready: true });
        if (soundRef.current) playReveal(80);
        turnTimer.current = setTimeout(finish, NUMEROLOGY_HOLD_MS);
      }, NUMEROLOGY_TYPING_MS);
    }
  });

  function toggleAuto(on: boolean) {
    setAuto(on);
    if (on) return;
    turnId.current = 0;
    clearTimeout(turnTimer.current);
    setTurn(null);
    setNumView(null);
  }

  // onDone chạy khi trái tim đổ xong (dùng cho chế độ tự động). Trả về false nếu thiếu tên.
  function show(nameA: string, nameB: string, onDone?: () => void): boolean {
    const reading = readLove(nameA, nameB);
    if (!reading) {
      setError('Nhập đủ tên của bạn và crush nhé!');
      return false;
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
    let finished = false;
    const tick = (now: number) => {
      if (finished) return;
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
      finished = true;
      clearTimeout(animTimer.current);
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
      onDone?.();
    };
    frame.current = requestAnimationFrame(tick);
    // Cửa sổ bị ẩn/thu nhỏ thì trình duyệt dừng requestAnimationFrame; hẹn giờ này đảm bảo lượt vẫn kết thúc.
    clearTimeout(animTimer.current);
    animTimer.current = setTimeout(() => tick(start + duration), duration + 300);
    return true;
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

  const soundButton = (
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
  );

  const autoToggle = (
    <label className="auto-toggle">
      <input type="checkbox" checked={auto} onChange={(e) => toggleAuto(e.target.checked)} />
      Tự động đọc bình luận LIVE
    </label>
  );

  const gameBody = (
    <>
      <form className="love-form" onSubmit={submit}>
        <label className="field">
          <span>Tên của bạn</span>
          <input value={me} onChange={(e) => setMe(e.target.value)} maxLength={30} placeholder="Ví dụ: Minh Anh" autoFocus readOnly={auto} />
        </label>
        <span className="love-plus" aria-hidden>
          ♥
        </span>
        <label className="field">
          <span>Tên crush</span>
          <input value={crush} onChange={(e) => setCrush(e.target.value)} maxLength={30} placeholder="Ví dụ: Tuấn Kiệt" readOnly={auto} />
        </label>
        <button className="btn" type="submit" disabled={auto}>
          {auto ? 'Đang chạy tự động...' : 'Xem độ hợp nhau'}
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
          <p className="muted">
            {auto ? 'Đang chờ bình luận “Tên 1 + Tên 2” từ LIVE...' : 'Nhập tên hai người rồi bấm “Xem độ hợp nhau” để Dr.Love phán nhé!'}
          </p>
        </div>
      )}
    </>
  );

  // Chế độ tự động: khung LIVE dọc 9:16, vừa khít cửa sổ, kết quả cuộn bên trong khung.
  if (auto) {
    return (
      <div className="live-stage">
        <div className="live-fit" style={{ width: STAGE_W * stageScale, height: STAGE_H * stageScale }}>
          <div className="live-frame" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${stageScale})` }}>
            {soundButton}
            <h1 className="title">{numView ? 'Thần Số Học' : 'Bói Tình Yêu'}</h1>
            <div className="auto-bar">
              {autoToggle}
              {live && (
                <span className={`live-status ${live.state}`}>
                  <span className="dot" />
                  {live.text}
                  {live.state === 'off' && (
                    <Link href="/ket-noi" className="live-connect-link">
                      → Kết nối LIVE
                    </Link>
                  )}
                </span>
              )}
            </div>
            <div className="auto-panel">
              <PriceBoard />
              <QueueStrip entries={queue().list()} />
            </div>
            {turn && <NowPlaying entry={turn} />}
            <div className="live-scroll" ref={scrollBox}>
              {numView ? (
                <>
                  <div className="numerology-form">
                    <label className="field">
                      <span>Họ và tên</span>
                      <input value={numView.name} readOnly />
                    </label>
                    <label className="field">
                      <span>Ngày sinh</span>
                      <input value={numView.birth} readOnly />
                    </label>
                  </div>
                  {numView.ready ? (
                    <NumerologyView key={numView.run} name={numView.name} birth={numView.birth} result={numView.result} />
                  ) : (
                    <p className="num-calculating">✦ Đang tính thần số học...</p>
                  )}
                </>
              ) : (
                gameBody
              )}
            </div>
          </div>
        </div>
        {toolsRoom && (
          <aside className="live-tools">
            <TestPanel />
          </aside>
        )}
        {celebrate && result && <Fireworks key={result.run} />}
      </div>
    );
  }

  return (
    <>
      <section className="card game">
        {soundButton}
        <h1 className="title">Bói Tình Yêu</h1>
        <div className="title-heart" aria-hidden>
          ♥
        </div>
        <div className="auto-bar">{autoToggle}</div>
        {gameBody}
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
