"use client";
import { useState } from "react";
import { estimator, type Site } from "@/lib/content";
import { Reveal } from "./Motion";
import { prefillInquiry } from "@/lib/contact";

/** Live elevation: more area = wider and taller. "Extension" shows the newest floor as a dashed add-on. */
function BuildDiagram({ area, extension }: { area: number; extension: boolean }) {
  const floors = area <= 50 ? 1 : area <= 150 ? 2 : area <= 300 ? 3 : area <= 450 ? 4 : 5;
  const w = 90 + ((Math.min(area, 600) - 20) / 580) * 130;
  const x = 150 - w / 2;
  const fh = 26;
  const nWin = Math.max(2, Math.round(w / 38));
  return (
    <svg viewBox="0 0 300 170" className="mb-5 h-auto w-full rounded-xl border border-line bg-bg" aria-hidden>
      <rect x="0" y="146" width="300" height="24" fill="url(#est-hatch)" />
      <defs><pattern id="est-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#0c3c7a" strokeOpacity=".3" strokeWidth="1.5" /></pattern></defs>
      <line x1="0" y1="146" x2="300" y2="146" stroke="#0c3c7a" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => {
        const on = i < floors;
        const isNew = extension && i === floors - 1 && floors > 1;
        return (
          <g key={i} style={{ transition: "opacity .45s, transform .45s", opacity: on ? 1 : 0, transform: `translateY(${on ? 0 : -14}px)` }}>
            <rect x={x} y={146 - (i + 1) * fh} width={w} height={fh} fill={isNew ? "#e9eff7" : "#fff"} stroke={isNew ? "#2f74c0" : "#0c3c7a"} strokeWidth="2" strokeDasharray={isNew ? "6 4" : undefined} style={{ transition: "x .45s, width .45s" }} />
            {Array.from({ length: nWin }, (_, k) => <rect key={k} x={x + 10 + k * ((w - 20) / nWin)} y={146 - (i + 1) * fh + 7} width={Math.max(8, (w - 20) / nWin - 8)} height="12" fill="#e9eff7" stroke={isNew ? "#2f74c0" : "#0c3c7a"} strokeWidth="1" style={{ transition: "x .45s, width .45s" }} />)}
          </g>
        );
      })}
    </svg>
  );
}

export default function Estimator({ site }: { site: Site }) {
  const [type, setType] = useState<(typeof estimator.types)[number]>(estimator.types[0]);
  const [tier, setTier] = useState(0);
  const [area, setArea] = useState(150);
  const rate = Math.round((Number(site[type.rateKey]) || 0) * estimator.tiers[tier].mult); // a missing/blank rate must not show NaN
  const total = rate * area;
  const th = (n: number) => n.toLocaleString("th-TH");
  const pct = ((area - 20) / (600 - 20)) * 100;
  const opt = (on: boolean) => `rounded-xl p-3.5 text-sm font-bold transition ${on ? "bg-accent text-white shadow-[0_8px_20px_-10px_rgba(12,60,122,.8)]" : "border border-line bg-white hover:border-accent hover:text-accent"}`;
  return (
    <section id="estimator" className="relative overflow-hidden bg-ink py-16 text-white sm:py-24">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-[.22] mix-blend-luminosity" style={{ backgroundImage: "url(/photos/estimator-bg.jpg)" }} />
      <div className="blueprint-fine absolute inset-0 opacity-40" />
      <div className="container-x relative">
        <Reveal className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
          <p className="eyebrow !text-sky-300">COST ESTIMATOR / ประเมินราคา</p>
          <h2 className="mt-4 font-display text-xl font-black leading-tight sm:text-2xl md:text-3xl xl:text-4xl">ประเมินงบประมาณเบื้องต้น</h2>
          <p className="mt-5 text-base text-white/70 sm:text-lg">คำนวณงบประมาณคร่าวๆ เพื่อวางแผนงานได้อย่างสบายใจ</p>
        </Reveal>
        <div className="grid gap-10 lg:grid-cols-5">
          <div className="space-y-9 lg:col-span-3">
            <div>
              <p className="mb-3 font-bold">เลือกประเภทงานที่ต้องการทำ</p>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {estimator.types.map((t) => <button key={t.key} onClick={() => setType(t)} className={`${opt(type.key === t.key)} !text-left ${type.key === t.key ? "" : "!bg-white/5 !text-white !border-white/20 hover:!bg-white/10"}`}>{t.label}</button>)}
              </div>
            </div>
            <div>
              <p className="mb-3 font-bold">เกรดวัสดุและสเปก</p>
              <div className="grid grid-cols-3 gap-2">
                {estimator.tiers.map((t, i) => <button key={t.label} onClick={() => setTier(i)} className={`${opt(tier === i)} ${tier === i ? "" : "!bg-white/5 !text-white !border-white/20 hover:!bg-white/10"}`}>{t.label}</button>)}
              </div>
            </div>
            <div>
              <p className="mb-4 flex justify-between font-bold"><span>ขนาดพื้นที่โดยประมาณ</span><span className="font-mono text-sky-300">{area} ตร.ม.</span></p>
              <input type="range" min={20} max={600} step={5} value={area} onChange={(e) => setArea(+e.target.value)} className="rng w-full" style={{ background: `linear-gradient(90deg,#2f74c0 ${pct}%,rgba(255,255,255,.18) ${pct}%)` }} aria-label="ขนาดพื้นที่" />
              <div className="mt-2 flex justify-between font-mono text-xs text-white/50"><span>20 ตร.ม.</span><span>300 ตร.ม.</span><span>600+ ตร.ม.</span></div>
            </div>
          </div>
          <div className="sheet !border-white/20 bg-white p-5 text-fg sm:p-8 lg:col-span-2">
            <BuildDiagram area={area} extension={type.key === "extension"} />
            <p className="eyebrow">งบประมาณประมาณการ</p>
            <p className="mt-3 break-words font-display text-3xl font-black text-accent sm:text-4xl xl:text-5xl">฿{th(total)}</p>
            <p className="mt-2 font-mono text-sm text-muted">เฉลี่ย {th(rate)} บ./ตร.ม.</p>
            <dl className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted">ระยะเวลาก่อสร้าง</dt><dd className="font-bold">{estimator.timeline(area)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">สำรวจหน้างาน & BOQ</dt><dd className="font-bold">ฟรี ไม่มีค่าใช้จ่าย</dd></div>
            </dl>
            <a href="#contact" onClick={() => prefillInquiry({ service: ({ build: "สร้างบ้านใหม่", renovate: "รีโนเวทบ้าน/คอนโด", interior: "ตกแต่งภายใน บิวท์อิน", extension: "งานต่อเติมครัว/โรงรถ" } as Record<string, string>)[type.key], details: `ประเมินเบื้องต้น: ${type.label} เกรด ${estimator.tiers[tier].label} ${area} ตร.ม. ประมาณ ฿${th(total)}` })} className="btn btn-accent btn-arrow mt-7 w-full">ขอใบเสนอราคาอย่างเป็นทางการ</a>
            <p className="mt-3 text-xs text-muted">* เป็นราคาประมาณการเบื้องต้น ราคาจริงขึ้นกับหน้างานและสเปกวัสดุ</p>
          </div>
        </div>
      </div>
    </section>
  );
}
