"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Site } from "@/lib/content";
import CallLink from "./CallLink";

const nav = [["#services", "บริการ"], ["#projects", "ผลงาน"], ["#trust", "ความน่าเชื่อถือ"], ["#estimator", "ประเมินราคา"], ["#reviews", "รีวิว"], ["#about", "ประวัติบริษัท"], ["#areas", "พื้นที่บริการ"], ["#faq", "FAQ"]];

export default function Header({ site }: { site: Site }) {
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [active, setActive] = useState("");
  useEffect(() => {
    const on = () => {
      setStuck(window.scrollY > 8);
      const mid = window.scrollY + window.innerHeight * 0.35;
      let cur = "";
      for (const [h] of nav) { const el = document.getElementById(h.slice(1)); if (el && el.offsetTop <= mid) cur = h; }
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
          <span>มีใบประกอบวิชาชีพวิศวกรรมควบคุม<span className="px-3 text-accent2">/</span>สัญญามาตรฐาน BOQ โปร่งใส</span>
          <span className="flex gap-6 font-mono text-xs tracking-wide"><CallLink phone={site.phone} className="transition hover:text-white">โทร {site.phone}</CallLink><span>Line: {site.lineId}</span><span>{site.workDays}</span></span>
        </div>
      </div>
      <div className="border-b border-line">
        <div className="container-x grid grid-cols-[1fr_auto_1fr] items-center py-2.5 xl:flex xl:justify-between">
          <button aria-label="เมนู" aria-expanded={open} className="-ml-3 justify-self-start p-3 text-accent xl:hidden" onClick={() => setOpen(!open)}><span className={`burger block ${open ? "open" : ""}`}><i /><i /><i /></span></button>
          <a href="#top" aria-label="เพิ่มพูน คอนทรัคชั่น จำกัด" className="justify-self-center xl:justify-self-auto"><img src="/logo.png" alt="โลโก้ เพิ่มพูน คอนทรัคชั่น จำกัด" width={640} height={159} className="h-11 w-auto object-contain" /></a>
          <nav className="hidden items-center gap-6 text-sm font-semibold xl:flex 2xl:gap-8">
            {nav.map(([h, l]) => (
              <a key={h} href={h} aria-current={active === h ? "true" : undefined} className={`group relative py-2 transition hover:text-accent ${active === h ? "text-accent" : "text-fg/80"} ${h === "#areas" || h === "#faq" ? "hidden 2xl:block" : ""}`}>
                {l}
                <span className={`absolute inset-x-0 -bottom-0.5 h-[2px] origin-left bg-accent transition-transform duration-300 group-hover:scale-x-100 ${active === h ? "scale-x-100" : "scale-x-0"}`} />
              </a>
            ))}
          </nav>
          <div className="flex items-center justify-end gap-2 xl:gap-4">
            <a href="#contact" className="btn btn-accent hidden !py-2.5 text-sm xl:inline-flex">ปรึกษาประเมินราคา</a>
            <CallLink phone={site.phone} aria-label={`โทร ${site.phone}`} className="btn btn-accent !px-3.5 !py-2 text-sm xl:hidden">โทร</CallLink>
            <Link href="/admin" aria-label="ตั้งค่า (ระบบหลังบ้าน)" title="ตั้งค่า" className="group hidden p-2 xl:block text-muted transition hover:text-accent"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 group-hover:rotate-90"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0A1.7 1.7 0 0 0 20.91 10H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.56 1.03Z" /></svg></Link>
          </div>
        </div>
      </div>
      {open && (
        <nav className="max-h-[75vh] overflow-y-auto border-b border-line bg-white xl:hidden">
          <div className="container-x flex flex-col py-2">
            {[...nav, ["#contact", "ติดต่อเรา"]].map(([h, l]) => <a key={h} href={h} onClick={() => setOpen(false)} className="border-b border-line py-3.5 font-semibold last:border-0">{l}</a>)}
            <Link href="/admin" aria-label="ตั้งค่า (ระบบหลังบ้าน)" title="ตั้งค่า" className="group inline-flex w-fit py-3.5 text-muted transition hover:text-accent"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 group-hover:rotate-90"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0A1.7 1.7 0 0 0 20.91 10H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.56 1.03Z" /></svg></Link>
          </div>
        </nav>
      )}
    </header>
  );
}
