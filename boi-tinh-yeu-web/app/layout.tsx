import type { Metadata, Viewport } from 'next';
import { Baloo_2, Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';

const display = Baloo_2({ subsets: ['latin', 'vietnamese'], weight: ['600', '800'], variable: '--font-display' });
const body = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '700'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'Bói Tình Yêu',
  description: 'Nhập tên bạn và crush để xem hai bạn hợp nhau bao nhiêu %',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#ee6aa7' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
