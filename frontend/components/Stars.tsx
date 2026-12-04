"use client";
import { useState } from "react";

const PATH = "M12 2.5l2.94 6.1 6.7.9-4.9 4.65 1.2 6.65L12 17.5l-5.94 3.3 1.2-6.65-4.9-4.65 6.7-.9L12 2.5z";

function Star({ on, size }: { on: boolean; size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className="shrink-0 transition-transform duration-200">
      <path d={PATH} fill={on ? "#f5b301" : "#e3e9f2"} stroke={on ? "#d99a00" : "#c9d3e3"} strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** Read-only rating: n filled stars out of 5. */
export function Stars({ n, size = 22 }: { n: number; size?: number }) {
  return (
    <p className="flex items-center gap-1" role="img" aria-label={`${n} จาก 5 ดาว`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} on={i <= n} size={size} />)}
    </p>
  );
}

/** Click a star to choose the rating. Submits through a hidden input named `name`. */
export function StarPicker({ name = "rating", defaultValue = 5, labels, value: controlled, onChange }: { name?: string; defaultValue?: number; labels?: Record<number, string>; value?: number; onChange?: (n: number) => void }) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const setValue = (n: number) => { setInner(n); onChange?.(n); };
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <div role="radiogroup" aria-label="คะแนนความพึงพอใจ" className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} ดาว`} onClick={() => setValue(i)} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(0)} className="p-0.5 hover:scale-110 focus-visible:scale-110">
            <Star on={i <= shown} size={36} />
          </button>
        ))}
      </div>
      {labels?.[value] && <p className="mt-1.5 text-sm text-muted">{labels[value]}</p>}
    </div>
  );
}
