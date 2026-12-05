import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import GiftDashboard from '@/components/GiftDashboard';
import TopNav from '@/components/TopNav';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';

export const metadata = { title: 'Dashboard quà · Bói Tình Yêu' };

export default async function DashboardPage() {
  if (!(await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value))) redirect('/login?next=/dashboard');
  return (
    <main className="page page-wide">
      <TopNav current="dashboard" />
      <GiftDashboard />
    </main>
  );
}
