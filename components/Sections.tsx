import type { ReactNode } from "react";
import { about, areas, faqs, officeMap, steps, type Hero, type Service, type Site } from "@/lib/content";
import { CountUp, HeroDepth, Reveal } from "./Motion";
import { serviceImage, stepImage } from "@/lib/photos";

export function SectionHead({ n, en, th, sub, desc, dark = false }: { n: string; en: string; th: string; sub?: string; desc?: string; dark?: boolean }) {
  return (
    <Reveal className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
      <p className={`eyebrow ${dark ? "!text-sky-300" : ""}`}>{n} / {en} / {th}</p>
      <h2 className={`title-bar mt-4 font-display text-2xl font-black leading-tight sm:text-3xl md:text-4xl xl:text-5xl ${dark ? "text-white" : ""}`}>{sub ?? th}</h2>
      {desc && <p className={`mt-5 text-base sm:text-lg ${dark ? "text-white/70" : "text-muted"}`}>{desc}</p>}
    </Reveal>
  );
}

export function HeroSection({ hero }: { hero: Hero }) {
  return (
    <section id="top" className="relative bg-ink text-white">
      <div className="relative">
        <HeroDepth>
          <img src="/photos/hero.jpg" alt="" className="block h-auto opacity-[.38] w-full lg:h-[min(82vh,56.25vw)] lg:object-cover lg:object-center" />
        </HeroDepth>
        <div aria-hidden className="absolute inset-0 hidden lg:block" style={{ backgroundImage: "linear-gradient(to top, #081a35 0%, rgba(8,26,53,.88) 30%, rgba(8,26,53,.35) 62%, rgba(8,26,53,0) 100%)" }} />
        <div className="container-x relative py-10 lg:absolute lg:inset-x-0 lg:bottom-0 lg:py-10">
          <p className="eyebrow !text-sky-300">{hero.eyebrow}</p>
          <h1 className="mt-4 max-w-4xl font-display text-[2rem] font-black leading-[1.2] sm:text-5xl lg:text-[clamp(1.75rem,min(3vw,5vh),3.25rem)]">
            {hero.lines[0]}<br />{hero.lines[1]}<br /><span className="text-sky-300">{hero.lines[2]}</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base text-white/80 sm:text-lg lg:mt-4 lg:text-[clamp(.95rem,1.9vh,1.15rem)]">{hero.subtitle}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:mt-5">
            <a href="#contact" className="btn btn-arrow bg-white text-accent hover:bg-sky-100">นัดหมายสำรวจหน้างานฟรี</a>
            <a href="#projects" className="btn border-[1.5px] border-white/80 text-white hover:bg-white hover:text-accent">ดูผลงานจริงที่ผ่านมา</a>
            <a href="#estimator" className="btn border-[1.5px] border-white/80 text-white hover:bg-white hover:text-accent">คำนวณราคาก่อน</a>
          </div>
          <ul className="hero-bullets mt-7 grid max-w-xl gap-x-8 gap-y-2.5 text-sm font-semibold sm:grid-cols-2 lg:mt-5">
            {["สัญญามาตรฐาน BOQ ชัดเจน", "วิศวกรคุมงานทุกสัปดาห์", "รับประกันโครงสร้าง 1-5 ปี", "นัดหมายสำรวจหน้างานฟรี"].map((t) => <li key={t} className="flex items-center gap-3"><span className="h-2.5 w-2.5 shrink-0 bg-sky-300" />{t}</li>)}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10 bg-ink">
        <div className="container-x grid grid-cols-2 lg:grid-cols-4">
          {hero.stats.map((s) => (
            <div key={s.label} className="border-white/10 px-4 py-6 sm:px-5 sm:py-8 max-lg:odd:border-r max-lg:[&:nth-child(-n+2)]:border-b lg:[&:not(:last-child)]:border-r">
              <p className="font-mono text-[11px] font-bold tracking-[.25em] text-sky-300">{s.label}</p>
              <p className="mt-2 font-display text-3xl font-black text-white sm:text-4xl xl:text-5xl"><CountUp value={s.value} /></p>
              <p className="mt-2 text-sm text-white/65">{s.caption}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Ticker({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-y border-line bg-white py-4" aria-hidden>
      <div className="marquee">
        {row.concat(row).map((t, i) => <span key={i} className="mx-8 flex items-center gap-8 whitespace-nowrap font-display text-lg font-extrabold text-accent/80">{t}<span className="h-2 w-2 rotate-45 bg-accent2" /></span>)}
      </div>
    </div>
  );
}

export function AboutSection() {
  return (
    <section id="about" className="container-x relative py-16 sm:py-24">
      <SectionHead n="01" en="ABOUT US" th="เกี่ยวกับเรา" sub={about.title} />
      <div className="grid gap-12 lg:grid-cols-5">
        <Reveal className="space-y-5 text-muted lg:col-span-3">
          <p className="eyebrow">COMPANY PROFILE & VALUES</p>
          <h3 className="font-display text-2xl font-extrabold text-fg">ประวัติและความเป็นมา บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด</h3>
          {about.body.map((t) => <p key={t} className="text-base leading-relaxed sm:text-lg">{t}</p>)}
        </Reveal>
        <div className="grid gap-5 lg:col-span-2">
          <Reveal delay={200} className="sheet p-7"><p className="eyebrow">ACTION</p><h4 className="mt-2 text-lg font-bold">พันธกิจ (Mission)</h4><p className="mt-2 text-muted">{about.mission}</p></Reveal>
        </div>
      </div>
    </section>
  );
}

export function ServicesSection({ services }: { services: Service[] }) {
  return (
    <section id="services" className="relative border-y border-line bg-white py-16 sm:py-24">
      <div className="container-x">
        <SectionHead n="02" en="OUR SERVICES" th="บริการของเรา" sub="บริการครบวงจร เรื่องบ้านและอาคาร" desc="ดูแลตั้งแต่การออกแบบ สถาปัตย์ วิศวกรรม ก่อสร้าง จนถึงส่งมอบงานเสร็จสมบูรณ์" />
        <div className="border-t-2 border-accent">
          {services.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 60}>
              <article className="group relative grid gap-4 border-b border-line px-3 py-7 transition-colors duration-300 hover:bg-panel2/70 lg:grid-cols-12 lg:items-center lg:gap-6 lg:px-6 lg:py-8">
                <span className="absolute inset-y-0 left-0 w-1 origin-top scale-y-0 bg-accent transition-transform duration-300 group-hover:scale-y-100" />
                <div className="sheet relative overflow-hidden lg:col-span-3"><img src={serviceImage(s.title, i)} alt="" loading="lazy" className="aspect-[16/11] w-full object-cover transition duration-500 group-hover:scale-105 sm:aspect-[4/3] lg:aspect-[4/5]" /><span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/40 via-accent/10 to-transparent transition-opacity duration-500 group-hover:opacity-30" /><span className="absolute left-0 top-0 bg-accent px-2.5 py-1 font-display text-sm font-black text-white">{String(i + 1).padStart(2, "0")}</span></div>
                <div className="lg:col-span-4">
                  <h3 className="font-display text-lg font-extrabold sm:text-xl lg:text-2xl">{s.title}</h3>
                  <p className="mt-3 text-muted">{s.desc}</p>
                </div>
                <ul className="flex flex-wrap content-start gap-2 lg:col-span-3">{s.points.map((p) => <li key={p} className="border border-line bg-white px-3 py-1.5 text-sm font-semibold text-accent">{p}</li>)}</ul>
                <a href="#contact" className="btn-arrow inline-flex items-center gap-2 self-start text-sm font-bold text-accent after:h-[2px] after:w-5 after:bg-current after:transition-all hover:after:w-8 lg:col-span-2 lg:justify-end"><span>{i === services.length - 1 ? "นัดหมายสำรวจหน้างานฟรี" : "ดูขอบเขตงานและมาตรฐาน"}</span></a>
              </article>
            </Reveal>
          ))}
        </div>

        <div className="mt-16 sm:mt-24">
          <Reveal>
            <p className="eyebrow">ENGINEERING WORKFLOW</p>
            <h3 className="mt-3 font-display text-2xl font-black md:text-3xl">ขั้นตอนการดำเนินงานมาตรฐาน 5 สเต็ป</h3>
            <p className="mt-2 text-muted">ตรวจสอบ BOQ & งวดงานได้ทุกขั้นตอน</p>
          </Reveal>
          <ol className="relative mt-10 grid gap-9 lg:mt-12 lg:grid-cols-5 lg:gap-4">
            <span aria-hidden className="absolute left-[19px] top-2 h-[calc(100%-1rem)] w-[3px] bg-gradient-to-b from-accent to-accent2 lg:left-0 lg:right-0 lg:top-[19px] lg:h-[3px] lg:w-full lg:bg-gradient-to-r" />
            {steps.map((s, i) => (
              <Reveal as="li" key={s.t} delay={i * 110} className="relative pl-14 lg:pl-0 lg:pt-14">
                <span className="absolute left-0 top-0 grid h-10 w-10 place-items-center border-[3px] border-accent bg-white font-display text-lg font-black text-accent">{i + 1}</span>
                <p className="font-mono text-[11px] font-bold tracking-[.25em] text-accent2">STEP 0{i + 1}</p>
                <h4 className="mt-1 text-lg font-bold">{s.t}</h4>
                <p className="mt-1 text-sm text-muted">{s.d}</p>
                <div className="sheet group/step relative mt-4 overflow-hidden"><img src={stepImage(s.t, i)} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover transition duration-500 group-hover/step:scale-105 lg:aspect-[4/5]" /><span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/35 to-transparent" /></div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function AreasSection() {
  return (
    <section id="areas" className="container-x py-16 sm:py-24">
      <SectionHead n="04" en="SERVICE AREAS" th="พื้นที่ให้บริการ" sub="พร้อมเข้าสำรวจหน้างานทั่วปริมณฑล" desc="ทีมงานพร้อมเข้าวัดพื้นที่จริงและประเมินราคาภายใน 24-48 ชั่วโมง" />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Reveal className="sheet overflow-hidden lg:col-span-2"><img src="/illustrations/areas.svg" alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" /></Reveal>
        <div className="grid gap-6 lg:col-span-3">
        {areas.map((a, i) => (
          <Reveal key={a.title} delay={i * 120} className="sheet p-5 sm:p-8">
            <div className="flex items-start justify-between gap-3"><h3 className="text-lg font-bold">{a.title}</h3><span className="tag shrink-0">{a.tag}</span></div>
            <ul className="mt-6 flex flex-wrap gap-2">{a.places.map((p) => <li key={p} className="border border-line bg-bg px-3.5 py-2 text-sm font-semibold text-fg/80 transition hover:border-accent hover:text-accent">{p}</li>)}</ul>
          </Reveal>
        ))}
        </div>
      </div>
    </section>
  );
}

export function ContactInfo({ site }: { site: Site }) {
  const items: [string, ReactNode][] = [
    ["สำนักงานใหญ่", site.address],
    ["โทรศัพท์ติดต่อ", <span key="tel"><a className="transition hover:text-accent" href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}>{site.phone}</a>{site.phone2 && <>, <a className="transition hover:text-accent" href={`tel:${site.phone2.replace(/[^\d+]/g, "")}`}>{site.phone2}</a></>}</span>],
    ["LINE Official", `${site.lineId} (มี @ ข้างหน้า)`],
    ["อีเมล", <a key="mail" className="break-all transition hover:text-accent" href={`mailto:${site.email}`}>{site.email}</a>],
    ["เวลาทำการ", site.workDays],
  ];
  return (
    <ul className="space-y-4">
      {items.map(([k, v], i) => k === "LINE Official" ? (
        <Reveal as="li" key={k} delay={i * 70} className="sheet relative overflow-hidden border-l-4 !border-l-[#06C755] p-5">
          <div className="flex items-center gap-4">
            <img src="/illustrations/line.svg" alt="LINE" width={56} height={56} className="h-14 w-14 shrink-0 shadow-[0_10px_22px_-10px_rgba(6,199,85,.8)]" />
            <div className="min-w-0 flex-1"><p className="eyebrow">{k}</p><p className="mt-1.5 break-words font-semibold">{v}</p></div>
            <a href={`https://line.me/R/ti/p/${encodeURIComponent(site.lineId)}`} target="_blank" rel="noopener noreferrer" className="hidden shrink-0 bg-[#06C755] px-4 py-2 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:brightness-95 sm:inline-block">เพิ่มเพื่อน</a>
          </div>
          <a href={`https://line.me/R/ti/p/${encodeURIComponent(site.lineId)}`} target="_blank" rel="noopener noreferrer" className="mt-4 block bg-[#06C755] px-4 py-2.5 text-center text-sm font-bold text-white sm:hidden">เพิ่มเพื่อน</a>
        </Reveal>
      ) : <Reveal as="li" key={k} delay={i * 70} className="sheet p-5"><p className="eyebrow">{k}</p><p className="mt-1.5 font-semibold">{v}</p></Reveal>)}
    </ul>
  );
}

/** Office photo + live map with the pin on the real location. */
export function OfficeMap({ site }: { site: Site }) {
  const { lat, lng } = officeMap;
  const embed = `https://maps.google.com/maps?q=${lat},${lng}&z=17&hl=th&output=embed`;
  const gmaps = `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`;
  return (
    <Reveal className="mt-14">
      <div className="sheet overflow-hidden bg-white p-2">
        <iframe title="แผนที่สำนักงานใหญ่ บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด" src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className="h-[340px] w-full border-0 sm:h-[420px] lg:h-[520px]" />
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-1 pt-3">
          <p className="text-sm text-muted">{site.address}</p>
          <a href={gmaps} target="_blank" rel="noopener noreferrer" className="btn btn-accent btn-arrow !px-5 !py-2 text-sm">เปิดใน Google Maps</a>
        </div>
      </div>
    </Reveal>
  );
}

export function Faq() {
  return (
    <section id="faq" className="border-y border-line bg-white py-16 sm:py-24">
      <div className="container-x max-w-4xl">
        <SectionHead n="07" en="FAQ" th="คำถามที่พบบ่อย" sub="ข้อสงสัยก่อนเริ่มงานกับเพิ่มพูน" />
        <div className="border-t-2 border-accent">
          {faqs.map((f, i) => (
            <details key={f.q} className="group border-b border-line" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-bold transition hover:text-accent sm:py-6 sm:text-lg"><span><span className="mr-3 font-mono text-sm text-accent2">0{i + 1}</span>{f.q}</span><span className="plus" /></summary>
              <p className="pb-6 pr-2 text-muted sm:pl-9 sm:pr-8">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Footer({ site }: { site: Site }) {
  return (
    <footer className="relative overflow-hidden bg-ink py-14 text-sm text-white/70">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-[.18] mix-blend-luminosity" style={{ backgroundImage: "url(/photos/about.jpg)" }} />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/85 to-ink/70" />
      <div className="container-x relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4"><img src="/logo.png" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" className="h-12 w-auto object-contain" /><p className="max-w-xs text-white/60">{site.tagline}</p></div>
        <nav className="flex flex-wrap gap-x-7 gap-y-2 font-semibold"><a className="transition hover:text-white" href="#about">ประวัติบริษัท</a><a className="transition hover:text-white" href="#services">บริการ</a><a className="transition hover:text-white" href="#projects">ผลงาน</a><a className="transition hover:text-white" href="#contact">ติดต่อเรา</a></nav>
      </div>
      <p className="container-x relative mt-10 border-t border-white/10 pt-6 font-mono text-xs">© 2026 Poemphoon Construction Co., Ltd. All rights reserved.</p>
    </footer>
  );
}
