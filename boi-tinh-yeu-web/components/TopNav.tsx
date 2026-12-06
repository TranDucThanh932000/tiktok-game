import Link from 'next/link';
import { logout } from '@/app/actions';

export default function TopNav({ current }: { current: 'game' | 'numerology' | 'dashboard' | 'connect' }) {
  return (
    <nav className="topnav">
      <Link href="/ket-noi" className={current === 'connect' ? 'active' : ''}>
        📡 Kết nối LIVE
      </Link>
      <Link href="/" className={current === 'game' ? 'active' : ''}>
        ♥ Bói tình yêu
      </Link>
      <Link href="/than-so-hoc" className={current === 'numerology' ? 'active' : ''}>
        🔢 Thần số học
      </Link>
      <Link href="/dashboard" className={current === 'dashboard' ? 'active' : ''}>
        🎁 Dashboard quà
      </Link>
      <form action={logout}>
        <button type="submit" className="link-btn">
          Đăng xuất
        </button>
      </form>
    </nav>
  );
}
