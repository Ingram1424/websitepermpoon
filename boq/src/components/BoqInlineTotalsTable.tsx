'use client';

import React from 'react';

interface BoqInlineTotalsTableProps {
  totals: {
    materialTotal: number;
    laborTotal: number;
    annualSubtotal: number;
    subtotal: number;
    discountAmount: number;
    overheadAmount: number;
    totalBeforeVat: number;
    vatAmount: number;
    grandTotal: number;
    thaiBahtText: string;
  };
  contractYears: number;
  onContractYearsChange: (val: number) => void;
  discountType: 'PERCENT' | 'AMOUNT';
  onDiscountTypeChange: (val: 'PERCENT' | 'AMOUNT') => void;
  discountValue: number;
  onDiscountValueChange: (val: number) => void;
  overheadRate: number;
  onOverheadRateChange: (val: number) => void;
  vatRate: number;
  onVatRateChange: (val: number) => void;
  isVatIncluded: boolean;
  onIsVatIncludedChange: (val: boolean) => void;
}

const fmt = (n: number) =>
  n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function BoqInlineTotalsTable({
  totals,
  contractYears,
  onContractYearsChange,
  discountType,
  onDiscountTypeChange,
  discountValue,
  onDiscountValueChange,
  overheadRate,
  onOverheadRateChange,
  vatRate,
  onVatRateChange,
  isVatIncluded,
  onIsVatIncludedChange,
}: BoqInlineTotalsTableProps) {
  return (
    <div className="border-t border-slate-200 bg-white overflow-x-auto">
      <table className="w-full text-xs border-collapse min-w-[640px]">
        <tbody className="divide-y divide-slate-200">
          <tr>
            <td className="px-4 py-2 text-right text-slate-600 font-medium w-[62%]">
              รวมค่าวัสดุและอุปกรณ์ (Material)
            </td>
            <td className="px-3 py-2 w-[23%] border-l border-slate-100"></td>
            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 border-l border-slate-200 w-[15%] whitespace-nowrap">
              {fmt(totals.materialTotal)}
            </td>
          </tr>

          <tr>
            <td className="px-4 py-2 text-right text-slate-600 font-medium">
              รวมค่าแรงงาน (Labour)
            </td>
            <td className="px-3 py-2 border-l border-slate-100"></td>
            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 border-l border-slate-200 whitespace-nowrap">
              {fmt(totals.laborTotal)}
            </td>
          </tr>

          {contractYears > 1 && (
            <tr>
              <td className="px-4 py-2 text-right text-amber-800 font-semibold bg-amber-50/40">
                รวมราคา 1 ปี × {contractYears} ปี
              </td>
              <td className="px-3 py-2 border-l border-slate-100 bg-amber-50/40 text-right font-mono text-[11px] text-amber-800">
                {fmt(totals.annualSubtotal)} × {contractYears}
              </td>
              <td className="px-4 py-2 text-right font-mono font-bold text-amber-900 bg-amber-50/40 border-l border-slate-200 whitespace-nowrap">
                {fmt(totals.subtotal)}
              </td>
            </tr>
          )}

          <tr className="bg-slate-50/60">
            <td className="px-4 py-2.5 text-right font-bold text-slate-900">
              ค่าใช้จ่ายทั้งหมด
            </td>
            <td className="px-3 py-2 border-l border-slate-100">
              <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
                <span>สัญญา</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  step={1}
                  value={contractYears}
                  onChange={(e) =>
                    onContractYearsChange(
                      Math.min(99, Math.max(1, Math.floor(Number(e.target.value) || 1)))
                    )
                  }
                  className="w-14 border border-slate-300 rounded px-1.5 py-0.5 text-right font-mono text-xs text-slate-800 bg-white focus:outline-none focus:border-blue-500"
                />
                <span>ปี</span>
              </div>
            </td>
            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 border-l border-slate-200 whitespace-nowrap">
              {fmt(totals.subtotal)}
            </td>
          </tr>

          <tr>
            <td className="px-4 py-2 text-right text-slate-700 font-medium">
              ส่วนลด
            </td>
            <td className="px-3 py-1.5 border-l border-slate-100">
              <div className="flex items-center justify-end gap-1.5">
                <select
                  value={discountType}
                  onChange={(e) => onDiscountTypeChange(e.target.value as 'PERCENT' | 'AMOUNT')}
                  className="border border-slate-300 rounded px-1.5 py-1 text-xs bg-white focus:outline-none focus:border-blue-500"
                >
                  <option value="PERCENT">%</option>
                  <option value="AMOUNT">฿</option>
                </select>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max={discountType === 'PERCENT' ? 100 : totals.subtotal > 0 ? totals.subtotal : undefined}
                  value={discountValue}
                  onChange={(e) => {
                    const v = Number(e.target.value) || 0;
                    onDiscountValueChange(v < 0 ? 0 : v);
                  }}
                  className="w-24 border border-slate-300 rounded px-2 py-1 text-right font-mono text-xs bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
              {discountType === 'PERCENT' && discountValue > 100 && (
                <div className="text-[10px] text-rose-600 text-right font-semibold mt-0.5">
                  ต้องไม่เกิน 100%
                </div>
              )}
              {discountType === 'AMOUNT' && totals.subtotal > 0 && discountValue > totals.subtotal && (
                <div className="text-[10px] text-rose-600 text-right font-semibold mt-0.5">
                  เกินยอดรวมค่าใช้จ่าย
                </div>
              )}
            </td>
            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-700 border-l border-slate-200 whitespace-nowrap">
              {fmt(totals.discountAmount)}
            </td>
          </tr>

          <tr>
            <td className="px-4 py-2 text-right text-slate-700 font-medium">
              ค่าดำเนินการและผลกำไร
            </td>
            <td className="px-3 py-1.5 border-l border-slate-100">
              <div className="flex items-center justify-end gap-1.5">
                <span className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-slate-50 text-slate-600">
                  %
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={overheadRate}
                  onChange={(e) => onOverheadRateChange(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 border border-slate-300 rounded px-2 py-1 text-right font-mono text-xs bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </td>
            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 border-l border-slate-200 whitespace-nowrap">
              {fmt(totals.overheadAmount)}
            </td>
          </tr>

          <tr>
            <td className="px-4 py-2 text-right font-semibold text-slate-800">
              ราคารวมทั้งหมด (ก่อน VAT)
            </td>
            <td className="px-3 py-2 border-l border-slate-100"></td>
            <td className="px-4 py-2 text-right font-mono font-bold text-slate-900 border-l border-slate-200 whitespace-nowrap">
              {fmt(totals.totalBeforeVat)}
            </td>
          </tr>

          <tr>
            <td className="px-4 py-2 text-right text-slate-700 font-medium">
              ภาษีมูลค่าเพิ่ม (VAT)
            </td>
            <td className="px-3 py-1.5 border-l border-slate-100">
              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                <select
                  value={String(vatRate)}
                  onChange={(e) => onVatRateChange(Number(e.target.value))}
                  className="border border-slate-300 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-blue-500"
                >
                  <option value="7">7%</option>
                  <option value="0">0%</option>
                </select>
                {vatRate > 0 && (
                  <select
                    value={isVatIncluded ? 'inc' : 'exc'}
                    onChange={(e) => onIsVatIncludedChange(e.target.value === 'inc')}
                    className="border border-slate-300 rounded px-2 py-1 text-[11px] bg-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="exc">ยังไม่รวม VAT</option>
                    <option value="inc">รวม VAT แล้ว</option>
                  </select>
                )}
              </div>
            </td>
            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 border-l border-slate-200 whitespace-nowrap">
              {fmt(totals.vatAmount)}
            </td>
          </tr>

          <tr className="bg-blue-50/70">
            <td className="px-4 py-3 text-right">
              <div className="font-bold text-slate-900 text-sm">รวมยอดเงินทั้งหมด (Grand Total)</div>
              <div className="text-[11px] text-blue-900 font-medium">({totals.thaiBahtText})</div>
            </td>
            <td className="px-3 py-3 border-l border-blue-100"></td>
            <td className="px-4 py-3 text-right font-mono font-extrabold text-blue-900 text-base border-l border-blue-200 whitespace-nowrap">
              ฿{fmt(totals.grandTotal)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
