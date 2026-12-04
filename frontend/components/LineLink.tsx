"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { lineHref } from "@/lib/contact";

/** A LINE link that asks first (same dialog as CallLink): shows the LINE ID and only opens LINE after the visitor confirms. Without JS it is a plain link. */
export default function LineLink({ lineId, className, children, "aria-label": label }: { lineId: string; className?: string; children: ReactNode; "aria-label"?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const yes = useRef<HTMLAnchorElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page must not scroll under the dialog
    yes.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.key !== "Tab") return;
      // keep Tab inside the dialog
      const f = box.current?.querySelectorAll<HTMLElement>("a[href],button");
      if (!f?.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = prevOverflow;
      opener?.focus(); // give focus back to the link that opened the dialog
    };
  }, [open]);
  const copy = async () => { try { await navigator.clipboard.writeText(lineId); setCopied(true); } catch { /* clipboard unavailable */ } };
  return (
    <>
      <a href={lineHref(lineId)} target="_blank" rel="noopener noreferrer" aria-label={label} className={className} onClick={(e) => { e.preventDefault(); setCopied(false); setOpen(true); }}>{children}</a>
      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/70 p-4 backdrop-blur-sm sm:items-center" onClick={() => setOpen(false)}>
          <div ref={box} role="dialog" aria-modal="true" aria-label="ยืนยันการเปิดไลน์" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white p-6 text-center shadow-2xl sm:p-8" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}>
            <p className="eyebrow">LINE / ทักไลน์หาเรา</p>
            <p className="mt-3 text-sm text-muted">ต้องการเพิ่มเพื่อนหรือทักไลน์นี้ใช่หรือไม่</p>
            <p className="mt-2 font-mono text-3xl font-black tracking-normal text-accent" data-testid="line-id">{lineId}</p>
            <div className="mt-6 grid gap-3">
              <a ref={yes} href={lineHref(lineId)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className="btn bg-[#06C755] text-white hover:brightness-95">ยืนยัน เปิดไลน์</a>
              <button type="button" onClick={copy} className="btn btn-ghost !py-2.5 text-sm">{copied ? "คัดลอกแล้ว ✓" : "คัดลอกไอดีไลน์"}</button>
              <button type="button" onClick={() => setOpen(false)} className="py-2 text-sm font-bold text-muted transition hover:text-fg">ยกเลิก</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
