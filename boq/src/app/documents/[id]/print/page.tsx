'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Printer, ArrowLeft, FileText, ExternalLink, Download } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { parseSitePhotos } from '@/lib/photoUtils';

// Helper to strip duplicate leading numbering like "1. ", "1) ", "1- " so the Items column alone holds the number
const formatDescriptionTitle = (text: string) => {
  if (!text) return '';
  return text.replace(/^\s*\d+[\.\)\-\:\s]+\s*/, '').trim() || text.trim();
};

const formatParenApprover = (name: string) => {
  const clean = (name || '').trim() || 'นายเด่นศักดิ์ พูลเพิ่ม';
  return clean.startsWith('(') && clean.endsWith(')') ? clean : `(  ${clean}  )`;
};

function QuotationHeaderBlock({
  company,
  document,
  activeRev,
  formattedDocDate,
}: {
  company: any;
  document: any;
  activeRev: any;
  formattedDocDate: string;
}) {
  const logoSrc =
    company.logoUrl && company.logoUrl !== '/logo.png' ? company.logoUrl : '/logo-icon.png';
  const proposerName =
    activeRev?.preparedBy || activeRev?.contactPerson || document.contactPerson || '';
  const contactTel =
    activeRev?.contactPhone ||
    document.contactPhone ||
    (company.phone?.includes(',') ? company.phone.split(',')[0].trim() : company.phone) ||
    '062-989-5256';
  const attnText =
    activeRev?.attnName || document.attnName || 'ผู้จัดการฝ่ายวิศวกรรม/ผู้เกี่ยวข้อง';

  return (
    <>
      {/* Top Banner: Navy QUOTATION Box | PP Logo | Company Info */}
      <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-slate-500 mb-2.5">
        <div
          className="bg-[#002060] text-white px-6 py-3.5 text-center shrink-0 min-w-[205px]"
          style={{
            backgroundColor: '#002060',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
          }}
        >
          <div className="text-[25px] font-bold tracking-wider leading-tight">QUOTATION</div>
          <div className="text-[17px] font-semibold mt-0.5 leading-snug">ใบเสนอราคา</div>
        </div>

        <div className="relative w-24 h-20 shrink-0 flex items-center justify-center">
          <img
            src={logoSrc}
            alt="Permpoon Logo"
            className="max-w-full max-h-full object-contain"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        </div>

        <div className="flex-1 min-w-0 text-left space-y-0.5 text-black">
          <h1 className="text-[18px] font-bold leading-snug">{company.companyNameTh}</h1>
          <p className="text-[12.5px] font-semibold leading-snug">{company.address}</p>
          <p className="text-[12.5px] font-semibold leading-snug">
            E-mail {company.email || 'Phoemphoon.pp@gmail.com'}
          </p>
        </div>
      </div>

      {/* Customer (Borderless Left) & Document Meta (Bordered Right) */}
      <div className="grid grid-cols-12 gap-4 text-[12.5px] mb-2.5">
        <div className="col-span-7 py-1 space-y-1">
          <div className="flex items-start gap-2">
            <span className="font-bold w-14 shrink-0">เรียน</span>
            <span className="font-semibold text-black">{attnText}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-14 shrink-0">ลูกค้า</span>
            <span className="font-semibold text-black">
              {document.customerName || document.customer?.name || '-'}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-14 shrink-0">ที่อยู่</span>
            <span className="text-black">
              {document.customerAddress || document.customer?.address || '-'}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-14 shrink-0">ชื่องาน</span>
            <span className="font-semibold text-black">{document.title}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-14 shrink-0">สถานที่</span>
            <span className="text-black">
              {document.workingLocation || document.location?.name || '-'}
            </span>
          </div>
        </div>

        <div className="col-span-5 border border-black px-3 py-2 flex flex-col justify-between space-y-1">
          <div className="flex items-baseline gap-2">
            <span className="font-bold shrink-0">เลขที่ใบเสนอราคา :</span>
            <span className="font-bold font-mono text-black">
              {document.documentNumber}
              {activeRev?.revisionCode && activeRev.revisionCode !== 'Rev.00' && (
                <span className="ml-1 text-[9.5px] font-semibold text-slate-700">
                  ({activeRev.revisionCode})
                </span>
              )}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-bold shrink-0">วันที่ :</span>
            <span className="font-semibold text-black">{formattedDocDate}</span>
          </div>
          <div className="flex items-end gap-2 pt-0.5">
            <span className="font-bold shrink-0">ผู้เสนอราคา</span>
            <span className="flex-1 border-b border-dashed border-black text-center font-semibold text-black pb-0.5 min-h-[16px]">
              {proposerName}
            </span>
          </div>
          <div className="flex items-baseline gap-2 pt-1">
            <span className="font-bold shrink-0">โทร.</span>
            <span className="font-semibold text-black">{contactTel}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function QuotationTableHeader() {
  const headerCellStyle = {
    backgroundColor: '#2F5597',
    WebkitPrintColorAdjust: 'exact' as const,
    printColorAdjust: 'exact' as const,
  };
  return (
    <thead>
      <tr className="bg-[#2F5597] text-white font-bold text-center" style={headerCellStyle}>
        <th
          rowSpan={2}
          className="border border-white/80 border-l-black border-t-black p-1 w-9 bg-[#2F5597]"
          style={headerCellStyle}
        >
          ลำดับ
        </th>
        <th
          rowSpan={2}
          className="border border-white/80 border-t-black p-1 text-center bg-[#2F5597]"
          style={headerCellStyle}
        >
          รายการ
        </th>
        <th
          rowSpan={2}
          className="border border-white/80 border-t-black p-1 w-11 text-center bg-[#2F5597]"
          style={headerCellStyle}
        >
          หน่วย
        </th>
        <th
          rowSpan={2}
          className="border border-white/80 border-t-black p-1 w-13 text-center bg-[#2F5597]"
          style={headerCellStyle}
        >
          จำนวน
        </th>
        <th
          colSpan={2}
          className="border border-white/80 border-t-black p-1 text-center bg-[#2F5597]"
          style={headerCellStyle}
        >
          Material Charge
        </th>
        <th
          colSpan={2}
          className="border border-white/80 border-t-black p-1 text-center bg-[#2F5597]"
          style={headerCellStyle}
        >
          Labour Charge
        </th>
        <th
          rowSpan={2}
          className="border border-white/80 border-r-black border-t-black p-1 w-18 text-center bg-[#2F5597]"
          style={headerCellStyle}
        >
          Total
        </th>
      </tr>
      <tr
        className="bg-[#2F5597] text-white font-bold text-center text-[9.5px]"
        style={headerCellStyle}
      >
        <th className="border border-white/80 border-b-black p-1 w-14 bg-[#2F5597]" style={headerCellStyle}>
          Qty / Price
        </th>
        <th className="border border-white/80 border-b-black p-1 w-16 bg-[#2F5597]" style={headerCellStyle}>
          Amount
        </th>
        <th className="border border-white/80 border-b-black p-1 w-14 bg-[#2F5597]" style={headerCellStyle}>
          Qty/ Price
        </th>
        <th className="border border-white/80 border-b-black p-1 w-16 bg-[#2F5597]" style={headerCellStyle}>
          Amount
        </th>
      </tr>
    </thead>
  );
}

function DocumentPrintContent() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const searchParams = useSearchParams();
  const revId = searchParams.get('revId');
  const viewParam = searchParams.get('view');

  const [document, setDocument] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [fetching, setFetching] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [printView, setPrintView] = useState<'attachment' | 'form'>('form');

  useEffect(() => {
    Promise.all([
      fetch(`/api/documents/${id}`).then(async (r) => ({ status: r.status, data: await r.json() })),
      fetch('/api/settings').then(async (r) => ({ status: r.status, data: await r.json() })),
    ])
      .then(([docRes, settsRes]) => {
        if (docRes.status === 401 || settsRes.status === 401) {
          setUnauthorized(true);
          router.replace('/login');
          return;
        }
        const doc = docRes.data?.document;
        setDocument(doc);
        setSettings(settsRes.data?.settings);

        if (doc) {
          let rev = doc.revisions?.[0];
          if (revId && doc.revisions) {
            const matched = doc.revisions.find((r: any) => r.id === revId);
            if (matched) rev = matched;
          }
          const hasAtt = Boolean(rev?.attachmentUrl);
          if (viewParam === 'form') {
            setPrintView('form');
          } else if (hasAtt) {
            setPrintView('attachment');
          } else {
            setPrintView('form');
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load document for print:', err);
      })
      .finally(() => setFetching(false));
  }, [id, revId, viewParam]);

  useEffect(() => {
    // Ensure parent <main> element background stays slate-200 so scrolling remains uniform
    const mainEl = window.document.querySelector('main');
    if (mainEl) {
      const prevBg = mainEl.style.backgroundColor;
      mainEl.style.backgroundColor = '#e2e8f0';
      return () => {
        mainEl.style.backgroundColor = prevBg;
      };
    }
  }, []);

  if (fetching) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-12 text-center text-slate-500">
        <div className="space-y-3">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium">กำลังเตรียมเอกสาร PDF...</p>
        </div>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-center text-slate-600">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-slate-800">กรุณาเข้าสู่ระบบก่อนเปิดดูเอกสาร</h3>
          <p className="text-xs text-slate-500">กำลังนำทางไปยังหน้าเข้าสู่ระบบ...</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            ไปหน้าเข้าสู่ระบบ
          </Link>
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-center text-slate-600">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-slate-800">ไม่พบเอกสารนี้ในระบบ</h3>
          <p className="text-xs text-slate-500">
            เอกสารอาจถูกลบไปแล้ว หรือรหัสเอกสารไม่ถูกต้อง
          </p>
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับไปหน้ารายการเอกสาร
          </Link>
        </div>
      </div>
    );
  }

  let activeRev = document.revisions?.[0];
  if (revId && document.revisions) {
    const matched = document.revisions.find((r: any) => r.id === revId);
    if (matched) activeRev = matched;
  }

  const showCosts = !document.financialsHidden && Object.prototype.hasOwnProperty.call(activeRev || {}, 'grandTotal');
  const showProfit = !document.profitHidden && Object.prototype.hasOwnProperty.call(activeRev || {}, 'overheadAmount');
  if (!showCosts) {
    return (
      <div className="min-h-screen bg-white p-8 text-slate-900">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex items-center justify-between print:hidden">
            <Link href={`/documents/${document.id}`} className="inline-flex items-center gap-2 text-sm text-blue-700">
              <ArrowLeft className="h-4 w-4" /> กลับไปยังเอกสาร
            </Link>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white">
              <Printer className="h-4 w-4" /> พิมพ์รายการ BOQ
            </button>
          </div>
          <h1 className="text-xl font-bold">{document.documentNumber} — {document.title}</h1>
          <p className="mt-1 text-sm text-slate-600">รายการ BOQ · {activeRev?.revisionCode || 'Rev.00'}</p>
          <table className="mt-6 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-slate-700 text-left">
                <th className="p-2">รายการ</th>
                <th className="p-2">รายละเอียด</th>
                <th className="p-2 text-center">หน่วย</th>
                <th className="p-2 text-right">จำนวน</th>
              </tr>
            </thead>
            <tbody>
              {(activeRev?.categories || []).flatMap((category: any) =>
                (category.items || []).map((item: any) => (
                  <tr key={item.id} className="border-b border-slate-300">
                    <td className="p-2">{category.name || '-'}</td>
                    <td className="p-2 whitespace-pre-wrap">{item.description || item.specification || '-'}</td>
                    <td className="p-2 text-center">{item.unit || '-'}</td>
                    <td className="p-2 text-right">{item.quantity ?? '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const company = settings || {
    companyNameTh: 'บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด',
    companyNameEn: 'PERMPOON CONSTRUCTION CO.,LTD.',
    address: 'สำนักงานใหญ่ เลขที่ 19/57 ซอยเลียบคลองสอง 27 แขวงสามวาตะวันตก เขตคลองสามวา กรุงเทพมหานคร 10510',
    phone: '062-989-5256',
    email: 'phoemphoon.pp@gmail.com',
  };

  // Calculate material sum, labour sum, and totals
  let totalMaterial = 0;
  let totalLabour = 0;
  let totalCombined = 0;

  (activeRev?.categories || []).forEach((cat: any) => {
    (cat.items || []).forEach((it: any) => {
      const q = Number(it.quantity) || 0;
      const mPrice = Number(it.materialPrice) || 0;
      const lPrice = Number(it.laborPrice) || 0;
      const mAmt = it.materialAmount !== undefined && it.materialAmount !== null
        ? Number(it.materialAmount)
        : q * mPrice;
      const lAmt = it.laborAmount !== undefined && it.laborAmount !== null
        ? Number(it.laborAmount)
        : q * lPrice;

      totalMaterial += mAmt;
      totalLabour += lAmt;
      totalCombined += (mAmt + lAmt > 0 ? (mAmt + lAmt) : (Number(it.amount) || 0));
    });
  });

  const subtotal = totalCombined > 0 ? totalCombined : (activeRev?.subtotal || 0);
  const overheadRate = activeRev?.overheadRate !== undefined ? Number(activeRev.overheadRate) : 10.0;
  const overheadAmount = !showProfit ? 0 : activeRev?.overheadAmount !== undefined && activeRev?.overheadAmount > 0
    ? Number(activeRev.overheadAmount)
    : Math.round((subtotal * overheadRate) / 100 * 100) / 100;
  const totalBeforeVat = activeRev?.totalBeforeVat || (subtotal + overheadAmount);
  const vatRate = Number(activeRev?.vatRate) || 7.0;
  const vatAmount = activeRev?.vatAmount || Math.round((totalBeforeVat * vatRate) / 100 * 100) / 100;
  const grandTotal = activeRev?.grandTotal || (totalBeforeVat + vatAmount);

  const formattedDocDate = activeRev?.documentDate
    ? new Date(activeRev.documentDate).toLocaleDateString('th-TH')
    : new Date().toLocaleDateString('th-TH');

  const hasAttachment = Boolean(activeRev?.attachmentUrl);
  const isPdf = Boolean(
    activeRev?.attachmentName?.toLowerCase().endsWith('.pdf') ||
    activeRev?.attachmentUrl?.toLowerCase().includes('.pdf')
  );
  const isImage = Boolean(
    /\.(jpg|jpeg|png|webp|svg)$/i.test(activeRev?.attachmentName || activeRev?.attachmentUrl || '')
  );

  const photos = parseSitePhotos(activeRev?.sitePhotoUrl);
  const photoPages: string[][] = [];
  for (let i = 0; i < photos.length; i += 2) {
    photoPages.push(photos.slice(i, i + 2));
  }

  let effectiveItemLines = 0;
  (activeRev?.categories || []).forEach((cat: any) => {
    const items = cat.items || [];
    if (items.length > 0) {
      items.forEach((it: any) => {
        effectiveItemLines += 1;
        if (it.specification) {
          const specLines = it.specification.split('\n').filter(Boolean).length;
          effectiveItemLines += specLines * 0.6;
        }
      });
    } else {
      effectiveItemLines += 1;
    }
  });

  // Calculate dynamic spacer height so vertical lines run straight down to the bottom while fitting on 1 A4 page
  const spacerHeight = Math.max(12, Math.round(98 - effectiveItemLines * 7.5));

  return (
    <div className="w-full flex-1 shrink-0 min-h-screen bg-slate-200 py-6 print:p-0 print:bg-white text-black font-sans text-[11px]">
      {/* Top action bar (hidden during print) */}
      <div className="no-print max-w-[210mm] lg:max-w-5xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-300 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href={`/documents/${id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            กลับ
          </Link>
          <span className="text-xs text-slate-600">
            เอกสาร: <strong>{document.documentNumber}</strong> ({activeRev?.revisionCode})
          </span>
        </div>

        {/* View Switcher Tabs (If attachment exists) */}
        {hasAttachment && (
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setPrintView('attachment')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                printView === 'attachment'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>📄 ไฟล์แนบต้นฉบับ ({activeRev?.attachmentName ? (activeRev.attachmentName.length > 15 ? activeRev.attachmentName.slice(0, 13) + '...' : activeRev.attachmentName) : 'PDF'})</span>
            </button>
            <button
              onClick={() => setPrintView('form')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                printView === 'form'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>📋 แบบฟอร์มใบเสนอราคา (ระบบ)</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {hasAttachment && printView === 'attachment' ? (
            <>
              <a
                href={activeRev.attachmentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition"
              >
                <Printer className="w-4 h-4" />
                <span>เปิดพิมพ์ไฟล์ต้นฉบับเต็มจอ (Print PDF)</span>
              </a>
              <a
                href={activeRev.attachmentUrl}
                download={activeRev.attachmentName}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ดาวน์โหลด</span>
              </a>
            </>
          ) : (
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition"
            >
              <Printer className="w-4 h-4" />
              พิมพ์ / บันทึกเป็น PDF (Print to PDF)
            </button>
          )}
        </div>
      </div>

      {/* Attachment View */}
      {hasAttachment && printView === 'attachment' && (
        <div className="max-w-[210mm] lg:max-w-5xl mx-auto space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">{activeRev.attachmentName}</h3>
                <p className="text-xs text-slate-500">เอกสารแนบต้นฉบับสัญญา / BOQ เดิมที่แนบไว้กับโครงการนี้</p>
              </div>
            </div>
            <a
              href={activeRev.attachmentUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
            >
              <ExternalLink className="w-4 h-4" />
              เปิดหน้าต่างใหม่เพื่อสั่งพิมพ์ (Print)
            </a>
          </div>

          {isPdf ? (
            <div className="bg-white rounded-xl border border-slate-300 shadow-xl overflow-hidden">
              <iframe
                src={activeRev.attachmentUrl}
                className="w-full h-[85vh] border-0"
                title="Attached Document Preview"
              />
            </div>
          ) : isImage ? (
            <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xl flex justify-center">
              <img
                src={activeRev.attachmentUrl}
                alt="Attached Document"
                className="max-w-full h-auto rounded-lg"
              />
            </div>
          ) : (
            <div className="bg-white p-10 rounded-xl border border-slate-300 shadow-xl text-center space-y-4">
              <FileText className="w-14 h-14 text-blue-600 mx-auto" />
              <h4 className="font-bold text-base text-slate-800">{activeRev.attachmentName}</h4>
              <p className="text-xs text-slate-500">ไฟล์แนบเป็นไฟล์เอกสารสำนักงาน (Excel / Word)</p>
              <a
                href={activeRev.attachmentUrl}
                download={activeRev.attachmentName}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition"
              >
                <Download className="w-4 h-4" />
                ดาวน์โหลดไฟล์ต้นฉบับ
              </a>
            </div>
          )}
        </div>
      )}

      {/* Form View (System Generated Quotation Sheet) */}
      {(!hasAttachment || printView === 'form') && (
      <div className="print-sheet max-w-[210mm] mx-auto bg-white p-[12mm] shadow-2xl print:shadow-none print:p-[10mm] print:max-w-none print:w-full min-h-[297mm] flex flex-col justify-start leading-normal text-black box-border">
        {/* Main Quotation Container */}
        <div className="flex-1 flex flex-col">
          <QuotationHeaderBlock
            company={company}
            document={document}
            activeRev={activeRev}
            formattedDocDate={formattedDocDate}
          />

          {/* Table of BOQ Items */}
          <table className="w-full border-collapse border border-black text-[12px] mb-0">
            <QuotationTableHeader />
            <tbody>
              {(activeRev?.categories || []).map((cat: any, cIdx: number) => {
                const items = cat.items || [];
                const isSingleItemCategory =
                  items.length === 1 &&
                  (cat.name.trim() === items[0].description?.trim() ||
                    items[0].description?.trim().includes(cat.name.trim()) ||
                    cat.name.trim().includes(items[0].description?.trim()) ||
                    formatDescriptionTitle(cat.name) === formatDescriptionTitle(items[0].description) ||
                    !items[0].description?.trim());

                if (isSingleItemCategory) {
                  const it = items[0];
                  const q = Number(it.quantity) || 0;
                  const mPrice = Number(it.materialPrice) || 0;
                  const lPrice = Number(it.laborPrice) || 0;
                  const mAmt =
                    it.materialAmount !== undefined && it.materialAmount !== null
                      ? Number(it.materialAmount)
                      : q * mPrice;
                  const lAmt =
                    it.laborAmount !== undefined && it.laborAmount !== null
                      ? Number(it.laborAmount)
                      : q * lPrice;
                  const rowTotal = mAmt + lAmt > 0 ? mAmt + lAmt : Number(it.amount) || 0;

                  return (
                    <tr key={cat.id || cIdx} className="align-top">
                      <td className="border-x border-black px-1 py-1 text-center font-mono align-top">
                        {cIdx + 1}
                      </td>
                      <td className="border-r border-black px-1.5 py-1">
                        <div className="font-semibold text-black whitespace-pre-line">
                          {formatDescriptionTitle(cat.name || it.description)}
                        </div>
                        {it.specification && (
                          <div className="text-black whitespace-pre-line pl-1.5 text-[11.5px] leading-snug">
                            {it.specification}
                          </div>
                        )}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-center font-medium">
                        {it.unit || 'JOB'}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-center font-mono font-semibold">
                        {(q || 1).toLocaleString('th-TH')}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-right font-mono font-semibold">
                        {mPrice > 0 ? mPrice.toLocaleString('th-TH') : '-'}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-right font-mono font-semibold">
                        {mAmt > 0 ? mAmt.toLocaleString('th-TH') : '-'}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-right font-mono font-semibold">
                        {lPrice > 0 ? lPrice.toLocaleString('th-TH') : '-'}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-right font-mono font-semibold">
                        {lAmt > 0 ? lAmt.toLocaleString('th-TH') : '-'}
                      </td>
                      <td className="border-r border-black px-1 py-1 text-right font-mono font-bold">
                        {rowTotal > 0 ? rowTotal.toLocaleString('th-TH') : '-'}
                      </td>
                    </tr>
                  );
                }

                return (
                  <React.Fragment key={cat.id || cIdx}>
                    {/* Category Header Row */}
                    <tr className="font-semibold align-top">
                      <td className="border-x border-black px-1 py-1 text-center font-mono">
                        {cIdx + 1}
                      </td>
                      <td className="border-r border-black px-1.5 py-1 font-semibold text-black align-top">
                        {formatDescriptionTitle(cat.name)}
                      </td>
                      <td className="border-r border-black px-1 py-1"></td>
                      <td className="border-r border-black px-1 py-1"></td>
                      <td className="border-r border-black px-1 py-1"></td>
                      <td className="border-r border-black px-1 py-1"></td>
                      <td className="border-r border-black px-1 py-1"></td>
                      <td className="border-r border-black px-1 py-1"></td>
                      <td className="border-r border-black px-1 py-1"></td>
                    </tr>

                    {/* Items Rows */}
                    {items.map((it: any) => {
                      const q = Number(it.quantity) || 0;
                      const mPrice = Number(it.materialPrice) || 0;
                      const lPrice = Number(it.laborPrice) || 0;
                      const mAmt =
                        it.materialAmount !== undefined && it.materialAmount !== null
                          ? Number(it.materialAmount)
                          : q * mPrice;
                      const lAmt =
                        it.laborAmount !== undefined && it.laborAmount !== null
                          ? Number(it.laborAmount)
                          : q * lPrice;
                      const rowTotal = mAmt + lAmt > 0 ? mAmt + lAmt : Number(it.amount) || 0;

                      const rawSubDesc = (it.description || '').trim();
                      const isSelfSub =
                        rawSubDesc === (cat.name || '').trim() ||
                        formatDescriptionTitle(rawSubDesc) === formatDescriptionTitle(cat.name || '');
                      const formattedSubDesc =
                        isSelfSub || !rawSubDesc
                          ? rawSubDesc
                          : rawSubDesc.startsWith('-') || rawSubDesc.startsWith('•')
                          ? rawSubDesc
                          : `- ${rawSubDesc}`;

                      return (
                        <tr key={it.id} className="align-top">
                          <td className="border-x border-black px-1 py-0.5 text-center font-mono text-slate-500"></td>
                          <td className="border-r border-black px-1.5 py-0.5">
                            <div className={`text-black whitespace-pre-line ${isSelfSub ? 'font-semibold' : 'font-normal pl-1'}`}>
                              {formattedSubDesc}
                            </div>
                            {it.specification && (
                              <div className="text-black whitespace-pre-line pl-2 text-[11.5px] leading-snug">
                                {it.specification}
                              </div>
                            )}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-center font-medium">
                            {it.unit || 'JOB'}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-center font-mono font-semibold">
                            {(q || 1).toLocaleString('th-TH')}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-right font-mono font-semibold">
                            {mPrice > 0 ? mPrice.toLocaleString('th-TH') : '-'}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-right font-mono font-semibold">
                            {mAmt > 0 ? mAmt.toLocaleString('th-TH') : '-'}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-right font-mono font-semibold">
                            {lPrice > 0 ? lPrice.toLocaleString('th-TH') : '-'}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-right font-mono font-semibold">
                            {lAmt > 0 ? lAmt.toLocaleString('th-TH') : '-'}
                          </td>
                          <td className="border-r border-black px-1 py-0.5 text-right font-mono font-bold">
                            {rowTotal > 0 ? rowTotal.toLocaleString('th-TH') : '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}

              {/* Vertical spacer row extending column borders cleanly down to summary row */}
              <tr style={{ height: `${spacerHeight}mm` }}>
                <td className="border-x border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
                <td className="border-r border-black"></td>
              </tr>

              {/* Summary Row for Material and Labour */}
              <tr className="border border-black font-bold text-[12px] bg-white">
                <td colSpan={4} className="border border-black p-1.5 text-center font-bold">
                  สรุปหมวดค่าแรงงานและอุปกรณ์
                </td>
                <td className="border border-black p-1.5 text-center"></td>
                <td className="border border-black p-1.5 text-right font-mono">
                  {totalMaterial > 0 ? totalMaterial.toLocaleString('th-TH') : '-'}
                </td>
                <td className="border border-black p-1.5 text-center"></td>
                <td className="border border-black p-1.5 text-right font-mono">
                  {totalLabour > 0 ? totalLabour.toLocaleString('th-TH') : '-'}
                </td>
                <td className="border border-black p-1.5 text-right font-mono font-bold">
                  {subtotal.toLocaleString('th-TH')}
                </td>
              </tr>

              {/* Remarks & Financial Totals Rows */}
              <tr>
                <td colSpan={4} rowSpan={showProfit ? 5 : 4} className="border-x border-b border-black p-2.5 align-top">
                  <div className="space-y-1 text-[12px]">
                    <div className="font-semibold">
                      หมายเหตุ : {activeRev?.notes || 'ระยะเวลาในการดำเนินงาน 30 วัน'}
                    </div>
                    {activeRev?.revisionReason && activeRev.revisionCode !== 'Rev.00' && activeRev.revisionReason !== 'Initial Document' && (
                      <div className="text-[11px] text-slate-800 font-semibold bg-slate-100 border border-slate-300 p-1 rounded mt-1">
                        หมายเหตุ Revision ({activeRev.revisionCode || 'Rev'}): {activeRev.revisionReason}
                      </div>
                    )}
                    <div className="font-semibold mt-1.5">เงื่อนไขในการชำระเงิน</div>
                    <div className="text-black whitespace-pre-line font-semibold leading-relaxed">
                      {activeRev?.paymentTerms || '- เบิกหลังส่งมอบงาน เครดิต 30 วัน'}
                    </div>
                  </div>
                </td>

                {/* Row 1: ค่าใช้จ่ายทั้งหมด */}
                <td colSpan={4} className="border-r border-b border-black p-1 px-2 text-right font-bold text-[12px]">
                  ค่าใช้จ่ายทั้งหมด
                </td>
                <td className="border-r border-b border-black p-1 px-1.5 text-right font-mono font-bold text-[12px]">
                  {subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>

              {/* Row 2: ค่าดำเนินการและผลกำไร (Admin & Accounting) */}
              {showProfit && (
              <tr>
                <td colSpan={4} className="border-r border-b border-black p-1 px-2 text-right font-bold text-[12px]">
                  ค่าดำเนินการและผลกำไร
                </td>
                <td className="border-r border-b border-black p-1 px-1.5 text-right font-mono font-bold text-[12px]">
                  {overheadAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
              )}

              {/* Row 3: ราคารวมทั้งหมด */}
              <tr>
                <td colSpan={4} className="border-r border-b border-black p-1 px-2 text-right font-bold text-[12px]">
                  ราคารวมทั้งหมด
                </td>
                <td className="border-r border-b border-black p-1 px-1.5 text-right font-mono font-bold text-[12px]">
                  {totalBeforeVat.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>

              {/* Row 4: ภาษีมูลค่าเพิ่ม 7% */}
              <tr>
                <td colSpan={4} className="border-r border-b border-black p-1 px-2 text-right font-bold text-[12px]">
                  ภาษีมูลค่าเพิ่ม {vatRate}%
                </td>
                <td className="border-r border-b border-black p-1 px-1.5 text-right font-mono font-bold text-[12px]">
                  {vatAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>

              {/* Row 5: รวมยอดเงินทั้งหมด */}
              <tr>
                <td colSpan={4} className="border-r border-b border-black p-1 px-2 text-right font-bold text-[12px]">
                  รวมยอดเงินทั้งหมด
                </td>
                <td className="border-r border-b border-black p-1 px-1.5 text-right font-mono font-bold text-[12.5px]">
                  {grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Signature Box (2 Columns matching Permpoon Quotation) */}
          <div className="border-x border-b border-black grid grid-cols-2 text-center text-[12.5px] bg-white">
            {/* Left Col: ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น */}
            <div className="px-4 py-2.5 border-r border-black flex flex-col justify-between min-h-[34mm]">
              <div className="font-semibold text-black">ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น</div>
              <div className="my-auto pt-3 flex flex-col items-center justify-center">
                {activeRev?.clientSignatureUrl ? (
                  <img
                    src={activeRev.clientSignatureUrl}
                    alt="Client Signature"
                    className="h-9 object-contain mb-1"
                  />
                ) : activeRev?.clientSignerName ? (
                  <div className="font-semibold text-black text-[12.5px] mb-1">
                    {activeRev.clientSignerName}
                  </div>
                ) : null}
                <div className="w-48 border-b border-dashed border-black mt-2"></div>
                <div className="font-bold text-black mt-1">ผู้อนุมัติการสั่งซื้อ</div>
              </div>
              <div className="mt-1 flex items-end justify-start pl-6 gap-1.5 text-[12px]">
                <span className="font-semibold text-black">วันที่</span>
                <span className="inline-block min-w-[90px] border-b border-dotted border-black text-center font-mono text-[12px]">
                  {activeRev?.clientSignedDate
                    ? new Date(activeRev.clientSignedDate).toLocaleDateString('th-TH')
                    : ''}
                </span>
              </div>
            </div>

            {/* Right Col: ผู้มีอำนาจลงนาม (AUTHORIZED SIGNATURE) */}
            <div className="px-4 py-2.5 flex flex-col justify-between min-h-[34mm]">
              <div className="my-auto flex flex-col items-center justify-center">
                {activeRev?.approvedSignatureUrl || company.signatureUrl ? (
                  <img
                    src={activeRev?.approvedSignatureUrl || company.signatureUrl}
                    alt="Signature"
                    className="h-11 object-contain mb-1"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="h-11"></div>
                )}
                <div className="font-semibold text-black text-[12.5px]">
                  {formatParenApprover(activeRev?.approvedBy || company.approverName)}
                </div>
                <div className="font-bold text-black text-[12.5px] mt-0.5">ผู้มีอำนาจลงนาม</div>
                <div className="font-bold text-black text-[11.5px] tracking-wide mt-0.5">
                  (AUTHORIZED SIGNATURE)
                </div>
              </div>
            </div>
          </div>

          {/* Attached Document Reference Note if exists */}
          {activeRev?.attachmentName && (
            <div className="mt-2 text-[10.5px] text-slate-700 bg-blue-50 border border-blue-200 p-2 rounded-lg flex items-center justify-between print:bg-white print:border-none print:p-0 print:text-[9px]">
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

        </div>
      </div>
      )}

      {/* Photo Pages: Rendered 2 photos side-by-side per page matching PP260013 Page 2 */}
      {(!hasAttachment || printView === 'form') &&
        photoPages.map((pagePhotos, pageIdx) => (
          <div
            key={`photo-page-${pageIdx}`}
            className="print-sheet print-break-page max-w-[210mm] mx-auto bg-white p-[12mm] shadow-2xl print:shadow-none print:p-[10mm] print:max-w-none print:w-full min-h-[297mm] flex flex-col justify-start leading-normal text-black box-border mt-6 print:mt-0"
          >
            <QuotationHeaderBlock
              company={company}
              document={document}
              activeRev={activeRev}
              formattedDocDate={formattedDocDate}
            />

            <table className="w-full border-collapse border border-black text-[12px] mb-1">
              <QuotationTableHeader />
            </table>

            <div className="text-center font-bold text-[14px] text-black mb-4">
              รูปภาพตัวอย่างประกอบหน้างานเบื้องต้น
            </div>

            <div className="grid grid-cols-2 gap-4 flex-1 items-start">
              {pagePhotos.map((photoUrl, pIdx) => (
                <div key={pIdx} className="w-full flex items-center justify-center">
                  <img
                    src={photoUrl}
                    alt={`ภาพถ่ายประกอบที่ ${pageIdx * 2 + pIdx + 1}`}
                    className="w-full max-h-[125mm] object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
    </div>
  );
}

export default function DocumentPrintPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">กำลังเตรียมเอกสาร PDF...</div>}>
      <DocumentPrintContent />
    </Suspense>
  );
}
