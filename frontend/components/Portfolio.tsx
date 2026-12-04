"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { categories } from "@/lib/content";
import type { ProjectDTO } from "@/lib/data";
import { Reveal } from "./Motion";
import { cardThumb, categoryImage } from "@/lib/photos";
import { prefillInquiry } from "@/lib/contact";

const CAT_SERVICE: Record<string, string> = { build: "สร้างบ้านใหม่", renovation: "รีโนเวทบ้าน/คอนโด", interior: "ตกแต่งภายใน บิวท์อิน", extension: "งานต่อเติมครัว/โรงรถ" };

const LABELS: Record<string, string> = { "ก่อนทำ": "ก่อนทำ", "สิ่งที่ดำเนินการ": "สิ่งที่ดำเนินการ", "หลังทำ": "หลังทำ" };
const ORDER = ["ก่อนทำ", "สิ่งที่ดำเนินการ", "หลังทำ"];

/** Splits "ก่อนทำ: ...\nสิ่งที่ดำเนินการ: ...\nหลังทำ: ..." into labelled blocks; anything else stays as plain text. */
function parseDesc(desc: string) {
  const blocks: { key: string; text: string }[] = [];
  const rest: string[] = [];
  for (const line of desc.split("\n")) {
    const m = line.match(/^([^:：]{2,20})[:：]\s*(.*)$/);
    if (m && LABELS[m[1].trim()]) blocks.push({ key: m[1].trim(), text: m[2] });
    else if (line.trim()) rest.push(line);
  }
  blocks.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
  return { blocks, rest: rest.join("\n") };
}

const img = (k: string) => (k.startsWith("/") ? k : `/media/${k}`);

/** true: show stand-in reference photos per category instead of the uploaded project photos (the uploaded photos stay in the data, nothing is deleted). Set to false to bring them back. */
const REFERENCE_IMAGES = true;

