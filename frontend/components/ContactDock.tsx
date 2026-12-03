"use client";
import { useEffect, useState } from "react";
import type { Site } from "@/lib/content";
import { lineHref } from "@/lib/contact";
import CallLink from "./CallLink";

/** Floating call + LINE buttons: appear after the hero, hide while the contact section is on screen. */
export default function ContactDock({ site }: { site: Site }) {
  const [past, setPast] = useState(false);
  const [atContact, setAtContact] = useState(false);
  useEffect(() => {
    const on = () => setPast(window.scrollY > 500);
    on();
    window.addEventListener("scroll", on, { passive: true });
    const el = document.getElementById("contact");
    const io = el ? new IntersectionObserver(([e]) => setAtContact(e.isIntersecting)) : null;
    if (el && io) io.observe(el);
    return () => { window.removeEventListener("scroll", on); io?.disconnect(); };
  }, []);
  const show = past && !atContact;
  return (
    <div aria-label="ติดต่อด่วน" className={`fixed right-3 z-30 flex flex-col gap-2.5 transition duration-300 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:right-5 lg:bottom-6 ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
      <a href={lineHref(site.lineId)} target="_blank" rel="noopener noreferrer" aria-label="ทักไลน์" className="flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-[#06C755] text-xs sm:w-auto sm:px-4 sm:text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(6,199,85,.8)] transition hover:-translate-y-0.5">
        <span className="font-black tracking-wide">LINE</span>
      </a>
      <CallLink phone={site.phone} aria-label={`โทร ${site.phone}`} className="flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-accent text-sm sm:w-auto sm:px-4 font-bold text-white shadow-[0_10px_24px_-8px_rgba(12,60,122,.9)] transition hover:-translate-y-0.5">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.800 19.800 0 0 1-8.600-3.100 19.500 19.500 0 0 1-6-6A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1 1 .4 1.900.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.3 1.800.6 2.800.7a2 2 0 0 1 1.700 2z" /></svg>
        <span className="hidden sm:inline">โทรเลย</span>
      </CallLink>
    </div>
  );
}
