import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getContent } from "@/lib/data";
import Header from "@/components/Header";
import Portfolio from "@/components/Portfolio";
import CtaBand from "@/components/CtaBand";
import ContactDock from "@/components/ContactDock";
import MobileTabBar from "@/components/MobileTabBar";
import { Footer } from "@/components/Sections";

export const metadata: Metadata = {
  title: "ผลงานของเรา | บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด",
  description: "ผลงานรับเหมาก่อสร้าง รีโนเวท ตกแต่งภายใน และงานระบบ จากหน้างานจริงของ เพิ่มพูน คอนทรัคชั่น",
  alternates: { canonical: "/projects" },
};

async function Projects() {
  await connection();
  const { site, content, projects } = await getContent();
  return (
    <>
      <Header site={site} topBar={content.topBar} />
      <main>
        <Portfolio projects={projects} />
        <CtaBand site={site} title="ชอบงานแบบนี้ใช่ไหม? ให้เราดูหน้างานคุณฟรี" sub="วิศวกรลงสำรวจ ประเมินงบ และทำ BOQ ให้โดยไม่มีค่าใช้จ่าย ตอบกลับภายใน 24 ชม." />
      </main>
      <Footer site={site} />
      <ContactDock site={site} />
      <MobileTabBar />
    </>
  );
}

export default function Page() {
  return <Suspense><Projects /></Suspense>;
}
