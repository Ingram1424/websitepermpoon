import type { Metadata } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";

const sarabun = Sarabun({ variable: "--font-sarabun", subsets: ["thai", "latin"], weight: ["300", "400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด | รับเหมาก่อสร้าง รีโนเวท ระบบประปาและสุขาภิบาล",
  description: "รับเหมาก่อสร้าง ปรับปรุงรีโนเวท ซ่อมแซมอาคาร รวมทั้งระบบประปาและระบบสุขาภิบาล สัญญามาตรฐาน BOQ โปร่งใส",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${sarabun.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
