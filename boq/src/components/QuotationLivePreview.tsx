'use client';

import React from 'react';
import { paginateBoqCategories } from '@/lib/boqPagination';
import {
  parseBoqRowStyle,
  resolveCellStyle,
  type BoqColKey,
  type BoqRowStyle,
  type BoqTableStyle,
} from '@/lib/boqStyleUtils';
import { paginatePhotoConfig, type SitePhotoConfig } from '@/lib/photoUtils';

interface QuotationLivePreviewProps {
  company: {
    companyNameTh: string;
    address: string;
    email?: string | null;
    phone?: string | null;
    logoUrl?: string | null;
    signatureUrl?: string | null;
    approverName?: string | null;
  };
  documentNumber: string;
  revisionCode?: string;
  title: string;
  customerName: string;
  customerAddress: string;
  workingLocation: string;
  attnName: string;
  contactPerson: string;
  contactPhone: string;
  documentDate: string;
  categories: any[];
  totals: {
    materialTotal: number;
    laborTotal: number;
    annualSubtotal: number;
    subtotal: number;
    overheadAmount: number;
    totalBeforeVat: number;
    vatAmount: number;
    grandTotal: number;
  };
  contractYears: number;
  vatRate: number;
  showProfit?: boolean;
  notes?: string;
  paymentTerms?: string;
  revisionReason?: string;
  clientSignerName?: string;
  clientSignatureUrl?: string;
  clientSignedDate?: string;
  approvedBy?: string;
  approvedSignatureUrl?: string;
  tableStyle?: BoqTableStyle;
  photoConfig: SitePhotoConfig;
}

const formatParenApprover = (name?: string, companyApproverName?: string | null) => {
  const raw = (name || '').trim();
  const isPlaceholder =
    !raw ||
    raw === 'ผู้มีอำนาจลงนาม / AUTHORIZED SIGNATURE' ||
    raw === 'ผู้มีอำนาจลงนาม' ||
    raw === 'AUTHORIZED SIGNATURE';
  const resolved = isPlaceholder ? (companyApproverName || '').trim() || 'นายเด่นศักดิ์ พูลเพิ่ม' : raw;
  return resolved.startsWith('(') && resolved.endsWith(')') ? resolved : `(  ${resolved}  )`;
};

const formatCompanyHeaderAddress = (rawAddress: string) => {
  const cleaned = (rawAddress || '').replace(/^สำนักงานใหญ่\s+/, '').trim();
  if (!cleaned) return '';
  if (cleaned.includes('\n')) return cleaned;
  return cleaned
    .replace(/\s*ซอย\s*เลียบคลองสอง/, ' ซอย เลียบคลองสอง')
    .replace(/\s+(เขตคลองสามวา)/, '\n$1');
};

function getPrintCellStyle(rowStyle: BoqRowStyle | undefined, colKey: BoqColKey): React.CSSProperties {
  const resolved = resolveCellStyle(rowStyle, colKey);
  if (!resolved.backgroundColor && !resolved.color) return {};
  return resolved;
}

function TableColGroup() {
  return (
    <colgroup>
      <col style={{ width: '5.5%' }} />
      <col style={{ width: '38.5%' }} />
      <col style={{ width: '6.5%' }} />
      <col style={{ width: '6.5%' }} />
      <col style={{ width: '7.5%' }} />
      <col style={{ width: '8.2%' }} />
      <col style={{ width: '7.5%' }} />
      <col style={{ width: '8.2%' }} />
      <col style={{ width: '11.6%' }} />
    </colgroup>
  );
}

