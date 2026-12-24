'use client';

import React from 'react';
import { parseSitePhotoPages } from '@/lib/photoUtils';
import { flattenBoqCategories, paginateBoqRows, PrintableBoqRow } from '@/lib/boqPagination';
import {
  CELL_STYLE_COL_KEYS,
  getCellInlineStyle,
  hydrateCategoriesWithCellStyles,
} from '@/lib/cellStyles';

interface QuotationPaperProps {
  document: any;
  activeRev: any;
  company?: any;
}

const TABLE_HEADER_STYLE: React.CSSProperties = {
  backgroundColor: '#2f5597',
  color: '#ffffff',
  WebkitPrintColorAdjust: 'exact',
  printColorAdjust: 'exact',
};

const NAVY_BLOCK_STYLE: React.CSSProperties = {
  backgroundColor: '#002060',
  WebkitPrintColorAdjust: 'exact',
  printColorAdjust: 'exact',
};

export default function QuotationPaper({
  document,
  activeRev,
  company: customCompany,
}: QuotationPaperProps) {
  if (!document || !activeRev) return null;

  const company = customCompany || {
    companyNameTh: 'บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด',
    companyNameEn: 'PERMPOON CONSTRUCTION CO.,LTD.',
    address: 'สำนักงานใหญ่ เลขที่ 19/57 ซอยเลียบคลองสอง 27 แขวงสามวาตะวันตก เขตคลองสามวา กรุงเทพมหานคร 10510',
    phone: '062-989-5256',
    email: 'phoemphoon.pp@gmail.com',
  };

  // Flatten categories/items (hydrating per-cell colors from snapshotData when present)
  const hydratedCategories = hydrateCategoriesWithCellStyles(
    activeRev?.categories || [],
    activeRev?.snapshotData
  );
  const { rows: flatRows, totalMaterial, totalLabour, itemsSubtotal } = flattenBoqCategories(
    hydratedCategories
  );

  const subtotal = itemsSubtotal > 0 ? itemsSubtotal : Number(activeRev?.subtotal) || 0;
  const discountAmount = Math.max(0, Number(activeRev?.discountAmount) || 0);
  const afterDiscount = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const overheadType = activeRev?.overheadType === 'AMOUNT' ? 'AMOUNT' : 'PERCENT';
  const overheadRate = activeRev?.overheadRate !== undefined ? Math.max(0, Number(activeRev.overheadRate) || 0) : 10.0;
  const overheadAmount =
    overheadType === 'AMOUNT'
      ? Math.round(overheadRate * 100) / 100
      : Math.round(((afterDiscount * overheadRate) / 100) * 100) / 100;
  const baseForTax = Math.round((afterDiscount + overheadAmount) * 100) / 100;
  const vatRate = activeRev?.vatRate !== undefined ? Number(activeRev.vatRate) : 7.0;
  const isVatIncluded = Boolean(activeRev?.isVatIncluded);

  let totalBeforeVat = baseForTax;
  let vatAmount = 0;
  let grandTotal = baseForTax;

  if (itemsSubtotal === 0 && Number(activeRev?.grandTotal) > 0 && subtotal === 0) {
    grandTotal = Number(activeRev.grandTotal);
    totalBeforeVat = grandTotal;
    vatAmount = 0;
  } else if (vatRate <= 0) {
    totalBeforeVat = baseForTax;
    vatAmount = 0;
    grandTotal = baseForTax;
  } else if (isVatIncluded) {
    grandTotal = baseForTax;
    totalBeforeVat = Math.round((grandTotal / (1 + vatRate / 100)) * 100) / 100;
    vatAmount = Math.round((grandTotal - totalBeforeVat) * 100) / 100;
  } else {
    totalBeforeVat = baseForTax;
    vatAmount = Math.round(((totalBeforeVat * vatRate) / 100) * 100) / 100;
    grandTotal = Math.round((totalBeforeVat + vatAmount) * 100) / 100;
  }

  const formattedDocDate = activeRev?.documentDate
    ? new Date(activeRev.documentDate).toLocaleDateString('th-TH')
    : new Date().toLocaleDateString('th-TH');

  // Support both live preview (`sitePhotos`) and saved DB revisions (`sitePhotoUrl`), including v2 paged layouts & captions
  const photoPages = parseSitePhotoPages(activeRev?.sitePhotos ?? activeRev?.sitePhotoUrl);

  const paymentLines = (activeRev?.paymentTerms || '').split('\n').filter(Boolean).length;
  const extraPaymentLines = Math.max(0, paymentLines - 2);

  // Paginate BOQ rows cleanly across A4 pages
  const boqPages = paginateBoqRows(flatRows, {
    extraPaymentLines,
    hasDiscountRow: false,
  });

  const totalPages = boqPages.length + photoPages.length;
  const summaryRowSpan = 5;

  const renderHeaderAndInfo = (pageNumber: number) => (
    <>
      {/* Header: navy QUOTATION block | logo | company details */}
      <div className="border border-gray-400 p-[3px] mb-2">
        <div className="grid grid-cols-[38%_1fr] items-stretch">
          <div
            className="flex flex-col items-center justify-center py-2.5 text-white text-center"
            style={NAVY_BLOCK_STYLE}
          >
            <div
              className="text-[26px] sm:text-[28px] font-bold leading-none tracking-wide"
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
            >
              QUOTATION
            </div>
            <div className="text-[17px] sm:text-[19px] font-bold leading-tight mt-2">ใบเสนอราคา</div>
          </div>

          <div className="flex items-center gap-4 pl-6">
            <div className="relative w-[15%] h-[14mm] shrink-0">
              <img
                src="/logo-icon.png"
                alt="Permpoon Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div className="flex-1 min-w-0 pr-1 leading-snug">
              <h1 className="text-[16px] sm:text-[17px] font-bold text-black">{company.companyNameTh}</h1>
              <p className="text-[9.5px] sm:text-[10px] font-semibold text-black mt-0.5">{company.address}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="border-b-[3px] border-gray-200 mb-3 -mx-1"></div>

      {/* Info Block: customer details (left, no border) | document box (right) */}
      <div className="grid grid-cols-12 gap-3 text-[10px] sm:text-[10.5px] mb-3">
        <div className="col-span-7 space-y-1 pt-1">
          <div className="flex">
            <span className="font-bold w-12 shrink-0">เรียน</span>
            <span className="text-black">
              {activeRev?.attnName || document.attnName || 'ผู้จัดการ'}
            </span>
          </div>
          <div className="flex">
            <span className="font-bold w-12 shrink-0">ลูกค้า</span>
            <span className="text-black">
              {document.customerName || document.customer?.name || '-'}
            </span>
          </div>
          <div className="flex items-start">
            <span className="font-bold w-12 shrink-0">ที่อยู่</span>
            <span className="text-black">
              {document.customerAddress || document.customer?.address || '-'}
            </span>
          </div>
          <div className="flex items-start">
            <span className="font-bold w-12 shrink-0">ชื่องาน</span>
            <span className="text-black">{document.title}</span>
          </div>
          <div className="flex items-start">
            <span className="font-bold w-12 shrink-0">สถานที่</span>
            <span className="text-black">
              {document.workingLocation || document.location?.name || '-'}
            </span>
          </div>
        </div>

        <div className="col-span-5 border-2 border-gray-500 px-2 py-1.5 space-y-1">
          <div className="flex">
            <span className="font-bold w-[40%] shrink-0">เลขที่ ใบเสนอราคา :</span>
            <span className="font-bold text-black">{document.documentNumber}</span>
          </div>
          <div className="flex">
            <span className="font-bold w-[40%] shrink-0">วันที่ :</span>
            <span className="font-bold text-black">{formattedDocDate}</span>
          </div>
          <div className="flex">
            <span className="font-bold w-[40%] shrink-0">ผู้เสนอราคา</span>
            <span className="text-black">
              {activeRev?.contactPerson || document.contactPerson || '-'}
            </span>
          </div>
          <div className="flex">
            <span className="font-bold w-[40%] shrink-0">โทร.</span>
            <span className="text-black">
              {activeRev?.contactPhone || document.contactPhone || '-'}
            </span>
          </div>
          {totalPages > 1 && (
            <div className="flex">
              <span className="font-bold w-[40%] shrink-0">หน้า :</span>
              <span className="text-black">{`${pageNumber} / ${totalPages}`}</span>
            </div>
          )}
        </div>
      </div>
    </>
  );

  const renderTableHeader = () => {
    const base = 'border border-gray-400 p-1 text-center text-white font-bold';
    const sub = 'border border-gray-400 p-0.5 whitespace-nowrap text-center text-white font-bold text-[9px] sm:text-[9.5px]';
    return (
      <thead style={TABLE_HEADER_STYLE}>
        <tr style={TABLE_HEADER_STYLE}>
          <th rowSpan={2} className={`${base} w-9 sm:w-10`} style={TABLE_HEADER_STYLE}>ลำดับ</th>
          <th rowSpan={2} className={base} style={TABLE_HEADER_STYLE}>รายการ</th>
          <th rowSpan={2} className={`${base} w-11 sm:w-12`} style={TABLE_HEADER_STYLE}>หน่วย</th>
          <th rowSpan={2} className={`${base} w-11 sm:w-12`} style={TABLE_HEADER_STYLE}>จำนวน</th>
          <th colSpan={2} className={base} style={TABLE_HEADER_STYLE}>Material Charge</th>
          <th colSpan={2} className={base} style={TABLE_HEADER_STYLE}>Labour Charge</th>
          <th rowSpan={2} className={`${base} w-14 sm:w-16`} style={TABLE_HEADER_STYLE}>Total</th>
        </tr>
        <tr style={TABLE_HEADER_STYLE}>
          <th className={`${sub} w-14 sm:w-16`} style={TABLE_HEADER_STYLE}>Qty / Price</th>
          <th className={`${sub} w-14 sm:w-16`} style={TABLE_HEADER_STYLE}>Amount</th>
          <th className={`${sub} w-14 sm:w-16`} style={TABLE_HEADER_STYLE}>Qty/ Price</th>
          <th className={`${sub} w-14 sm:w-16`} style={TABLE_HEADER_STYLE}>Amount</th>
        </tr>
      </thead>
    );
  };

  const renderBoqRow = (row: PrintableBoqRow) => {
    const hasMetrics = Boolean(
      row.unit ||
        row.quantity > 0 ||
        row.materialPrice > 0 ||
        row.materialAmount > 0 ||
        row.laborPrice > 0 ||
        row.laborAmount > 0 ||
        row.rowTotal > 0
    );
    const fmtPriceCell = (n: number) => (n > 0 ? n.toLocaleString('th-TH') : hasMetrics ? '-' : '');

    if (row.type === 'single') {
      const descFg = row.cellStyles?.description?.fg;
      return (
        <tr key={row.key} className="align-top">
          <td
            style={getCellInlineStyle(row.cellStyles, 'items')}
            className="border-x border-gray-500 p-1 text-center align-top"
          >
            {row.itemCode}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'description')}
            className="border-r border-gray-500 p-1"
          >
            <div
              className={`font-semibold whitespace-pre-line ${descFg ? '' : 'text-black'}`}
              style={descFg ? { color: descFg } : undefined}
            >
              {row.description}
            </div>
            {row.specification && (
              <div
                className={`whitespace-pre-line pl-2 text-[9px] sm:text-[9.5px] ${descFg ? '' : 'text-black'}`}
                style={descFg ? { color: descFg } : undefined}
              >
                {row.specification}
              </div>
            )}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'unit')}
            className="border-r border-gray-500 p-1 text-center font-medium"
          >
            {row.unit}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'quantity')}
            className="border-r border-gray-500 p-1 text-center"
          >
            {row.quantity > 0 ? row.quantity : ''}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'materialPrice')}
            className="border-r border-gray-500 p-1 text-right"
          >
            {fmtPriceCell(row.materialPrice)}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'materialAmount')}
            className="border-r border-gray-500 p-1 text-right"
          >
            {fmtPriceCell(row.materialAmount)}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'laborPrice')}
            className="border-r border-gray-500 p-1 text-right"
          >
            {fmtPriceCell(row.laborPrice)}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'laborAmount')}
            className="border-r border-gray-500 p-1 text-right"
          >
            {fmtPriceCell(row.laborAmount)}
          </td>
          <td
            style={getCellInlineStyle(row.cellStyles, 'total')}
            className="border-r border-gray-500 p-1 text-right font-semibold"
          >
            {fmtPriceCell(row.rowTotal)}
          </td>
        </tr>
      );
    }

    if (row.type === 'category') {
      const span = Math.max(1, Math.min(8, row.titleColSpan || (row.isLongTitle ? 8 : 1)));
      const remainingColKeys = CELL_STYLE_COL_KEYS.slice(1 + span);
      const descFg = row.cellStyles?.description?.fg;
      return (
        <tr key={row.key} className="font-bold align-top">
          <td
            style={getCellInlineStyle(row.cellStyles, 'items')}
            className="border-x border-gray-500 p-1 text-center"
          >
            {row.itemCode}
          </td>
          <td
            colSpan={span}
            style={getCellInlineStyle(row.cellStyles, 'description')}
            className="border-r border-gray-500 p-1"
          >
            <div
              className={`font-bold whitespace-pre-line ${descFg ? '' : 'text-black'}`}
              style={descFg ? { color: descFg } : undefined}
            >
              {row.description}
            </div>
          </td>
          {remainingColKeys.map((colKey) => (
            <td
              key={colKey}
              style={getCellInlineStyle(row.cellStyles, colKey)}
              className="border-r border-gray-500 p-1"
            ></td>
          ))}
        </tr>
      );
    }

    const descFg = row.cellStyles?.description?.fg;
    const itemsFg = row.cellStyles?.items?.fg;
    return (
      <tr key={row.key} className="align-top">
        <td
          style={getCellInlineStyle(row.cellStyles, 'items')}
          className={`border-x border-gray-500 p-1 text-center ${itemsFg ? '' : 'text-black'}`}
        >
          {row.itemCode}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'description')}
          className={`border-r border-gray-500 p-1 ${
            row.isSelfSub ? '' : row.hasSubCode ? 'pl-1.5' : 'pl-3'
          }`}
        >
          <div
            className={`whitespace-pre-line ${descFg ? '' : 'text-black'} ${
              row.isSelfSub ? 'font-bold' : 'font-normal'
            }`}
            style={descFg ? { color: descFg } : undefined}
          >
            {row.description}
          </div>
          {row.specification && (
            <div
              className={`whitespace-pre-line pl-3 text-[9px] sm:text-[9.5px] ${descFg ? '' : 'text-black'}`}
              style={descFg ? { color: descFg } : undefined}
            >
              {row.specification}
            </div>
          )}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'unit')}
          className="border-r border-gray-500 p-1 text-center font-medium"
        >
          {row.unit}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'quantity')}
          className="border-r border-gray-500 p-1 text-center"
        >
          {row.quantity > 0 ? row.quantity : ''}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'materialPrice')}
          className="border-r border-gray-500 p-1 text-right"
        >
          {fmtPriceCell(row.materialPrice)}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'materialAmount')}
          className="border-r border-gray-500 p-1 text-right"
        >
          {fmtPriceCell(row.materialAmount)}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'laborPrice')}
          className="border-r border-gray-500 p-1 text-right"
        >
          {fmtPriceCell(row.laborPrice)}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'laborAmount')}
          className="border-r border-gray-500 p-1 text-right"
        >
          {fmtPriceCell(row.laborAmount)}
        </td>
        <td
          style={getCellInlineStyle(row.cellStyles, 'total')}
          className="border-r border-gray-500 p-1 text-right font-semibold"
        >
          {fmtPriceCell(row.rowTotal)}
        </td>
      </tr>
    );
  };

  return (
    <div className="w-full flex flex-col items-center gap-6 print:gap-0">
      {/* BOQ Quotation Pages (auto-paginated across 1 or more A4 sheets) */}
      {boqPages.map((pageSlice, pageIdx) => {
        const pageNumber = pageIdx + 1;
        return (
          <div
            key={`boq-page-${pageIdx}`}
            className={`quotation-font print-sheet ${
              pageIdx > 0 ? 'print-break-page' : ''
            } w-full max-w-[210mm] mx-auto bg-white p-[8mm] sm:p-[10mm] shadow-xl border border-slate-300 print:shadow-none print:border-none print:p-[8mm] print:max-w-none print:w-full flex flex-col justify-start leading-normal text-black box-border min-h-[285mm] sm:min-h-[295mm]`}
          >
            <div className="flex-1 flex flex-col">
              {renderHeaderAndInfo(pageNumber)}

              {/* Table of BOQ Items — flex-1 wrapper + h-full table guarantees uniform bottom border on every A4 page */}
              <div className="flex-1 flex flex-col">
                <table className="w-full flex-1 h-full border-collapse border border-gray-500 text-[9.5px] sm:text-[10px] mb-0">
                  {renderTableHeader()}
                  <tbody>
                    {pageSlice.rows.map((row) => renderBoqRow(row))}

                    {/* Vertical-line spacer automatically stretching cleanly to the exact uniform bottom margin of every A4 page */}
                    <tr className="h-full" style={{ minHeight: '6mm' }}>
                      <td className={`border-x border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                      <td className={`border-r border-gray-500 ${!pageSlice.isLastPage ? 'border-b' : ''}`}></td>
                    </tr>

                  {/* Final BOQ page: Subtotal + Customer Totals (NO overhead row) */}
                  {pageSlice.isLastPage && (
                    <>
                      <tr
                        className="font-bold text-center border-t border-b border-gray-500 text-[9.5px] sm:text-[10px]"
                      >
                        <td
                          colSpan={4}
                          className="border-x border-gray-500 p-1 text-center font-bold"
                        >
                          สรุปหมวดค่าแรงงานและอุปกรณ์
                        </td>
                        <td
                          className="border-r border-gray-500 p-1 text-center"
                        ></td>
                        <td
                          className="border-r border-gray-500 p-1 text-right font-bold"
                        >
                          {totalMaterial > 0 ? totalMaterial.toLocaleString('th-TH') : ''}
                        </td>
                        <td
                          className="border-r border-gray-500 p-1 text-center"
                        ></td>
                        <td
                          className="border-r border-gray-500 p-1 text-right font-bold"
                        >
                          {totalLabour > 0 ? totalLabour.toLocaleString('th-TH') : ''}
                        </td>
                        <td
                          className="border-r border-gray-500 p-1 text-right font-bold"
                        >
                          {subtotal.toLocaleString('th-TH')}
                        </td>
                      </tr>

                      {/* Remarks & Financial Totals (Customer-facing: no Overhead & Profit line) */}
                      <tr>
                        <td
                          colSpan={4}
                          rowSpan={summaryRowSpan}
                          className="border-x border-b border-gray-500 p-2 sm:p-2.5 align-top"
                        >
                          <div className="space-y-1 text-[9.5px] sm:text-[10px]">
                            <div className="font-bold">
                              หมายเหตุ : {activeRev?.notes || 'ระยะเวลาในการดำเนินงาน 30 วัน'}
                            </div>
                            <div className="font-bold mt-1.5">เงื่อนไขในการชำระเงิน</div>
                            <div className="text-black whitespace-pre-line">
                              {activeRev?.paymentTerms || '- เบิกหลังส่งมอบงาน เครดิต 30 วัน'}
                            </div>
                          </div>
                        </td>

                        <td
                          colSpan={4}
                          className="border-r border-b border-gray-500 p-1 pr-2 text-right font-semibold text-[9.5px] sm:text-[10px]"
                        >
                          ค่าใช้จ่ายทั้งหมด
                        </td>
                        <td className="border-r border-b border-gray-500 p-1 text-right font-semibold text-[9.5px] sm:text-[10px]">
                          {subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={4}
                          className="border-r border-b border-gray-500 p-1 pr-2 text-right font-semibold text-[9.5px] sm:text-[10px]"
                        >
                          ค่าดำเนินการและผลกำไร
                        </td>
                        <td className="border-r border-b border-gray-500 p-1 text-right font-semibold text-[9.5px] sm:text-[10px]">
                          {overheadAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={4}
                          className="border-r border-b border-gray-500 p-1 pr-2 text-right font-semibold text-[9.5px] sm:text-[10px]"
                        >
                          ราคารวมทั้งหมด
                        </td>
                        <td className="border-r border-b border-gray-500 p-1 text-right font-semibold text-[9.5px] sm:text-[10px]">
                          {totalBeforeVat.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={4}
                          className="border-r border-b border-gray-500 p-1 pr-2 text-right font-semibold text-[9.5px] sm:text-[10px]"
                        >
                          ภาษีมูลค่าเพิ่ม {vatRate}%
                        </td>
                        <td className="border-r border-b border-gray-500 p-1 text-right font-semibold text-[9.5px] sm:text-[10px]">
                          {vatAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={4}
                          className="border-r border-b border-gray-500 p-1 pr-2 text-right font-bold text-[9.5px] sm:text-[10px]"
                        >
                          รวมยอดเงินทั้งหมด
                        </td>
                        <td className="border-r border-b border-gray-500 p-1 text-right font-bold text-[10.5px] sm:text-[11px]">
                          {grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
              </div>

              {/* 3 Authentic Signature Boxes (strictly on the final BOQ page) */}
              {pageSlice.isLastPage && (
                <>
                  <div
                    className="border-x border-b border-gray-500 grid grid-cols-2 text-center text-[10px] sm:text-[10.5px] bg-white break-inside-avoid page-break-inside-avoid"
                    style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
                  >
                    {/* Left: customer confirmation */}
                    <div className="p-2 pb-2 border-r border-gray-500 flex flex-col justify-between min-h-[34mm]">
                      <div className="font-bold text-black">ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น</div>
                      <div className="flex flex-col items-center justify-end">
                        <div className="h-9 flex items-end justify-center mb-1">
                          {activeRev?.clientSignatureUrl ? (
                            <img
                              src={activeRev.clientSignatureUrl}
                              alt="Client Signature"
                              className="h-8 max-w-[150px] object-contain"
                            />
                          ) : null}
                        </div>
                        <div className="w-[70%] border-b border-dotted border-gray-500 mx-auto"></div>
                        <div className="h-4 text-[9.5px] text-black mt-0.5">
                          {activeRev?.clientSignerName ? `(${activeRev.clientSignerName})` : ''}
                        </div>
                        <div className="font-bold text-black">ผู้อนุมัติการสั่งซื้อ</div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-left pl-[18%]">
                        <span className="shrink-0 font-bold text-black">วันที่</span>
                        <span className="font-mono text-black">
                          {activeRev?.clientSignedDate
                            ? new Date(activeRev.clientSignedDate).toLocaleDateString('th-TH')
                            : ''}
                        </span>
                      </div>
                    </div>

                    {/* Right: authorized signature of the company */}
                    <div className="p-2 pb-2 flex flex-col justify-between min-h-[34mm]">
                      <div className="flex flex-col items-center justify-end flex-1">
                        <div className="h-10 flex items-end justify-center mb-0.5">
                          {activeRev?.approvedSignatureUrl ? (
                            <img
                              src={activeRev.approvedSignatureUrl}
                              alt="Signature"
                              className="h-10 max-w-[170px] object-contain"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : null}
                        </div>
                        <div className="w-[70%] border-b border-gray-500 mx-auto"></div>
                        <div className="h-4 text-[10px] text-black mt-0.5">
                          {activeRev?.approvedBy ? `( ${activeRev.approvedBy} )` : ''}
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold text-black">ผู้มีอำนาจลงนาม</div>
                        <div className="font-bold text-[9.5px] text-black mt-1.5">(AUTHORIZED SIGNATURE)</div>
                      </div>
                    </div>
                  </div>

                  {/* Attached Document Reference Note if exists */}
                  {activeRev?.attachmentName && (
                    <div className="mt-2 text-[10px] sm:text-[10.5px] text-slate-700 bg-blue-50 border border-blue-200 p-2 rounded-lg flex items-center justify-between print:bg-white print:border-none print:p-0 print:text-[9px]">
                      <div>
                        * เอกสารแนบอ้างอิงในระบบ: <strong>{activeRev.attachmentName}</strong>
                      </div>
                      {activeRev.attachmentUrl && (
                        <a
                          href={activeRev.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="no-print text-blue-700 font-bold hover:underline ml-2"
                        >
                          (คลิกดู/พิมพ์ไฟล์แนบต้นฉบับ ↗)
                        </a>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}

      {/* Photo Pages: Rendered per user-arranged page with auto-fit grid & optional captions */}
      {photoPages.map((photoPage, photoPageIdx) => {
        const pageNumber = boqPages.length + photoPageIdx + 1;
        const count = photoPage.photos.length;
        const gridClass = count <= 2 ? 'grid-cols-1' : 'grid-cols-2';
        const imgHeightClass =
          count === 1
            ? 'max-h-[195mm]'
            : count === 2
              ? 'max-h-[92mm]'
              : count === 3
                ? 'max-h-[82mm]'
                : count === 4
                  ? 'max-h-[86mm]'
                  : 'max-h-[58mm]';

        return (
          <div
            key={`photo-page-${photoPage.id || photoPageIdx}`}
            className="quotation-font print-sheet print-break-page w-full max-w-[210mm] mx-auto bg-white p-[8mm] sm:p-[10mm] shadow-xl border border-slate-300 print:shadow-none print:border-none print:p-[8mm] print:max-w-none print:w-full flex flex-col justify-start leading-normal text-black box-border"
          >
            {renderHeaderAndInfo(pageNumber)}

            <table className="w-full border-collapse border border-gray-500 text-[9.5px] sm:text-[10px] mb-3">
              {renderTableHeader()}
            </table>

            <div className={`flex-1 grid ${gridClass} gap-4 py-2 content-start items-start`}>
              {photoPage.photos.map((photo, pIdx) => {
                const isSpanFull = count === 3 && pIdx === 0;
                return (
                  <div
                    key={photo.id || pIdx}
                    className={`w-full flex flex-col items-center justify-center ${
                      isSpanFull ? 'col-span-2' : ''
                    }`}
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || `ภาพถ่ายประกอบที่ ${pIdx + 1}`}
                      className={`${imgHeightClass} max-w-full object-contain`}
                    />
                    {photo.caption && photo.caption.trim() !== '' && (
                      <div className="mt-1.5 text-[10.5px] sm:text-[11px] font-semibold text-black text-center whitespace-pre-line">
                        {photo.caption}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
