'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * แสดงหน้ากระดาษ A4 (กว้างคงที่ ~794px) ให้พอดีหน้าจอมือถือโดยย่อสัดส่วนทั้งแผ่น
 * (ไม่ให้ตัวหนังสือ/ตารางล้นจอ) บนจอกว้างพอ = ขนาดจริง 100% ตอนพิมพ์ = ไม่ย่อ
 */
const PAPER_PX = 794; // 210mm @96dpi

export default function ScaleToFit({ children }: { children: React.ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const update = () => {
      const s = Math.min(1, outer.clientWidth / PAPER_PX);
      setScale(s);
      setHeight(s < 1 ? inner.offsetHeight * s : null);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={outerRef}
      className="w-full print:!h-auto print:overflow-visible"
      style={{ height: height ?? undefined, overflow: scale < 1 ? 'hidden' : undefined }}
    >
      <div
        ref={innerRef}
        className="mx-auto print:!w-full print:![transform:none]"
        style={{
          width: PAPER_PX,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}