function TableHeader({ tableStyle }: { tableStyle?: BoqTableStyle }) {
  const headerBg = tableStyle?.headerBg || '#2F5597';
  const headerText = tableStyle?.headerText || '#FFFFFF';
  const style: React.CSSProperties = { backgroundColor: headerBg, color: headerText };
  return (
    <thead>
      <tr className="font-bold text-center text-[10.5px]" style={style}>
        <th rowSpan={2} className="border border-white/60 border-l-black border-t-black p-1 whitespace-nowrap" style={style}>ลำดับ</th>
        <th rowSpan={2} className="border border-white/60 border-t-black p-1 text-center whitespace-nowrap" style={style}>รายการ</th>
        <th rowSpan={2} className="border border-white/60 border-t-black p-1 text-center whitespace-nowrap" style={style}>หน่วย</th>
        <th rowSpan={2} className="border border-white/60 border-t-black p-1 text-center whitespace-nowrap" style={style}>จำนวน</th>
        <th colSpan={2} className="border border-white/60 border-t-black p-0.5 text-center whitespace-nowrap" style={style}>Material Charge</th>
        <th colSpan={2} className="border border-white/60 border-t-black p-0.5 text-center whitespace-nowrap" style={style}>Labour Charge</th>
        <th rowSpan={2} className="border border-white/60 border-r-black border-t-black p-1 text-center whitespace-nowrap" style={style}>Total</th>
      </tr>
      <tr className="font-bold text-center text-[10px]" style={style}>
        <th className="border border-white/60 border-b-black p-0.5 whitespace-nowrap" style={style}>Qty / Price</th>
        <th className="border border-white/60 border-b-black p-0.5 whitespace-nowrap" style={style}>Amount</th>
        <th className="border border-white/60 border-b-black p-0.5 whitespace-nowrap" style={style}>Qty/ Price</th>
        <th className="border border-white/60 border-b-black p-0.5 whitespace-nowrap" style={style}>Amount</th>
      </tr>
    </thead>
  );
}

