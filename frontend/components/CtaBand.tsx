import type { Site } from "@/lib/content";
import { lineHref } from "@/lib/contact";
import CallLink from "./CallLink";
import { Reveal } from "./Motion";

/** Mid-page conversion band: one promise, three ways to reach us. */
export default function CtaBand({ site, title, sub }: { site: Site; title: string; sub: string }) {
  return (
    <section aria-label="ติดต่อเรา" className="bg-accent text-white">
      <Reveal className="container-x flex flex-col items-center gap-6 py-10 text-center sm:py-12 lg:flex-row lg:justify-between lg:text-left">
        <div className="max-w-2xl">
          <h2 className="font-display text-xl font-black leading-snug sm:text-2xl md:text-3xl">{title}</h2>
          <p className="mt-2 text-white/80">{sub}</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <a href="#contact" className="btn btn-arrow bg-white text-accent hover:bg-sky-100">นัดสำรวจหน้างานฟรี</a>
          <a href={lineHref(site.lineId)} target="_blank" rel="noopener noreferrer" className="btn bg-[#06C755] text-white hover:brightness-95">ทักไลน์ {site.lineId}</a>
          <CallLink phone={site.phone} className="btn border-[1.5px] border-white/80 text-white hover:bg-white hover:text-accent">โทร {site.phone}</CallLink>
        </div>
      </Reveal>
    </section>
  );
}
