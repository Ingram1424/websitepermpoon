"use client";
import { useEffect, useState } from "react";
import type { Site } from "@/lib/content";
import Link from "next/link";
import CallLink from "./CallLink";

const nav = [["#about", "ประวัติบริษัท"], ["#services", "บริการ"], ["/projects", "ผลงาน"], ["#trust", "ความน่าเชื่อถือ"], ["#estimator", "ประเมินราคา"], ["#reviews", "รีวิว"], ["#areas", "พื้นที่บริการ"], ["#faq", "FAQ"]];

export default function Header({ site, topBar }: { site: Site; topBar: string[] }) {
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [active, setActive] = useState("");
  useEffect(() => {
    const on = () => {
      setStuck(window.scrollY > 8);
      const mid = window.scrollY + window.innerHeight * 0.35;
      let cur = "";
      for (const [h] of nav) { const el = document.getElementById(h.replace(/^[#/]/, "")); if (el && el.offsetTop <= mid) cur = h; }
      setActive(cur);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <header className={`sticky top-0 z-40 bg-white/85 backdrop-blur-md transition-shadow ${stuck ? "shadow-[0_10px_30px_-18px_rgba(8,26,53,.45)]" : ""}`}>
      <div className="hidden bg-ink text-[13px] text-white/80 lg:block">
        <div className="container-x flex items-center justify-between py-2">
          <span>{topBar.map((t, i) => <span key={i}>{i > 0 && <span className="px-3 text-accent2">/</span>}{t}</span>)}</span>
          <span className="flex gap-6 font-mono text-xs tracking-normal"><CallLink phone={site.phone} className="transition hover:text-white">โทร {site.phone}</CallLink><span>Line: {site.lineId}</span><span>{site.workDays}</span></span>
        </div>
      </div>
      <div className="border-b border-line">
        <div className="container-x grid grid-cols-[1fr_auto_1fr] items-center py-2.5 xl:flex xl:justify-between">
          <button aria-label="เมนู" aria-expanded={open} className="-ml-3 justify-self-start p-3 text-accent xl:hidden" onClick={() => setOpen(!open)}><span className={`burger block ${open ? "open" : ""}`}><i /><i /><i /></span></button>
          <Link href="/#top" aria-label="เพิ่มพูน คอนทรัคชั่น จำกัด" className="justify-self-center xl:justify-self-auto"><img src="/logo.png?v=2" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" width={1141} height={501} className="h-14 w-auto object-contain" /></Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold xl:flex 2xl:gap-8">
            {nav.map(([h, l]) => (
              <Link key={h} href={h.startsWith("#") ? `/${h}` : h} aria-current={active === h ? "true" : undefined} className={`group relative py-2 transition hover:text-accent ${active === h ? "text-accent" : "text-fg/80"} ${h === "#areas" || h === "#faq" ? "hidden 2xl:block" : ""}`}>
                {l}
                <span className={`absolute inset-x-0 -bottom-0.5 h-[2px] origin-left bg-accent transition-transform duration-300 group-hover:scale-x-100 ${active === h ? "scale-x-100" : "scale-x-0"}`} />
              </Link>
            ))}
          </nav>
          <div className="flex items-center justify-end gap-2 xl:gap-4">
            <a href="/contact" className="btn btn-accent hidden !py-2.5 text-sm xl:inline-flex">ปรึกษาประเมินราคา</a>
            <CallLink phone={site.phone} aria-label={`โทร ${site.phone}`} className="btn btn-accent !px-3.5 !py-2 text-sm xl:hidden">โทร</CallLink>
          </div>
        </div>
      </div>
      {open && (
        <nav className="max-h-[75vh] overflow-y-auto border-b border-line bg-white xl:hidden">
          <div className="container-x flex flex-col py-2">
            {[...nav.map(([h, l]) => [h.startsWith("#") ? `/${h}` : h, l]), ["/contact", "ติดต่อเรา"]].map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="border-b border-line py-3.5 font-semibold last:border-0">{l}</Link>)}
          </div>
        </nav>
      )}
    </header>
  );
}
