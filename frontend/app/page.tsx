import { Suspense } from "react";
import { connection } from "next/server";
import { getContent } from "@/lib/data";
import Header from "@/components/Header";
import Portfolio from "@/components/Portfolio";
import Estimator from "@/components/Estimator";
import Reviews from "@/components/Reviews";
import ContactDock from "@/components/ContactDock";
import CtaBand from "@/components/CtaBand";
import MobileTabBar from "@/components/MobileTabBar";
import { jsonLd } from "@/lib/seo";
import { OpenAtCover } from "@/components/Motion";
import ExtensionStudio from "@/components/Extension";
import { InquiryForm } from "@/components/Forms";
import { AboutSection, AreasSection, ContactInfo, Faq, Footer, HeroSection, OfficeMap, SectionHead, ServicesSection, Ticker, TrustSection } from "@/components/Sections";

async function Home() {
  await connection();
  const { site, hero, services, projects, reviews } = await getContent();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(site)).replace(/</g, "\\u003c") }} />
      <OpenAtCover />
      <Header site={site} />
      <main>
        <HeroSection hero={hero} site={site} />
        <Ticker items={services.map((s) => s.title)} />
        <ServicesSection services={services} />
        <ExtensionStudio services={services} />
        <Portfolio projects={projects} />
        <CtaBand site={site} title="ชอบงานแบบนี้ใช่ไหม? ให้เราดูหน้างานคุณฟรี" sub="วิศวกรลงสำรวจ ประเมินงบ และทำ BOQ ให้โดยไม่มีค่าใช้จ่าย ตอบกลับภายใน 24 ชม." />
        <TrustSection site={site} />
        <Estimator site={site} />
        <Reviews reviews={reviews} />
        <CtaBand site={site} title="พร้อมเริ่มโครงการแล้วหรือยัง?" sub="บอกเราสั้นๆ ว่าอยากทำอะไร เดี๋ยวทีมงานโทรกลับพร้อมแนวทางและงบประมาณเบื้องต้น" />
        <AboutSection />
        <AreasSection />
        <Faq />
        <div className="relative overflow-hidden bg-bg">
          <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-[.16] grayscale" style={{ backgroundImage: "url(/photos/about.jpg)" }} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-bg via-bg/75 to-bg" />
        <section id="contact" className="container-x relative py-16 sm:py-24">
          <SectionHead n="07" en="CONTACT US" th="ติดต่อเรา" sub="พร้อมคุยรายละเอียดและประเมินราคาฟรี" desc="ติดต่อสอบถามหรือส่งแบบแปลนมาให้เราประเมินเบื้องต้นได้ฟรี วิศวกรจะตอบกลับภายใน 24 ชม." />
          <div className="grid gap-8 lg:grid-cols-5">
            <div className="lg:col-span-2"><ContactInfo site={site} /></div>
            <div className="lg:col-span-3"><InquiryForm /></div>
          </div>
          <OfficeMap site={site} />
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
  return <Suspense><Home /></Suspense>;
}