export default function Portfolio({ projects: all }: { projects: ProjectDTO[] }) {
  const projects = useMemo(() => (REFERENCE_IMAGES ? all.map((p) => ({ ...p, images: categoryImage(p.category) ? [categoryImage(p.category)!] : [] })) : all), [all]);
  const [cat, setCat] = useState<string>("all");
  const [sel, setSel] = useState<ProjectDTO | null>(null);
  const [idx, setIdx] = useState(0);
  const cats = categories.filter((c) => c.key === "all" || projects.some((p) => p.category === c.key));
  const list = useMemo(() => projects.filter((p) => cat === "all" || p.category === cat), [projects, cat]);
  const open = useCallback((p: ProjectDTO) => { setSel(p); setIdx(0); }, []);
  const close = useCallback(() => setSel(null), []);

  useEffect(() => {
    if (!sel) return;
    const n = sel.images.length;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight" && n > 1) setIdx((i) => (i + 1) % n);
      if (e.key === "ArrowLeft" && n > 1) setIdx((i) => (i + n - 1) % n);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [sel, close]);

  // Memoised so opening/closing the detail window does not re-render (and re-parse) every card.
  const grid = useMemo(() => (
    <div className="swipe-row sm:grid sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
      {list.map((p, i) => {
        const big = i === 0 && list.length > 2;
        return (
          <div key={p.id} className={big ? "xl:col-span-2 xl:row-span-2" : ""}>
            <button onClick={() => open(p)} className="group sheet flex h-full w-full flex-col overflow-hidden text-left transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_50px_-28px_rgba(8,26,53,.55)]">
              <div className={`relative overflow-hidden bg-panel2 ${big ? "aspect-[4/3] xl:aspect-auto xl:min-h-[420px] xl:flex-1" : "aspect-[4/3]"}`}>
                {(p.images[0] || categoryImage(p.category)) && <img src={cardThumb(p.images[0] ? img(p.images[0]) : categoryImage(p.category)!)} alt={p.title} loading={i < 3 ? "eager" : "lazy"} fetchPriority={i < 3 ? "high" : "auto"} decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-110" />}
                <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent opacity-70 transition group-hover:opacity-100" />
                <span className="tag tag-soft absolute right-3 top-3">{p.badge}</span>
                <p className="absolute inset-x-4 bottom-4 translate-y-3 text-sm text-white/90 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100"><span className="line-clamp-2">{parseDesc(p.desc).blocks.find((b) => b.key === "หลังทำ")?.text ?? p.desc}</span></p>
              </div>
              <div className="flex items-start justify-between gap-4 p-5">
                <div>
                  <h3 className={`font-display font-extrabold leading-snug ${big ? "text-xl sm:text-2xl" : "text-lg"}`}>{p.title}</h3>
                  <p className="mt-1.5 font-mono text-xs text-muted">{p.location !== "-" ? p.location : ""}{p.images.length > 1 && `${p.location !== "-" ? " / " : ""}${p.images.length} รูป`}</p>
                </div>
                <span className="mt-1 h-[2px] w-8 shrink-0 bg-accent transition-all duration-300 group-hover:w-14" />
              </div>
            </button>
          </div>
        );
      })}
    </div>
  ), [list, open]);

  const parsed = sel ? parseDesc(sel.desc) : null;
  const specs = sel ? ([["สถานที่", sel.location], ["ขนาดพื้นที่", sel.area], ["ระยะเวลา", sel.duration], ["สถานะ", sel.status ?? "-"]] as const).filter(([, v]) => v && v !== "-") : [];

  return (
    <section id="projects" className="container-x py-16 sm:py-24">
      <Reveal className="mb-10 flex flex-col items-center gap-4 text-center sm:mb-12">
        <div className="max-w-3xl">
          <p className="eyebrow">PORTFOLIO / ผลงานที่ผ่านมา</p>
          <h2 className="mt-4 font-display text-xl font-black leading-[1.4] sm:text-2xl md:text-3xl xl:text-4xl">ตัวอย่างผลงานที่ส่งมอบเรียบร้อย</h2>
          <p className="mt-5 text-base text-muted sm:text-lg">ผลงานจริงจากโครงการบ้านเดี่ยว คอนโด อาคาร และงานต่อเติม</p>
        </div>
      </Reveal>

      <div className="mb-8 flex gap-x-7 gap-y-1 overflow-x-auto border-b border-line whitespace-nowrap sm:mb-10 sm:flex-wrap" role="tablist">
        {cats.map((c) => (
          <button key={c.key} role="tab" aria-selected={cat === c.key} onClick={() => setCat(c.key)} className={`relative min-h-11 pb-3 text-sm font-bold transition ${cat === c.key ? "text-accent" : "text-muted hover:text-fg"}`}>
            {categoryImage(c.key) && <img src={cardThumb(categoryImage(c.key)!)} alt="" className="mr-2 inline-block h-7 w-7 border border-line object-cover align-middle" />}{c.label}
            <span className={`absolute inset-x-0 -bottom-px h-[3px] origin-left bg-accent transition-transform duration-300 ${cat === c.key ? "scale-x-100" : "scale-x-0"}`} />
          </button>
        ))}
      </div>

      {list.length === 0 && <p className="text-muted">ยังไม่มีผลงานในหมวดนี้</p>}
      {grid}

      {sel && parsed && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/90 p-0 sm:p-4 md:p-6" onClick={close} role="dialog" aria-modal="true" aria-label={sel.title}>
          <div className="mx-auto my-0 grid max-w-6xl bg-white sm:my-4 lg:grid-cols-5" onClick={(e) => e.stopPropagation()}>
            <div className="bg-ink lg:col-span-3">
              <div className="relative flex min-h-[220px] items-center justify-center bg-black/40 sm:min-h-[320px] lg:min-h-[480px]">
                {sel.images[idx] && <img key={sel.images[idx]} src={img(sel.images[idx])} alt={sel.title} className="max-h-[55vh] w-full object-contain lg:max-h-[70vh]" />}
                {sel.images.length > 1 && (
                  <>
                    <button aria-label="ก่อนหน้า" className="absolute left-0 top-1/2 -translate-y-1/2 bg-white/90 px-3 py-6 text-sm font-bold text-accent transition hover:bg-white" onClick={() => setIdx((idx + sel.images.length - 1) % sel.images.length)}>ก่อนหน้า</button>
                    <button aria-label="ถัดไป" className="absolute right-0 top-1/2 -translate-y-1/2 bg-white/90 px-3 py-6 text-sm font-bold text-accent transition hover:bg-white" onClick={() => setIdx((idx + 1) % sel.images.length)}>ถัดไป</button>
                  </>
                )}
              </div>
              {sel.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto p-3">
                  {sel.images.map((k, i) => (
                    <button key={k} onClick={() => setIdx(i)} aria-label={`รูปที่ ${i + 1}`} className={`h-16 w-24 shrink-0 overflow-hidden border-2 transition ${i === idx ? "border-accent2" : "border-transparent opacity-60 hover:opacity-100"}`}><img src={img(k)} alt="" className="h-full w-full object-cover" /></button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col p-5 sm:p-6 md:p-8 lg:col-span-2">
              <div className="flex items-start justify-between gap-4">
                <span className="tag">{sel.badge}</span>
                <button onClick={close} className="font-mono text-xs font-bold tracking-normal text-muted transition hover:text-accent">ปิด [ESC]</button>
              </div>
              <h3 className="mt-4 font-display text-xl font-black leading-snug sm:text-2xl md:text-3xl">{sel.title}</h3>
              {specs.length > 0 && (
                <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-line text-sm">
                  {specs.map(([k, v]) => <div key={k} className="border-b border-r border-line p-3 [&:nth-last-child(-n+2)]:border-b-0 [&:nth-child(2n)]:border-r-0"><dt className="font-mono text-xs tracking-widest text-accent2">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>)}
                </dl>
              )}
              <div className="mt-6 flex-1 space-y-5">
                {parsed.blocks.map((b, i) => (
                  <div key={b.key} className="relative border-l-[3px] border-accent pl-4">
                    <p className="font-mono text-[13px] font-bold tracking-wide text-accent2">{LABELS[b.key]}</p>
                    <p className="mt-1 leading-relaxed text-fg/85">{b.text}</p>
                  </div>
                ))}
                {parsed.rest && <p className="whitespace-pre-line leading-relaxed text-muted">{parsed.rest}</p>}
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="/contact" onClick={() => { prefillInquiry({ service: CAT_SERVICE[sel.category], details: `สนใจงานแบบ: ${sel.title}` }); close(); }} className="btn btn-accent">สนใจสร้างแบบนี้ ติดต่อเรา</a>
                <button onClick={close} className="btn btn-ghost">ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
