'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Calendar, X } from 'lucide-react';

interface ThaiDateInputProps {
  value: string; // ISO YYYY-MM-DD or ''
  onChange: (isoValue: string) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  className?: string;
  disabled?: boolean;
}

export function isoToThaiDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso || '').trim());
  if (!m) return '';
  const year = Number(m[1]);
  const beYear = year > 2400 ? year : year + 543;
  return `${m[3]}/${m[2]}/${beYear}`;
}

export function thaiDisplayToIso(text: string): string | null {
  const cleaned = text.trim();
  if (!cleaned) return '';
  const m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(cleaned);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (year > 2400) year -= 543;
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2200) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Consistent Thai Buddhist Era (DD/MM/YYYY พ.ศ.) date input across all browsers.
 * Stores/emits ISO YYYY-MM-DD so backend APIs remain completely uniform.
 */
export function ThaiDateInput({
  value,
  onChange,
  placeholder = 'วว/ดด/พ.ศ.',
  allowEmpty = false,
  className = '',
  disabled = false,
}: ThaiDateInputProps) {
  const [display, setDisplay] = useState(() => isoToThaiDisplay(value));
  const nativePickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplay(isoToThaiDisplay(value));
  }, [value]);

  const handleBlur = () => {
    const trimmed = display.trim();
    if (!trimmed) {
      if (allowEmpty) {
        onChange('');
      } else {
        setDisplay(isoToThaiDisplay(value));
      }
      return;
    }
    const iso = thaiDisplayToIso(trimmed);
    if (iso !== null) {
      onChange(iso);
      setDisplay(isoToThaiDisplay(iso));
    } else {
      setDisplay(isoToThaiDisplay(value));
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        type="text"
        value={display}
        disabled={disabled}
        onChange={(e) => {
          setDisplay(e.target.value);
          const iso = thaiDisplayToIso(e.target.value);
          if (iso) onChange(iso);
        }}
        onBlur={handleBlur}
        placeholder={placeholder}
        className="w-full border border-slate-300 rounded px-2.5 py-1.5 pr-12 text-xs bg-white font-mono text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:bg-slate-100"
      />
      {allowEmpty && value && !disabled && (
        <button
          type="button"
          onClick={() => {
            setDisplay('');
            onChange('');
          }}
          title="ล้างวันที่"
          className="absolute right-7 p-0.5 text-slate-400 hover:text-rose-600"
        >
          <X className="w-3 h-3" />
        </button>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          const el = nativePickerRef.current;
          if (!el) return;
          if (typeof el.showPicker === 'function') {
            try {
              el.showPicker();
              return;
            } catch {}
          }
          el.focus();
          el.click();
        }}
        title="เลือกวันที่จากปฏิทิน"
        className="absolute right-1.5 p-1 text-slate-500 hover:text-blue-600 disabled:opacity-40"
      >
        <Calendar className="w-3.5 h-3.5" />
      </button>
      <input
        ref={nativePickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value || ''}
        onChange={(e) => {
          const nextIso = e.target.value;
          onChange(nextIso);
          setDisplay(isoToThaiDisplay(nextIso));
        }}
        className="sr-only"
      />
    </div>
  );
}
