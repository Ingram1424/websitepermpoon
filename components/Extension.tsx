"use client";
import { useState } from "react";
import type { Service } from "@/lib/content";
import { Reveal } from "./Motion";
import { serviceImage } from "@/lib/photos";

type Mode = "floor" | "rear" | "mep";

const MODE_OF: [Mode, number][] = [["floor", 0], ["rear", 3], ["mep", 4]];

/** Visual only: the drawing switches with the real service cards (titles, descriptions and points come from the services data). */
/** Elevation of a 3-storey shophouse. Overlays change with the selected extension mode. */
function Elevation({ mode }: { mode: Mode }) {
  const floorTops = [320, 240, 160];
  return (
    <svg viewBox="0 0 640 450" className="h-auto w-full" role="img" aria-label="แบบจำลองด้านหน้าอาคารพาณิชย์พร้อมงานต่อเติม">
      <defs>
        <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" stroke="#0c3c7a" strokeOpacity=".35" strokeWidth="2" /></pattern>
        <pattern id="shutter" width="8" height="8" patternUnits="userSpaceOnUse"><line x1="0" y1="4" x2="8" y2="4" stroke="#6b7280" strokeWidth="1.5" /></pattern>
      </defs>

      {/* ground + hatch */}
      <rect x="0" y="400" width="640" height="14" fill="url(#hatch)" />
      <line x1="0" y1="400" x2="640" y2="400" stroke="#0c3c7a" strokeWidth="3" />

      {/* micropiles (rear mode) */}
      <g className={`ext-fade ${mode === "rear" ? "on" : ""}`}>
        {[455, 495, 535].map((x) => <g key={x}><line x1={x} y1="400" x2={x} y2="446" stroke="#2f74c0" strokeWidth="5" /><polygon points={`${x - 6},446 ${x + 6},446 ${x},450`} fill="#2f74c0" /></g>)}
      </g>

      {/* existing shophouse (3 floors) */}
      <g>
        <rect x="150" y="160" width="280" height="240" fill="#fff" stroke="#0c3c7a" strokeWidth="3" />
        {floorTops.map((y) => <line key={y} x1="150" y1={y} x2="430" y2={y} stroke="#0c3c7a" strokeWidth="2" />)}
        {[165, 255, 345].map((x) => <rect key={x} x={x} y="335" width="70" height="65" fill="url(#shutter)" stroke="#0c3c7a" strokeWidth="2" />)}
        {[240, 160].map((y) => [0, 1, 2, 3].map((i) => <rect key={`${y}-${i}`} x={166 + i * 66} y={y + 26} width="42" height="40" fill="#e9eff7" stroke="#0c3c7a" strokeWidth="2" />))}
        <rect x="142" y="152" width="296" height="8" fill="#0c3c7a" />
      </g>

      {/* A: new floor on top */}
      <g className={`ext-fade ${mode === "floor" ? "on" : ""}`}>
        <g className="ext-grow">
          <rect x="150" y="80" width="280" height="72" fill="#fff" stroke="#2f74c0" strokeWidth="3" strokeDasharray="10 6" />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={166 + i * 66} y="100" width="42" height="40" fill="#e9eff7" stroke="#2f74c0" strokeWidth="2" />)}
          <rect x="142" y="72" width="296" height="8" fill="#2f74c0" />
        </g>
        <g className="ext-scaffold" stroke="#6b7280" strokeWidth="1.5" fill="none">
          <line x1="132" y1="72" x2="132" y2="400" /><line x1="446" y1="72" x2="446" y2="400" />
          {[400, 360, 320, 280, 240, 200, 160, 120, 72].map((y) => <line key={y} x1="132" y1={y} x2="146" y2={y} />)}
          <path d="M132 400 L146 360 M132 360 L146 320 M132 320 L146 280 M132 280 L146 240 M132 240 L146 200 M132 200 L146 160 M132 160 L146 120 M132 120 L146 72" />
        </g>
        <line x1="470" y1="152" x2="470" y2="80" stroke="#2f74c0" strokeWidth="1.5" /><line x1="462" y1="152" x2="478" y2="152" stroke="#2f74c0" strokeWidth="1.5" /><line x1="462" y1="80" x2="478" y2="80" stroke="#2f74c0" strokeWidth="1.5" />
      </g>

      {/* B: rear extension block */}
      <g className={`ext-fade ${mode === "rear" ? "on" : ""}`}>
        <g className="ext-slide">
          <rect x="440" y="240" width="140" height="160" fill="#fff" stroke="#2f74c0" strokeWidth="3" strokeDasharray="10 6" />
          <line x1="440" y1="320" x2="580" y2="320" stroke="#2f74c0" strokeWidth="2" />
          {[0, 1].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={456 + c * 60} y={256 + r * 80} width="42" height="40" fill="#e9eff7" stroke="#2f74c0" strokeWidth="2" />))}
          <rect x="434" y="232" width="152" height="8" fill="#2f74c0" />
        </g>
        <line x1="431" y1="160" x2="431" y2="400" stroke="#0c3c7a" strokeWidth="1" strokeDasharray="3 4" /><line x1="439" y1="240" x2="439" y2="400" stroke="#0c3c7a" strokeWidth="1" strokeDasharray="3 4" />
      </g>

      {/* C: riser pipes */}
      <g className={`ext-fade ${mode === "mep" ? "on" : ""}`}>
        <g fill="none" strokeLinejoin="round">
          <path d="M395 400 V170 M360 400 V250" stroke="#2f74c0" strokeOpacity=".35" strokeWidth="14" />
          <path className="pipe-flow" d="M395 400 V170 M360 400 V250" stroke="#2f74c0" strokeWidth="4" strokeLinecap="round" />
          {[320, 240, 160].map((y) => <path key={y} d={`M395 ${y + 20} H300`} stroke="#0c3c7a" strokeWidth="5" />)}
          <path d="M360 340 H300" stroke="#0c3c7a" strokeWidth="5" />
        </g>
        {[320, 240, 160].map((y) => <rect key={y} x="388" y={y + 14} width="14" height="12" fill="#fff" stroke="#0c3c7a" strokeWidth="2" />)}
        <rect x="190" y="345" width="46" height="46" fill="#fff" stroke="#0c3c7a" strokeWidth="2.5" />
      </g>

      {/* tower crane */}
      <g className={`ext-fade ${mode === "mep" ? "" : "on"}`} style={{ opacity: mode === "mep" ? 0.15 : 1 }}>
        <rect x="60" y="40" width="14" height="360" fill="none" stroke="#0c3c7a" strokeWidth="2.5" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M60 ${40 + i * 30} L74 ${70 + i * 30} M74 ${40 + i * 30} L60 ${70 + i * 30}`} stroke="#0c3c7a" strokeWidth="1.2" />)}
        <rect x="20" y="30" width="330" height="10" fill="#0c3c7a" />
        <rect x="14" y="40" width="30" height="22" fill="#6b7280" />
        <path d="M67 30 L67 8 L240 30 M67 8 L20 30" stroke="#0c3c7a" strokeWidth="1.5" fill="none" />
        <g className="crane-trolley">
          <rect x="228" y="40" width="22" height="8" fill="#2f74c0" />
          <line className="crane-cable" x1="239" y1="48" x2="239" y2="120" stroke="#0c3c7a" strokeWidth="1.5" />
          <g className="crane-load"><path d="M233 120 H245 L242 130 H236 Z" fill="#0c3c7a" /><rect x="222" y="130" width="34" height="9" fill="#2f74c0" /></g>
        </g>
        <rect x="46" y="394" width="42" height="8" fill="#0c3c7a" />
      </g>
    </svg>
  );
}

export default function ExtensionStudio({ services = [] }: { services?: Service[] }) {
  const tabs = MODE_OF.map(([id, i]) => ({ id, s: services[i] })).filter((t): t is { id: Mode; s: Service } => !!t.s);
  const [mode, setMode] = useState<Mode>("floor");
  if (!tabs.length) return null;
  const cur = tabs.find((t) => t.id === mode) ?? tabs[0];
  return (
    <section id="extension" className="relative overflow-hidden border-b border-line bg-white py-14 sm:py-20">
      <div className="blueprint-fine absolute inset-0 opacity-60" />
      <div className="container-x relative grid items-center gap-8 lg:grid-cols-5 lg:gap-12">
        <Reveal className="sheet bg-white p-3 sm:p-5 lg:col-span-3"><Elevation mode={cur.id} /></Reveal>
        <div className="lg:col-span-2">
          <div role="tablist" className="flex flex-wrap gap-2">
            {tabs.map((t, i) => (
              <button key={t.id} role="tab" aria-selected={cur.id === t.id} onClick={() => setMode(t.id)} className={`px-4 py-2.5 text-left text-sm font-bold transition ${cur.id === t.id ? "bg-accent text-white shadow-[0_8px_20px_-10px_rgba(12,60,122,.8)]" : "border border-line bg-white hover:border-accent hover:text-accent"}`}><span className="mr-2 font-mono text-xs opacity-70">0{i + 1}</span>{t.s.title}</button>
            ))}
          </div>
          <div key={cur.id} className="ext-panel mt-6">
            <div className="sheet mb-5 overflow-hidden"><img src={serviceImage(cur.s.title, 0)} alt="" className="aspect-[16/9] w-full object-cover" /></div>
            <h3 className="font-display text-xl font-black leading-snug sm:text-2xl">{cur.s.title}</h3>
            <p className="mt-3 text-muted">{cur.s.desc}</p>
            <ul className="mt-5 space-y-3">{cur.s.points.map((p) => <li key={p} className="border-l-[3px] border-accent bg-bg py-2.5 pl-4 pr-3 text-sm font-semibold">{p}</li>)}</ul>
            <div className="mt-7 flex flex-wrap gap-3"><a href="#contact" className="btn btn-accent btn-arrow">นัดหมายสำรวจหน้างานฟรี</a><a href="#projects" className="btn btn-ghost">ดูผลงานจริงที่ผ่านมา</a></div>
          </div>
        </div>
      </div>
    </section>
  );
}
