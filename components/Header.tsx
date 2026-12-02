"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Site } from "@/lib/content";

const nav = [["#about", "ประวัติบริษัท"], ["#services", "บริการ"], ["#projects", "ผลงาน"], ["#areas", "พื้นที่บริการ"], ["#estimator", "ประเมินราคา"], ["#reviews", "รีวิว"], ["#faq", "FAQ"]];

export default function Header({ site }: { site: Site }) {
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const on = () => setStuck(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 bg-white transition-shadow ${stuck ? "shadow-[0_10px_30px_-18px_rgba(8,26,53,.45)]" : ""}`}>
      <div className="hidden bg-ink text-[13px] text-white/80 lg:block">
        <div className="container-x flex items-center justify-between py-2">
          <span>มีใบประกอบวิชาชีพวิศวกรรมควบคุม<span className="px-3 text-accent2">/</span>สัญญามาตรฐาน BOQ โปร่งใส</span>
          <span className="flex gap-6 font-mono text-xs tracking-wide"><a href={`tel:${site.phone.replace(/-/g, "")}`} className="transition hover:text-white">โทร {site.phone}</a><span>Line: {site.lineId}</span><span>{site.workDays}</span></span>
        </div>
      </div>
      <div className="border-b border-line">
        <div className="container-x flex items-center justify-between py-2.5">
          <a href="#top" aria-label="เพิ่มพูน คอนทรัคชั่น จำกัด"><img src="/logo.png" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" className="h-11 w-auto object-contain" /></a>
          <nav className="hidden items-center gap-6 text-sm font-semibold xl:flex 2xl:gap-8">
            {nav.map(([h, l]) => (
              <a key={h} href={h} className="group relative py-2 text-fg/80 transition hover:text-accent">
                {l}
                <span className="absolute inset-x-0 -bottom-0.5 h-[2px] origin-left scale-x-0 bg-accent transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 xl:gap-4">
            <a href="#contact" className="btn btn-accent btn-arrow hidden !py-2.5 text-sm xl:inline-flex">ปรึกษาประเมินราคา</a>
            <button aria-label="เมนู" aria-expanded={open} className="p-2 text-accent xl:hidden" onClick={() => setOpen(!open)}><span className={`burger block ${open ? "open" : ""}`}><i /><i /><i /></span></button>
            <Link href="/admin" aria-label="ตั้งค่า (ระบบหลังบ้าน)" title="ตั้งค่า" className="group p-2 text-muted transition hover:text-accent"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 group-hover:rotate-90"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0A1.7 1.7 0 0 0 20.91 10H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.56 1.03Z" /></svg></Link>
          </div>
        </div>
      </div>
      {open && (
        <nav className="max-h-[75vh] overflow-y-auto border-b border-line bg-white xl:hidden">
          <div className="container-x flex flex-col py-2">
            {[...nav, ["#contact", "ติดต่อเรา"]].map(([h, l]) => <a key={h} href={h} onClick={() => setOpen(false)} className="border-b border-line py-3.5 font-semibold last:border-0">{l}</a>)}
          </div>
        </nav>
      )}
    </header>
  );
}
