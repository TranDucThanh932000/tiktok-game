import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import LoveGame from '@/components/LoveGame';
import TopNav from '@/components/TopNav';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';

export default async function HomePage() {
  if (!(await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value))) redirect('/login');
  return (
    <main className="page">
      <TopNav current="game" />
      <LoveGame />
    </main>
  );
}
