'use client';

import { useState, type FormEvent } from 'react';
import { CHART_ROWS, calculate, displayNumber, nameWords, parseBirthDate, type NumerologyResult } from '@/lib/numerology';
import { ARROWS, DAY_NUMBER, EXPRESSION, LIFE_PATH, MISSING, PERSONALITY, PERSONAL_YEAR, SOUL } from '@/lib/numerology-content';

type Shown = { name: string; birth: string; result: NumerologyResult; run: number };

export default function Numerology() {
  const [name, setName] = useState('');
  const [birth, setBirth] = useState('');
  const [error, setError] = useState('');
  const [shown, setShown] = useState<Shown | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!nameWords(name).length) {
      setError('Nhập họ và tên đầy đủ nhé!');
      return;
    }
    const date = parseBirthDate(birth);
    if (!date) {
      setError('Ngày sinh chưa đúng, hãy nhập theo dạng ngày/tháng/năm, ví dụ 12/05/1999.');
      return;
    }
    setError('');
    const pad = (n: number) => String(n).padStart(2, '0');
    setShown((prev) => ({
      name: name.trim().replace(/\s+/g, ' '),
      birth: `${pad(date.day)}/${pad(date.month)}/${date.year}`,
      result: calculate(name, date),
      run: (prev?.run ?? 0) + 1,
    }));
  }

  const r = shown?.result;
  const lp = r ? LIFE_PATH[r.lifePath] : null;

  return (
    <section className="card numerology">
      <h1 className="title">Thần Số Học</h1>
      <div className="title-heart" aria-hidden>
        ✦
      </div>
      <p className="muted">Nhập họ tên đầy đủ (theo giấy khai sinh) và ngày sinh dương lịch.</p>

      <form className="numerology-form" onSubmit={submit}>
        <label className="field">
          <span>Họ và tên</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ví dụ: Nguyễn Thị Minh Anh" autoFocus />
        </label>
        <label className="field">
          <span>Ngày sinh</span>
          <input value={birth} onChange={(e) => setBirth(e.target.value)} maxLength={10} placeholder="dd/mm/yyyy" inputMode="numeric" />
        </label>
        <button className="btn" type="submit">
          Xem thần số học
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      <p className="muted small center">Thông tin chỉ được tính trên trình duyệt này, không gửi đi và không lưu lại.</p>

      {shown && r && lp && (
        <div className="numerology-result" key={shown.run}>
          <div className="lp-hero">
            <div className="lp-circle">
              <span>{displayNumber(r.lifePath)}</span>
            </div>
            <div className="lp-head">
              <p className="lp-label">
                Số chủ đạo của <b>{shown.name}</b> · {shown.birth}
              </p>
              <h2>{lp.title}</h2>
              <div className="chips">
                {lp.keywords.map((k) => (
                  <span key={k}>{k}</span>
                ))}
              </div>
              <p className="lp-steps">{r.lifePathSteps}</p>
            </div>
          </div>

          <p className="lp-overview">{lp.overview}</p>

          <div className="lp-grid">
            <div className="lp-block">
              <h3>💪 Điểm mạnh</h3>
              <ul>
                {lp.strengths.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="lp-block">
              <h3>🌱 Cần cải thiện</h3>
              <ul>
                {lp.weaknesses.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="lp-block">
              <h3>💞 Tình yêu</h3>
              <p>{lp.love}</p>
            </div>
            <div className="lp-block">
              <h3>💼 Nghề nghiệp phù hợp</h3>
              <p>{lp.career}</p>
            </div>
          </div>
          <p className="lp-advice">
            <b>Lời khuyên:</b> {lp.advice}
          </p>

          <h2 className="section-title">Các chỉ số khác</h2>
          <div className="num-cards">
            <NumberCard label="Số ngày sinh" hint="Năng khiếu tự nhiên" value={r.dayNumber} text={DAY_NUMBER[r.dayNumber]} />
            <NumberCard label="Số linh hồn" hint="Khao khát bên trong" value={r.soul} text={r.soul ? SOUL[r.soul] : undefined} />
            <NumberCard
              label="Số tính cách"
              hint="Ấn tượng bên ngoài"
              value={r.personality}
              text={r.personality ? PERSONALITY[r.personality] : undefined}
            />
            <NumberCard
              label="Số sứ mệnh"
              hint="Tài năng, con đường"
              value={r.expression}
              text={r.expression ? EXPRESSION[r.expression] : undefined}
            />
            <NumberCard
              label={`Năm cá nhân ${r.currentYear}`}
              hint="Năng lượng của năm nay"
              value={r.personalYear}
              text={PERSONAL_YEAR[r.personalYear]}
            />
          </div>

          <h2 className="section-title">Biểu đồ ngày sinh</h2>
          <div className="birth-chart-wrap">
            <div className="birth-chart" role="table" aria-label="Biểu đồ ngày sinh">
              {CHART_ROWS.flat().map((digit) => (
                <div key={digit} className={r.counts[digit] ? (r.counts[digit] >= 4 ? 'filled long' : 'filled') : 'empty'} role="cell">
                  {r.counts[digit] ? String(digit).repeat(r.counts[digit]) : <small>{digit}</small>}
                </div>
              ))}
            </div>
            <div className="chart-notes">
              {r.arrows.length > 0 ? (
                <ul className="arrows">
                  {r.arrows.map(({ id, full }) => {
                    const [title, text] = full ? ARROWS[id].full : ARROWS[id].empty;
                    return (
                      <li key={id} className={full ? 'full' : 'empty'}>
                        <b>
                          {full ? '➚' : '○'} {title} ({id})
                        </b>
                        <span>{text}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="muted small">Biểu đồ không có mũi tên nào đủ hoặc trống hoàn toàn: các năng lượng khá cân bằng.</p>
              )}
              {r.missing.length > 0 && (
                <div className="missing">
                  <h3>Số thiếu trong biểu đồ</h3>
                  <ul>
                    {r.missing.map((d) => (
                      <li key={d}>
                        <b>{d}:</b> {MISSING[d]}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <p className="muted small center">Thần số học chỉ mang tính tham khảo và giải trí.</p>
        </div>
      )}
    </section>
  );
}

function NumberCard({ label, hint, value, text }: { label: string; hint: string; value: number | null; text?: string }) {
  return (
    <div className="num-card">
      <div className="num-badge">{value ? displayNumber(value) : '–'}</div>
      <div>
        <h3>{label}</h3>
        <p className="num-hint">{hint}</p>
        <p>{text ?? 'Tên chưa đủ chữ cái để tính chỉ số này.'}</p>
      </div>
    </div>
  );
}
