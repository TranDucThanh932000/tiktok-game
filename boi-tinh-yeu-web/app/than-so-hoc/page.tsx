import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Numerology from '@/components/Numerology';
import TopNav from '@/components/TopNav';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';

export const metadata = { title: 'Thần số học · Bói Tình Yêu' };

export default async function NumerologyPage() {
  if (!(await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value))) redirect('/login?next=/than-so-hoc');
  return (
    <main className="page">
      <TopNav current="numerology" />
      <Numerology />
    </main>
  );
}
