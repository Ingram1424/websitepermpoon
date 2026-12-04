import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getContent } from "@/lib/data";
import Header from "@/components/Header";
import ContactDock from "@/components/ContactDock";
import MobileTabBar from "@/components/MobileTabBar";
import { InquiryForm } from "@/components/Forms";
import { ContactInfo, Footer, SectionHead } from "@/components/Sections";

export const metadata: Metadata = {
  title: "ติดต่อเรา | บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด",
  description: "ติดต่อสอบถามหรือส่งแบบแปลนมาให้เราประเมินเบื้องต้นได้ฟรี วิศวกรจะตอบกลับภายใน 24 ชม.",
  alternates: { canonical: "/contact" },
};

async function Contact() {
  await connection();
  const { site, content } = await getContent();
  return (
    <>
      <Header site={site} topBar={content.topBar} />
      <main>
      <div className="relative overflow-hidden bg-bg">
          <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-[.16] grayscale" style={{ backgroundImage: "url(/photos/about.jpg)" }} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-bg via-bg/75 to-bg" />
        <section id="contact" className="container-x relative py-16 sm:py-24">
          <SectionHead n="07" en="CONTACT US" th="ติดต่อเรา" sub="พร้อมคุยรายละเอียดและประเมินราคาฟรี" desc="ติดต่อสอบถามหรือส่งแบบแปลนมาให้เราประเมินเบื้องต้นได้ฟรี วิศวกรจะตอบกลับภายใน 24 ชม." />
          <div className="grid gap-8 lg:grid-cols-5">
            <div className="lg:col-span-2"><ContactInfo site={site} /></div>
            <div className="lg:col-span-3"><InquiryForm /></div>
          </div>
        </section>
        </div>
      </main>
      <Footer site={site} />
      <ContactDock site={site} />
      <MobileTabBar />
    </>
  );
}

export default function Page() {
  return <Suspense><Contact /></Suspense>;
}
