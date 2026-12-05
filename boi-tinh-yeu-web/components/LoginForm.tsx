'use client';

import { useActionState } from 'react';
import { login, type LoginState } from '@/app/actions';

type Props = { needsUsername: boolean; next: string; configured: boolean };

export default function LoginForm({ needsUsername, next, configured }: Props) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={action} className="card login-card">
      <h1 className="title">Bói Tình Yêu</h1>
      <div className="title-heart" aria-hidden>♥</div>
      <p className="muted">Nhập tài khoản để vào phòng khám của Dr.Love</p>

      <input type="hidden" name="next" value={next} />
      {needsUsername && (
        <label className="field">
          <span>Tài khoản</span>
          <input name="username" autoComplete="username" required autoFocus={!state.username} defaultValue={state.username} />
        </label>
      )}
      <label className="field">
        <span>Mật khẩu</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus={!needsUsername || Boolean(state.username)}
        />
      </label>

      {!configured && <p className="error">Chưa đặt APP_PASSWORD trong file .env nên chưa đăng nhập được.</p>}
      {state.error && <p className="error">{state.error}</p>}

      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Đang kiểm tra...' : 'Vào web ♥'}
      </button>
    </form>
  );
}
