"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS: [string, string][] = [["top", "หน้าแรก"], ["services", "บริการ"], ["projects", "ผลงาน"], ["estimator", "ประเมินราคา"], ["contact", "ติดต่อ"]];

/** App-style bottom navigation for phones/tablets (hidden from 1024px up). */
export default function MobileTabBar() {
  const path = usePathname();
  const pageId = path === "/contact" ? "contact" : path === "/projects" ? "projects" : null;
  const [active, setActive] = useState("top");
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mid = window.scrollY + window.innerHeight * 0.4;
        let cur = "top";
        for (const [id] of TABS) { const el = document.getElementById(id); if (el && el.offsetTop <= mid) cur = id; }
        setActive(cur);
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-line bg-white/90 shadow-[0_-10px_30px_-14px_rgba(8,26,53,.3)] backdrop-blur-md lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="grid grid-cols-5">
        {TABS.map(([id, label]) => {
          const on = (pageId ?? active) === id;
          return (
            <li key={id}>
              <Link href={id === "contact" || id === "projects" ? `/${id}` : `/#${id}`} aria-current={on ? "true" : undefined} className={`relative flex h-14 items-center justify-center px-1 text-center text-[13px] font-bold leading-[1.4] transition-colors active:bg-bg ${on ? "text-accent" : "text-muted"}`}>
                <span aria-hidden className={`absolute inset-x-3 top-0 h-[3px] rounded-b bg-accent transition-transform duration-300 ${on ? "scale-x-100" : "scale-x-0"}`} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
