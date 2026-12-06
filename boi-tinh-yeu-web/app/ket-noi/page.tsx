import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import LiveConnect from '@/components/LiveConnect';
import TopNav from '@/components/TopNav';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';

export const metadata = { title: 'Kết nối LIVE · Bói Tình Yêu' };

export default async function ConnectPage() {
  if (!(await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value))) redirect('/login?next=/ket-noi');
  return (
    <main className="page">
      <TopNav current="connect" />
      <LiveConnect />
    </main>
  );
}
