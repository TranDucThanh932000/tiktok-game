import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import { SESSION_COOKIE, authConfigured, safeNextPath, usernameRequired, verifySessionToken } from '@/lib/auth';

export const metadata = { title: 'Đăng nhập · Bói Tình Yêu' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(Array.isArray(next) ? next[0] : next);
  if (await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value)) redirect(nextPath);

  return (
    <main className="page page-center">
      <LoginForm needsUsername={usernameRequired()} next={nextPath} configured={authConfigured()} />
    </main>
  );
}