export function QuotationLivePreview(props: QuotationLivePreviewProps) {
  const {
    company,
    documentNumber,
    revisionCode,
    title,
    customerName,
    customerAddress,
    workingLocation,
    attnName,
    contactPerson,
    contactPhone,
    documentDate,
    categories,
    totals,
    contractYears,
    vatRate,
    showProfit = true,
    notes,
    paymentTerms,
    revisionReason,
    clientSignerName,
    clientSignatureUrl,
    clientSignedDate,
    approvedBy,
    approvedSignatureUrl,
    tableStyle,
    photoConfig,
  } = props;

  const formattedDocDate = documentDate
    ? new Date(documentDate).toLocaleDateString('th-TH')
    : new Date().toLocaleDateString('th-TH');
  const displayAddress = formatCompanyHeaderAddress(company.address || '');
  const displayEmail =
    !company.email || company.email.toLowerCase() === 'phoemphoon.pp@gmail.com'
      ? 'Phoemphoon.pp@gmail.com'
      : company.email;
  const logoSrc =
    company.logoUrl && company.logoUrl !== '/logo.png' ? company.logoUrl : '/logo-icon.png';

  const hasRevisionNote = Boolean(
    revisionCode &&
      revisionCode !== 'Rev.00' &&
      revisionReason &&
      revisionReason !== 'Initial Document' &&
      revisionReason !== 'จัดทำเอกสารฉบับเริ่มต้น'
  );

  const boqPages = paginateBoqCategories(categories || [], {
    contractYears,
    showProfit,
    hasRevisionNote,
  });
  const photoPages = paginatePhotoConfig(photoConfig);

  const HeaderBlock = ({ pageInfo }: { pageInfo?: { current: number; total: number } }) => (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="bg-[#002060] text-white w-[62mm] h-[26mm] px-4 flex flex-col items-center justify-center text-center shrink-0">
          <div className="text-[31px] font-normal leading-none">QUOTATION</div>
          <div className="text-[22px] font-normal mt-1.5 leading-tight">ใบเสนอราคา</div>
        </div>
        <div className="relative w-[26mm] h-[21mm] shrink-0 flex items-center justify-center">
          <img src={logoSrc} alt="Permpoon Logo" className="max-w-full max-h-full object-contain" />
        </div>
        <div className="flex-1 min-w-0 text-left space-y-1 text-black">
          <h1 className="text-[18.5px] font-bold leading-tight">{company.companyNameTh}</h1>
          <p className="text-[11.5px] font-bold leading-[1.38] whitespace-pre-line">{displayAddress}</p>
          <p className="text-[11.5px] font-bold leading-tight">E-mail {displayEmail}</p>
        </div>
      </div>
      <div className="border-b border-[#595959] mt-[1.8mm] mb-[2.8mm]" />
      <div className="grid grid-cols-12 gap-4 text-[10.8px] mb-[3mm]">
        <div className="col-span-7 py-0.5 space-y-[2px] leading-[1.38]">
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">เรียน</span>
            <span className="font-bold text-black">{attnName || 'ผู้จัดการฝ่ายวิศวกรรม/ผู้เกี่ยวข้อง'}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">ลูกค้า</span>
            <span className="font-bold text-black">{customerName || '-'}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">ที่อยู่</span>
            <span className="font-bold text-black text-[10.2px]">{customerAddress || '-'}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">ชื่องาน</span>
            <span className="font-bold text-black">{title || '-'}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">สถานที่</span>
            <span className="font-bold text-black">{workingLocation || '-'}</span>
          </div>
        </div>
        <div className="col-span-5 border border-black px-3 py-1.5 flex flex-col justify-between min-h-[25mm]">
          <div className="space-y-[2px] leading-[1.35]">
            <div className="flex items-baseline gap-2">
              <span className="font-bold shrink-0 whitespace-nowrap w-[104px]">เลขที่ใบเสนอราคา :</span>
              <span className="font-bold text-black">
                {documentNumber || 'PP-69-xxx'}
                {revisionCode && revisionCode !== 'Rev.00' && (
                  <span className="ml-1 text-[9.5px] font-medium text-slate-700">({revisionCode})</span>
                )}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold shrink-0 whitespace-nowrap w-[52px]">วันที่ :</span>
              <span className="font-bold text-black">{formattedDocDate}</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="font-bold shrink-0 whitespace-nowrap">ผู้เสนอราคา</span>
              <span className="flex-1 border-b border-dashed border-black text-center font-normal text-black pb-[1px] min-h-[15px]">
                {contactPerson || ''}
              </span>
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-2">
            <div className="flex items-baseline gap-6">
              <span className="font-bold shrink-0">โทร.</span>
              <span className="font-normal text-black">{contactPhone || company.phone || '062-989-5256'}</span>
            </div>
            {pageInfo && pageInfo.total > 1 && (
              <span className="text-[9.5px] font-bold text-slate-700 shrink-0 whitespace-nowrap">
                หน้า {pageInfo.current} / {pageInfo.total}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="bg-slate-200/90 p-6 overflow-x-auto space-y-6">
      {boqPages.map((boqPage) => (
        <div
          key={`prev-boq-${boqPage.pageNumber}`}
          className="print-sheet print-sheet-a4 w-[210mm] mx-auto bg-white p-[8mm] shadow-xl h-[295mm] flex flex-col justify-start leading-normal text-black box-border"
        >
          <HeaderBlock
            pageInfo={boqPages.length > 1 ? { current: boqPage.pageNumber, total: boqPages.length } : undefined}
          />
          <div className="flex-1 flex flex-col min-h-0">
            <table className="w-full h-full border-collapse border border-black text-[10px] mb-0 table-fixed">
              <TableColGroup />
              <TableHeader tableStyle={tableStyle} />
              <tbody>
                <tr className="h-[2.4mm]">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <td key={idx} className={idx === 0 ? 'border-x border-black' : 'border-r border-black'} />
                  ))}
                </tr>
                {boqPage.rows.map((row) => {
                  const rowStyle = parseBoqRowStyle(row.styleJson);
                  const isCat = row.kind === 'category';
                  const pyClass = isCat ? 'py-[1px]' : 'py-0';
                  const textColorOverride =
                    rowStyle.cellStyles?.description?.text || rowStyle.rowText
                      ? { color: rowStyle.cellStyles?.description?.text || rowStyle.rowText }
                      : undefined;
                  return (
                    <tr key={row.key} className="align-top">
                      <td className={`border-x border-black px-1 ${pyClass} text-center align-top ${row.bold ? 'font-bold' : ''}`} style={getPrintCellStyle(rowStyle, 'items')}>
                        {row.itemNo}
                      </td>
                      <td className={`border-r border-black px-1.5 ${pyClass}`} style={getPrintCellStyle(rowStyle, 'description')}>
                        <div className={`text-black whitespace-pre-line leading-[1.3] ${row.bold ? 'font-bold' : 'font-normal'}`} style={textColorOverride}>
                          {row.description}
                        </div>
                      </td>
                      <td className={`border-r border-black px-1 ${pyClass} text-center font-bold`} style={getPrintCellStyle(rowStyle, 'unit')}>{row.unit}</td>
                      <td className={`border-r border-black px-1 ${pyClass} text-center tabular-nums font-bold`} style={getPrintCellStyle(rowStyle, 'quantity')}>{row.quantity}</td>
                      <td className={`border-r border-black px-1 ${pyClass} text-right tabular-nums font-bold`} style={getPrintCellStyle(rowStyle, 'materialPrice')}>{row.materialPrice}</td>
                      <td className={`border-r border-black px-1 ${pyClass} text-right tabular-nums font-bold`} style={getPrintCellStyle(rowStyle, 'materialAmount')}>{row.materialAmount}</td>
                      <td className={`border-r border-black px-1 ${pyClass} text-right tabular-nums font-bold`} style={getPrintCellStyle(rowStyle, 'laborPrice')}>{row.laborPrice}</td>
                      <td className={`border-r border-black px-1 ${pyClass} text-right tabular-nums font-bold`} style={getPrintCellStyle(rowStyle, 'laborAmount')}>{row.laborAmount}</td>
                      <td className={`border-r border-black px-1 ${pyClass} text-right tabular-nums font-bold`} style={getPrintCellStyle(rowStyle, 'total')}>{row.total}</td>
                    </tr>
                  );
                })}
                <tr className="h-full">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <td key={idx} className={idx === 0 ? 'border-x border-black' : 'border-r border-black'} />
                  ))}
                </tr>
                {boqPage.isLastPage && (
                  <tr className="border border-black font-bold text-[10px] bg-white">
                    <td colSpan={4} className="border border-black px-1 py-[3px] text-center font-bold">
                      สรุปหมวดค่าแรงงานและอุปกรณ์
                    </td>
                    <td className="border border-black px-1 py-[3px] text-center"></td>
                    <td className="border border-black px-1 py-[3px] text-right tabular-nums font-bold">
                      {totals.materialTotal > 0 ? totals.materialTotal.toLocaleString('th-TH') : '-'}
                    </td>
                    <td className="border border-black px-1 py-[3px] text-center"></td>
                    <td className="border border-black px-1 py-[3px] text-right tabular-nums font-bold">
                      {totals.laborTotal > 0 ? totals.laborTotal.toLocaleString('th-TH') : '-'}
                    </td>
                    <td className="border border-black px-1 py-[3px] text-right tabular-nums font-bold">
                      {totals.annualSubtotal.toLocaleString('th-TH')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {!boqPage.isLastPage && (
            <div className="text-right text-[9.5px] text-slate-600 pt-1 shrink-0">
              (มีต่อหน้า {boqPage.pageNumber + 1} / {boqPages.length})
            </div>
          )}
          {boqPage.isLastPage && (
            <div className="shrink-0">
              <div className="h-[2.8mm]" />
              <table className="w-full border-collapse border border-black text-[10px] mb-0 table-fixed">
                <TableColGroup />
                <tbody>
                  <tr>
                    <td colSpan={4} rowSpan={(showProfit ? 5 : 4) + (contractYears > 1 ? 2 : 0)} className="border border-black px-2 py-1.5 align-top">
                      <div className="space-y-0.5 text-[10px] leading-[1.35]">
                        <div className="font-bold">หมายเหตุ : {notes || 'ระยะเวลาในการดำเนินงาน 30 วัน'}</div>
                        <div className="font-bold pt-0.5">เงื่อนไขในการชำระเงิน</div>
                        <div className="text-black whitespace-pre-line font-bold leading-[1.35]">
                          {paymentTerms || '- เบิกหลังส่งมอบงาน เครดิต 30 วัน'}
                        </div>
                      </div>
                    </td>
                    {contractYears > 1 ? (
                      <>
                        <td colSpan={4} className="border border-black py-[2.5px] px-2 text-right font-bold">รวมราคา 1 ปี</td>
                        <td className="border border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                          {totals.annualSubtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </>
                    ) : (
                      <>
                        <td colSpan={4} className="border border-black py-[2.5px] px-2 text-right font-bold">ค่าใช้จ่ายทั้งหมด</td>
                        <td className="border border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                          {totals.subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </>
                    )}
                  </tr>
                  {contractYears > 1 && (
                    <>
                      <tr>
                        <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold">รวมเงิน {contractYears} ปี</td>
                        <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                          {totals.subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold">ค่าใช้จ่ายทั้งหมด</td>
                        <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                          {totals.subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </>
                  )}
                  {showProfit && (
                    <tr>
                      <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold">ค่าดำเนินการและผลกำไร</td>
                      <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                        {totals.overheadAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold">ราคารวมทั้งหมด</td>
                    <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                      {totals.totalBeforeVat.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold">ภาษีมูลค่าเพิ่ม {vatRate}%</td>
                    <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                      {totals.vatAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold">รวมยอดเงินทั้งหมด</td>
                    <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold whitespace-nowrap">
                      {totals.grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="h-[2.8mm]" />
              <div className="border border-black grid grid-cols-[53%_47%] text-center text-[10px] bg-white">
                <div className="px-4 py-1.5 border-r border-black flex flex-col justify-between min-h-[28.5mm]">
                  <div className="font-bold text-black">ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น</div>
                  <div className="my-auto pt-2 flex flex-col items-center justify-center">
                    {clientSignatureUrl ? (
                      <img src={clientSignatureUrl} alt="Client Signature" className="h-9 object-contain mb-1" />
                    ) : clientSignerName ? (
                      <div className="font-bold text-black text-[10.5px] mb-1">{clientSignerName}</div>
                    ) : null}
                    <div className="w-44 border-b border-dashed border-black mt-2.5"></div>
                    <div className="font-bold text-black mt-0.5">ผู้อนุมัติการสั่งซื้อ</div>
                  </div>
                  <div className="mt-0.5 flex items-end justify-start pl-14 gap-2 text-[10px]">
                    <span className="font-bold text-black">วันที่</span>
                    {clientSignedDate && <span className="tabular-nums font-normal">{new Date(clientSignedDate).toLocaleDateString('th-TH')}</span>}
                  </div>
                </div>
                <div className="px-4 py-1.5 flex flex-col justify-center min-h-[28.5mm]">
                  <div className="flex flex-col items-center justify-center">
                    <img
                      src={approvedSignatureUrl || company.signatureUrl || '/default-signature.png'}
                      alt="Signature"
                      className="h-[12.5mm] object-contain mb-[1px]"
                      onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                    />
                    <div className="font-normal text-black text-[10.5px]">{formatParenApprover(approvedBy, company.approverName)}</div>
                    <div className="font-bold text-black text-[10px] mt-0.5">ผู้มีอำนาจลงนาม</div>
                    <div className="font-bold text-black text-[9.5px] tracking-wide">(AUTHORIZED SIGNATURE)</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ))}

      {photoPages.map((photoPage, pageIdx) => {
        const perPage = photoPage.perPage || photoConfig.photosPerPage;
        const gridColsClass = perPage <= 2 ? 'grid-cols-1' : 'grid-cols-2';
        const imgHeightClass =
          perPage <= 1 ? 'max-h-[168mm]' : perPage === 2 ? 'max-h-[84mm]' : perPage <= 4 ? 'max-h-[68mm]' : 'max-h-[45mm]';
        return (
          <div
            key={`prev-photo-${photoPage.pageNumber}-${pageIdx}`}
            className="print-sheet print-sheet-a4 w-[210mm] mx-auto bg-white p-[8mm] shadow-xl h-[295mm] flex flex-col justify-start leading-normal text-black box-border"
          >
            <HeaderBlock pageInfo={{ current: pageIdx + 1, total: photoPages.length }} />
            <table className="w-full border-collapse border border-black text-[10px] mb-1.5 table-fixed shrink-0">
              <TableColGroup />
              <TableHeader tableStyle={tableStyle} />
            </table>
            <div className="text-center font-bold text-[12.5px] text-black mb-2 shrink-0">
              รูปภาพตัวอย่างประกอบหน้างานเบื้องต้น
              {photoPages.length > 1 && (
                <span className="text-[10.5px] font-normal text-slate-600 ml-2">(หน้าแนบ {pageIdx + 1}/{photoPages.length})</span>
              )}
            </div>
            <div className="space-y-3 flex-1 px-1 overflow-hidden">
              {photoPage.sections.map((sec, sIdx) => (
                <div key={sIdx} className="space-y-1.5">
                  {sec.title && <div className="font-bold text-[11px] text-black border-b border-slate-300 pb-0.5">{sec.title}</div>}
                  <div className={`grid ${gridColsClass} gap-3.5 items-start`}>
                    {sec.photos.map((photo, pIdx) => (
                      <div key={pIdx} className="w-full flex flex-col items-center">
                        <img src={photo.url} alt={photo.caption || `รูปที่ ${pIdx + 1}`} className={`w-full ${imgHeightClass} object-contain`} />
                        {photo.caption?.trim() && (
                          <div className="mt-1 text-center text-[10.5px] text-black font-medium whitespace-pre-line leading-snug px-1">
                            {photo.caption.trim()}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
