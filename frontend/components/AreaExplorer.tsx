"use client";
import { useState } from "react";
import type { PageContent } from "@/lib/content";
import { Reveal } from "./Motion";
import MapFrame from "./MapFrame";

/** "ชลบุรี (พัทยา/ศรีราชา)" -> search text for the map. Entries that are not a place name ("อื่นๆ ตามตกลง") return null. */
function query(place: string): string | null {
  const name = place.split("(")[0].trim();
  if (!name || name.startsWith("อื่น")) return null;
  if (name.startsWith("กรุงเทพ")) return "กรุงเทพมหานคร";
  return `จังหวัด${name}`;
}

export default function AreaExplorer({ areas, officeMap }: { areas: PageContent["areas"]; officeMap: PageContent["officeMap"] }) {
  const [place, setPlace] = useState<string | null>(null);
  const q = place ? query(place) : null;
  const src = q
    ? `https://maps.google.com/maps?q=${encodeURIComponent(q)}&hl=th&output=embed`
    : `https://maps.google.com/maps?q=${officeMap.lat},${officeMap.lng}&z=9&hl=th&output=embed`;
  const externalHref = q
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
    : `https://www.google.com/maps/search/?api=1&query=${officeMap.lat}%2C${officeMap.lng}`;
  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-5">
      <Reveal className="sheet overflow-hidden bg-white p-2 lg:col-span-2">
        <MapFrame
          src={src}
          title={place ? `แผนที่ ${place}` : "แผนที่พื้นที่ให้บริการ กรุงเทพมหานครและปริมณฑล"}
          label={place ?? "พื้นที่ให้บริการ"}
          externalHref={externalHref}
          className="h-[340px] w-full rounded-lg sm:h-[420px] lg:h-full lg:min-h-[520px]"
        />
      </Reveal>
      <div className="grid gap-6 lg:col-span-3">
        {areas.map((a, i) => (
          <Reveal key={a.title} delay={i * 120} className="sheet p-5 sm:p-8">
            <div className="flex items-start justify-between gap-3"><h3 className="text-lg font-bold">{a.title.replace(/^\d+\.\s*/, "")}</h3><span className="tag shrink-0">{a.tag}</span></div>
            <ul className="mt-6 flex flex-wrap gap-2">
              {a.places.map((p) => {
                const clickable = !!query(p);
                const on = place === p;
                return (
                  <li key={p}>
                    {clickable ? (
                      <button type="button" aria-pressed={on} onClick={() => setPlace(on ? null : p)} className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition ${on ? "border-accent bg-accent text-white shadow-[0_8px_20px_-10px_rgba(12,60,122,.8)]" : "border-line bg-bg text-fg/80 hover:border-accent hover:text-accent"}`}>{p}</button>
                    ) : (
                      <span className="inline-block rounded-full border border-line bg-bg px-3.5 py-2 text-sm font-semibold text-fg/80">{p}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
