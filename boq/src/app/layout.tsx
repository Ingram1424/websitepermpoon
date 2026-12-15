import type { Metadata, Viewport } from 'next';
import { Arimo, Prompt, Sarabun } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Sidebar } from '@/components/Sidebar';
import { getCurrentUser } from '@/lib/auth';

const prompt = Prompt({
  subsets: ['thai', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-prompt',
});

const sarabun = Sarabun({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-sarabun',
});

const arimo = Arimo({
  subsets: ['latin'],
  weight: ['400', '700'],
  display: 'swap',
  variable: '--font-arimo',
});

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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentUser = await getCurrentUser();
  const initialUser = currentUser
    ? {
        id: currentUser.userId,
        username: currentUser.username,
        name: currentUser.name,
        role: currentUser.role,
        email: currentUser.email,
        customerId: currentUser.customerId,
      }
    : null;
  return (
    <html lang="th" className={`${prompt.variable} ${sarabun.variable} ${arimo.variable}`}>
      <body className={`${prompt.className} font-sans min-h-screen bg-slate-50 antialiased flex flex-col md:flex-row text-slate-800 md:h-screen md:overflow-hidden`}>
        <AuthProvider initialUser={initialUser}>
          <Sidebar />
          <main className="flex-1 flex flex-col min-w-0 min-h-screen md:min-h-0 md:h-screen md:overflow-y-auto">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
