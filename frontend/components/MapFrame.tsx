"use client";
import { useEffect, useState } from "react";

type Props = {
  src: string;
  title: string;
  label?: string;
  externalHref?: string;
  className?: string;
};

/** Google Maps embed wrapper that keeps a responsive loading placeholder instead of flashing blank white while loading. */
export default function MapFrame({ src, title, label, externalHref, className = "" }: Props) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [slowSrc, setSlowSrc] = useState<string | null>(null);
  const loaded = loadedSrc === src;
  const slow = !loaded && slowSrc === src;

  useEffect(() => {
    if (loaded) return;
    const t = setTimeout(() => setSlowSrc(src), 4500);
    return () => clearTimeout(t);
  }, [src, loaded]);

  return (
    <div className={`relative overflow-hidden bg-panel2 ${className}`}>
      <iframe
        title={title}
        src={src}
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        onLoad={() => setLoadedSrc(src)}
        className={`h-full w-full border-0 transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
      {!loaded && (
        <div className="blueprint-fine absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <span aria-hidden className="h-9 w-9 animate-spin rounded-full border-[3px] border-accent/20 border-t-accent" />
          <p className="text-sm font-bold text-fg">{label ? `กำลังโหลดแผนที่ ${label}...` : "กำลังโหลดแผนที่..."}</p>
          {slow && externalHref && (
            <a href={externalHref} target="_blank" rel="noopener noreferrer" className="btn btn-accent !px-4 !py-2 text-xs">
              เปิดดูใน Google Maps
            </a>
          )}
        </div>
      )}
    </div>
  );
}
