"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Fades/slides content in when it scrolls into view. Content stays visible if JS is off. */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "li" | "article" | "section" }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    el.classList.add("rv-hide");
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.remove("rv-hide"); el.classList.add("rv-in"); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const T = Tag as "div";
  return <T ref={ref as React.RefObject<HTMLDivElement>} className={className} style={{ ["--d" as string]: `${delay}ms` }}>{children}</T>;
}

/** "1,200+" -> counts up to 1200 and keeps the suffix. Falls back to plain text if no number. */
export function CountUp({ value }: { value: string }) {
  const m = value.match(/^([\d,]+(?:\.\d+)?)(.*)$/);
  const ref = useRef<HTMLSpanElement | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (!m || !ref.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const target = parseFloat(m[1].replace(/,/g, ""));
    const dec = m[1].includes(".") ? m[1].split(".")[1].length : 0;
    const comma = m[1].includes(",");
    const fmt = (n: number) => (comma ? n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : n.toFixed(dec));
    requestAnimationFrame(() => setShown(fmt(0)));
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now(), dur = 1600;
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / dur);
        setShown(fmt(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  if (!m) return <span>{value}</span>;
  return <span ref={ref}>{shown ?? m[1]}{m[2]}</span>;
}

/** Thin navy "pipe" at the top that fills as you scroll. */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement;
        const p = h.scrollHeight - h.clientHeight > 0 ? h.scrollTop / (h.scrollHeight - h.clientHeight) : 0;
        if (ref.current) ref.current.style.transform = `scaleX(${p})`;
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);
  return <div className="fixed inset-x-0 top-0 z-[60] h-[3px] bg-transparent"><div ref={ref} className="h-full origin-left bg-gradient-to-r from-accent to-accent2" style={{ transform: "scaleX(0)" }} /></div>;
}

/** Subtle 3D tilt that follows the pointer. Disabled for touch / reduced motion. */
export function Tilt({ children, className = "", max = 5 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1100px) rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };
  return <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={className} style={{ transition: "transform .25s ease-out", willChange: "transform" }}>{children}</div>;
}

/** Depth for the cover photo: it sits in a perspective stage, shifts and turns with the pointer, drifts slower than the page on scroll, and a soft light follows the cursor. Off for touch / reduced motion. */
export function HeroDepth({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement | null>(null);
  const layer = useRef<HTMLDivElement | null>(null);
  const light = useRef<HTMLDivElement | null>(null);
  const state = useRef({ x: 0, y: 0, s: 0 });
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const { x, y, s } = state.current;
      if (layer.current) layer.current.style.transform = `translate3d(${-x * 22}px, ${-y * 14 + s}px, 0) rotateY(${x * 3.5}deg) rotateX(${-y * 2.5}deg) scale(1.1)`;
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const scroll = () => { state.current.s = Math.min(window.scrollY, 900) * 0.18; queue(); };
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => { window.removeEventListener("scroll", scroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    state.current.x = px - 0.5; state.current.y = py - 0.5;
    if (layer.current) layer.current.style.transform = `translate3d(${-state.current.x * 22}px, ${-state.current.y * 14 + state.current.s}px, 0) rotateY(${state.current.x * 3.5}deg) rotateX(${-state.current.y * 2.5}deg) scale(1.1)`;
    if (light.current) light.current.style.background = `radial-gradient(520px circle at ${px * 100}% ${py * 100}%, rgba(255,255,255,.28), transparent 60%)`;
  };
  const leave = () => {
    state.current.x = 0; state.current.y = 0;
    if (layer.current) layer.current.style.transform = `translate3d(0, ${state.current.s}px, 0) scale(1.1)`;
    if (light.current) light.current.style.background = "";
  };
  return (
    <div ref={stage} onPointerMove={move} onPointerLeave={leave} className="relative overflow-hidden" style={{ perspective: "1200px" }}>
      <div ref={layer} style={{ transform: "scale(1.1)", transition: "transform .35s ease-out", willChange: "transform", transformStyle: "preserve-3d" }}>{children}</div>
      <div ref={light} aria-hidden className="pointer-events-none absolute inset-0 mix-blend-soft-light" />
    </div>
  );
}

/** Every time the page is opened or reloaded it starts at the cover (no restored scroll position, no leftover #section in the link). */
export function OpenAtCover() {
  useEffect(() => {
    const top = () => {
      if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
      window.scrollTo(0, 0);
    };
    const prev = history.scrollRestoration;
    history.scrollRestoration = "manual";
    top();
    const show = (e: PageTransitionEvent) => { if (e.persisted) top(); };
    window.addEventListener("pageshow", show);
    return () => { window.removeEventListener("pageshow", show); history.scrollRestoration = prev; };
  }, []);
  return null;
}
