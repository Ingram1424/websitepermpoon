import { Suspense } from "react";
import { connection } from "next/server";
import { getHero, getProjects, getReviews, getServices, getSite } from "@/lib/data";
import Header from "@/components/Header";
import Portfolio from "@/components/Portfolio";
import Estimator from "@/components/Estimator";
import Reviews from "@/components/Reviews";
import { OpenAtCover, ScrollProgress } from "@/components/Motion";
import ExtensionStudio from "@/components/Extension";
import { InquiryForm } from "@/components/Forms";
import { AboutSection, AreasSection, ContactInfo, Faq, Footer, HeroSection, OfficeMap, SectionHead, ServicesSection, Ticker } from "@/components/Sections";

async function Home() {
  await connection();
  const [site, hero, services, projects, reviews] = await Promise.all([getSite(), getHero(), getServices(), getProjects(), getReviews()]);
  return (
    <>
      <OpenAtCover />
      <ScrollProgress />
      <Header site={site} />
      <main>
        <HeroSection hero={hero} />
        <Ticker items={services.map((s) => s.title)} />
        <AboutSection />
        <ServicesSection services={services} />
        <ExtensionStudio services={services} />
        <Portfolio projects={projects} />
        <AreasSection />
        <Estimator site={site} />
        <Reviews reviews={reviews} />
        <Faq />
        <div className="relative overflow-hidden bg-bg">
          <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-[.16] grayscale" style={{ backgroundImage: "url(/photos/about.jpg)" }} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-bg via-bg/75 to-bg" />
        <section id="contact" className="container-x relative py-16 sm:py-24">
          <SectionHead n="08" en="CONTACT US" th="ติดต่อเรา" sub="พร้อมคุยรายละเอียดและประเมินราคาฟรี" desc="ติดต่อสอบถามหรือส่งแบบแปลนมาให้เราประเมินเบื้องต้นได้ฟรี วิศวกรจะตอบกลับภายใน 24 ชม." />
          <div className="grid gap-8 lg:grid-cols-5">
            <div className="lg:col-span-2"><ContactInfo site={site} /></div>
            <div className="lg:col-span-3"><InquiryForm /></div>
          </div>
          <OfficeMap site={site} />
        </section>
        </div>
      </main>
      <Footer site={site} />
    </>
  );
}

export default function Page() {
  return <Suspense><Home /></Suspense>;
}
