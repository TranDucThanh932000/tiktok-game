'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  authConfigured,
  checkCredentials,
  createSessionToken,
  safeNextPath,
} from '@/lib/auth';

export type LoginState = { error?: string; username?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!authConfigured()) return { error: 'Chưa đặt APP_PASSWORD trong file .env' };

  const username = String(formData.get('username') ?? '');
  const ok = await checkCredentials(username, String(formData.get('password') ?? ''));
  if (!ok) {
    // Chậm lại một chút để đoán mò mật khẩu tốn thời gian hơn.
    await new Promise((resolve) => setTimeout(resolve, 800));
    return { error: 'Sai tài khoản hoặc mật khẩu', username: username.slice(0, 100) };
  }

  const proto = (await headers()).get('x-forwarded-proto');
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: proto === 'https',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  redirect(safeNextPath(formData.get('next')));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}
