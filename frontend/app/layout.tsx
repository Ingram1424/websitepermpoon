import type { Metadata, Viewport } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/seo";

const sarabun = Sarabun({ variable: "--font-sarabun", subsets: ["thai", "latin"], weight: ["300", "400", "500", "600", "700", "800"] });

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0c3c7a" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด | รับเหมาก่อสร้าง รีโนเวท ระบบประปาและสุขาภิบาล",
  description: "รับเหมาก่อสร้าง ปรับปรุงรีโนเวท ซ่อมแซมอาคาร รวมทั้งระบบประปาและระบบสุขาภิบาล สัญญามาตรฐาน BOQ โปร่งใส",
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "th_TH", siteName: "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด", url: "/", images: [{ url: "/photos/hero.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "เพิ่มพูน", statusBarStyle: "default" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${sarabun.variable} antialiased`}>
      <head>
        <link rel="preconnect" href="https://maps.google.com" />
        <link rel="dns-prefetch" href="https://maps.google.com" />
        <link rel="preconnect" href="https://maps.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
