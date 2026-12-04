import { Suspense } from "react";
import { connection } from "next/server";
import { getContent } from "@/lib/data";
import Header from "@/components/Header";
import Estimator from "@/components/Estimator";
import Reviews from "@/components/Reviews";
import ContactDock from "@/components/ContactDock";
import CtaBand from "@/components/CtaBand";
import MobileTabBar from "@/components/MobileTabBar";
import { jsonLd } from "@/lib/seo";
import { OpenAtCover } from "@/components/Motion";
import ExtensionStudio from "@/components/Extension";
import { AboutSection, AreasSection, Faq, Footer, OfficeMap, HeroSection, ServicesSection, Ticker, TrustSection } from "@/components/Sections";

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
        <AboutSection />
        <ServicesSection services={services} />
        <ExtensionStudio services={services} />
        <TrustSection site={site} />
        <Estimator site={site} />
        <Reviews reviews={reviews} />
        <CtaBand site={site} title="พร้อมเริ่มโครงการแล้วหรือยัง?" sub="บอกเราสั้นๆ ว่าอยากทำอะไร เดี๋ยวทีมงานโทรกลับพร้อมแนวทางและงบประมาณเบื้องต้น" />
        <AreasSection />
        <Faq />
        <section id="map" className="container-x relative pb-16 sm:pb-24"><OfficeMap site={site} /></section>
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
