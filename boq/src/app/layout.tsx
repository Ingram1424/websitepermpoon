import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Sidebar } from '@/components/Sidebar';

export const metadata: Metadata = {
  title: 'ระบบใบเสนอราคาและ BOQ | เพิ่มพูน คอนทรัคชั่น',
  description: 'ระบบภายในสำหรับจัดทำใบเสนอราคาและ Bill of Quantities',
  // ระบบภายใน: ห้ามให้ search engine เก็บ
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-slate-50 antialiased flex flex-col md:flex-row text-slate-800 md:h-screen md:overflow-hidden print:block print:h-auto print:overflow-visible">
        <AuthProvider>
          <Sidebar />
          <main className="flex-1 flex flex-col min-w-0 min-h-screen md:min-h-0 md:h-screen md:overflow-y-auto print:h-auto print:overflow-visible">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
