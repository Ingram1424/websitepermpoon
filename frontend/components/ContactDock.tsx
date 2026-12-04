"use client";
import { useEffect, useState } from "react";
import type { Site } from "@/lib/content";
import Link from "next/link";
import CallLink from "./CallLink";
import LineLink from "./LineLink";

/** Round chat button (bottom-right): tap to open the quick-contact buttons, tap again / Esc / a link to close. */
export default function ContactDock({ site }: { site: Site }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const close = () => setOpen(false);
  return (
    <>
    <div aria-label="ติดต่อด่วน" className={`fixed right-3 z-30 flex flex-col gap-2.5 transition duration-300 bottom-[calc(8rem+env(safe-area-inset-bottom))] sm:right-5 lg:bottom-[5.5rem] ${open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
      <a onClick={close} href="/contact" aria-label="นัดหมายสำรวจหน้างานฟรี" title="นัดหมายสำรวจหน้างานฟรี" className="flex h-12 w-12 items-center justify-center gap-2 rounded-full text-sm font-bold shadow-[0_10px_24px_-8px_rgba(12,60,122,.55)] transition hover:-translate-y-0.5 sm:w-auto sm:px-4 bg-white text-accent ring-1 ring-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg><span className="hidden sm:inline">นัดหมายฟรี</span></a>
      <Link onClick={close} href="/projects" aria-label="ดูผลงานจริง" title="ดูผลงานจริง" className="flex h-12 w-12 items-center justify-center gap-2 rounded-full text-sm font-bold shadow-[0_10px_24px_-8px_rgba(12,60,122,.55)] transition hover:-translate-y-0.5 sm:w-auto sm:px-4 bg-white text-accent ring-1 ring-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg><span className="hidden sm:inline">ผลงานจริง</span></Link>
      <Link onClick={close} href="/#estimator" aria-label="คำนวณราคาก่อน" title="คำนวณราคาก่อน" className="flex h-12 w-12 items-center justify-center gap-2 rounded-full text-sm font-bold shadow-[0_10px_24px_-8px_rgba(12,60,122,.55)] transition hover:-translate-y-0.5 sm:w-auto sm:px-4 bg-white text-accent ring-1 ring-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8" /></svg><span className="hidden sm:inline">คำนวณราคา</span></Link>
      <LineLink lineId={site.lineId} aria-label="ทักไลน์" className="flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-[#06C755] text-xs sm:w-auto sm:px-4 sm:text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(6,199,85,.8)] transition hover:-translate-y-0.5">
        <span className="font-black tracking-wide">LINE</span>
      </LineLink>
      <CallLink phone={site.phone} aria-label={`โทร ${site.phone}`} className="flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-accent text-sm sm:w-auto sm:px-4 font-bold text-white shadow-[0_10px_24px_-8px_rgba(12,60,122,.9)] transition hover:-translate-y-0.5">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.800 19.800 0 0 1-8.600-3.100 19.500 19.500 0 0 1-6-6A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1 1 .4 1.900.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.3 1.800.6 2.800.7a2 2 0 0 1 1.700 2z" /></svg>
        <span className="hidden sm:inline">โทรเลย</span>
      </CallLink>
    </div>
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "ปิดเมนูติดต่อ" : "เปิดเมนูติดต่อ"} title="ติดต่อเรา" className="fixed right-3 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-[0_10px_24px_-8px_rgba(12,60,122,.9)] transition hover:-translate-y-0.5 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:right-5 lg:bottom-6">
      {open ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg> : <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.6A8 8 0 1 1 21 12Z" /><path d="M8.5 11h7M8.5 14.5h4" /></svg>}
    </button>
    </>
  );
}
