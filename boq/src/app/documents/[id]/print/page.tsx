'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Printer, ArrowLeft, FileText, ExternalLink, Download } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { parseSitePhotoSections, paginatePhotoSections } from '@/lib/photoUtils';
import { parseAttachments, serializeAttachments, AttachmentItem } from '@/lib/attachmentUtils';
import { useAuth } from '@/context/AuthContext';
import { canManageDocuments } from '@/lib/roles';
import {
  AttachmentFileViewer,
  ReferenceAttachmentsCard,
  uploadAttachmentFiles,
} from '@/components/ReferenceAttachments';

// Helper to strip duplicate leading numbering like "1. ", "1) ", "1- " so the Items column alone holds the number
const formatDescriptionTitle = (text: string) => {
  if (!text) return '';
  return text.replace(/^\s*\d+[\.\)\-\:\s]+\s*/, '').trim() || text.trim();
};

const formatParenApprover = (name: string, companyApproverName?: string | null) => {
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
  // Match original Permpoon quotation line break right before "เขตคลองสามวา"
  return cleaned
    .replace(/\s*ซอย\s*เลียบคลองสอง/, ' ซอย เลียบคลองสอง')
    .replace(/\s+(เขตคลองสามวา)/, '\n$1');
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
  const displayAddress = formatCompanyHeaderAddress(company.address || '');
  const displayEmail =
    !company.email || company.email.toLowerCase() === 'phoemphoon.pp@gmail.com'
      ? 'Phoemphoon.pp@gmail.com'
      : company.email;

  return (
    <>
      {/* Top Banner: Navy QUOTATION Box | PP Logo | Company Info */}
      <div className="flex items-center justify-between gap-4">
        <div
          className="bg-[#002060] text-white w-[68mm] h-[27.5mm] px-4 flex flex-col items-center justify-center text-center shrink-0"
          style={{
            backgroundColor: '#002060',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
          }}
        >
          <div className="text-[31px] font-normal tracking-normal leading-none">
            QUOTATION
          </div>
          <div className="text-[22px] font-normal mt-1.5 leading-tight">ใบเสนอราคา</div>
        </div>

        <div className="relative w-[26mm] h-[21mm] shrink-0 flex items-center justify-center">
          <img
            src={logoSrc}
            alt="Permpoon Logo"
            className="max-w-full max-h-full object-contain"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        </div>

        <div className="flex-1 min-w-0 text-left space-y-1 text-black">
          <h1 className="text-[18.5px] font-bold leading-tight">{company.companyNameTh}</h1>
          <p className="text-[11.5px] font-bold leading-[1.38] whitespace-pre-line">{displayAddress}</p>
          <p className="text-[11.5px] font-bold leading-tight">E-mail {displayEmail}</p>
        </div>
      </div>

      {/* Horizontal divider rule separated cleanly below the navy box (Excel SHAPE 4,0->4,12) */}
      <div className="border-b border-[#595959] mt-[1.8mm] mb-[2.8mm]" />

      {/* Customer (Borderless Left) & Document Meta (Bordered Right) */}
      <div className="grid grid-cols-12 gap-4 text-[10.8px] mb-[3mm]">
        <div className="col-span-7 py-0.5 space-y-[2px] leading-[1.38]">
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">เรียน</span>
            <span className="font-bold text-black">{attnText}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">ลูกค้า</span>
            <span className="font-bold text-black">
              {document.customerName || document.customer?.name || '-'}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">ที่อยู่</span>
            <span className="font-bold text-black text-[10.2px]">
              {document.customerAddress || document.customer?.address || '-'}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">ชื่องาน</span>
            <span className="font-bold text-black">{document.title}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold w-11 shrink-0">สถานที่</span>
            <span className="font-bold text-black">
              {document.workingLocation || document.location?.name || '-'}
            </span>
          </div>
        </div>

        <div className="col-span-5 border border-black px-3 py-1.5 flex flex-col justify-between min-h-[25mm]">
          <div className="space-y-[2px] leading-[1.35]">
            <div className="flex items-baseline gap-2">
              <span className="font-bold shrink-0 whitespace-nowrap w-[104px]">เลขที่ใบเสนอราคา :</span>
              <span className="font-bold text-black">
                {document.documentNumber}
                {activeRev?.revisionCode && activeRev.revisionCode !== 'Rev.00' && (
                  <span className="ml-1 text-[9.5px] font-medium text-slate-700">
                    ({activeRev.revisionCode})
                  </span>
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
                {proposerName}
              </span>
            </div>
          </div>
          <div className="flex items-baseline gap-6 pt-2">
            <span className="font-bold shrink-0">โทร.</span>
            <span className="font-normal text-black">{contactTel}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function QuotationTableColGroup() {
  return (
    <colgroup>
      <col style={{ width: '5.5%' }} />
      <col style={{ width: '40.5%' }} />
      <col style={{ width: '6.5%' }} />
      <col style={{ width: '6.8%' }} />
      <col style={{ width: '7.2%' }} />
      <col style={{ width: '8.1%' }} />
      <col style={{ width: '7.2%' }} />
      <col style={{ width: '8.1%' }} />
      <col style={{ width: '10.1%' }} />
    </colgroup>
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
      <tr className="bg-[#2F5597] text-white font-bold text-center text-[10.5px]" style={headerCellStyle}>
        <th
          rowSpan={2}
          className="border border-white/60 border-l-black border-t-black p-1 bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          ลำดับ
        </th>
        <th
          rowSpan={2}
          className="border border-white/60 border-t-black p-1 text-center bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          รายการ
        </th>
        <th
          rowSpan={2}
          className="border border-white/60 border-t-black p-1 text-center bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          หน่วย
        </th>
        <th
          rowSpan={2}
          className="border border-white/60 border-t-black p-1 text-center bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          จำนวน
        </th>
        <th
          colSpan={2}
          className="border border-white/60 border-t-black p-0.5 text-center bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          Material Charge
        </th>
        <th
          colSpan={2}
          className="border border-white/60 border-t-black p-0.5 text-center bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          Labour Charge
        </th>
        <th
          rowSpan={2}
          className="border border-white/60 border-r-black border-t-black p-1 text-center bg-[#2F5597] whitespace-nowrap"
          style={headerCellStyle}
        >
          Total
        </th>
      </tr>
      <tr
        className="bg-[#2F5597] text-white font-bold text-center text-[10px]"
        style={headerCellStyle}
      >
        <th className="border border-white/60 border-b-black p-0.5 bg-[#2F5597] whitespace-nowrap" style={headerCellStyle}>
          Qty / Price
        </th>
        <th className="border border-white/60 border-b-black p-0.5 bg-[#2F5597] whitespace-nowrap" style={headerCellStyle}>
          Amount
        </th>
        <th className="border border-white/60 border-b-black p-0.5 bg-[#2F5597] whitespace-nowrap" style={headerCellStyle}>
          Qty/ Price
        </th>
        <th className="border border-white/60 border-b-black p-0.5 bg-[#2F5597] whitespace-nowrap" style={headerCellStyle}>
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
  const attIdxParam = searchParams.get('attIdx');
  const { user } = useAuth();

  const [document, setDocument] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [fetching, setFetching] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [printView, setPrintView] = useState<'attachment' | 'form'>('form');
  const [selectedAttIdx, setSelectedAttIdx] = useState(0);
  const [uploadingAtt, setUploadingAtt] = useState(false);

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
          const atts = parseAttachments(rev);
          const hasCustom = (rev?.categories || []).some((c: any) =>
            (c.items || []).some((it: any) =>
              Boolean(it.description && it.description !== '-' && it.description !== 'หมวดที่ 1' && it.description.trim() !== '') ||
              (Number(it.materialPrice) || 0) > 0 ||
              (Number(it.laborPrice) || 0) > 0 ||
              (Number(it.amount) || 0) > 0
            )
          );
          if (attIdxParam !== null) {
            const idxNum = Number(attIdxParam);
            setSelectedAttIdx(Number.isFinite(idxNum) && idxNum >= 0 && idxNum < atts.length ? idxNum : 0);
          }
          if (viewParam === 'form') {
            setPrintView('form');
          } else if (viewParam === 'attachment' || attIdxParam !== null) {
            setPrintView(atts.length > 0 ? 'attachment' : 'form');
          } else if (atts.length > 0 && !hasCustom) {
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
  }, [id, revId, viewParam, attIdxParam]);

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

  const contractYears = Math.min(99, Math.max(1, Math.floor(Number(activeRev?.contractYears) || 1)));
  const annualSubtotal = totalCombined > 0
    ? totalCombined
    : Math.round((Number(activeRev?.subtotal || 0) / contractYears) * 100) / 100;
  const subtotal = contractYears > 1
    ? Math.round(annualSubtotal * contractYears * 100) / 100
    : (totalCombined > 0 ? totalCombined : (activeRev?.subtotal || 0));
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

  const attachments = parseAttachments(activeRev);
  const hasAttachment = attachments.length > 0;
  const safeSelectedAttIdx = Math.min(Math.max(0, selectedAttIdx), Math.max(0, attachments.length - 1));
  const selectedAttachment = attachments[safeSelectedAttIdx] || null;
  const canEdit = canManageDocuments(user?.role || '');

  const persistAttachments = async (nextList: AttachmentItem[]) => {
    const first = nextList[0] || null;
    const serialized = serializeAttachments(nextList);
    setDocument((prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        revisions: (prev.revisions || []).map((r: any) =>
          r.id === activeRev?.id
            ? {
                ...r,
                attachmentsJson: serialized,
                attachmentUrl: first?.url ?? null,
                attachmentName: first?.name ?? null,
                attachmentSize: first?.size ?? null,
              }
            : r
        ),
      };
    });
    const res = await fetch(`/api/documents/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        revisionId: activeRev?.id,
        attachments: nextList,
      }),
    });
    if (!res.ok) {
      alert('ไม่สามารถอัปเดตรายการไฟล์แนบได้');
    }
  };

  const handleUploadAttachments = async (fileList: FileList) => {
    setUploadingAtt(true);
    try {
      const { uploaded, errors } = await uploadAttachmentFiles(fileList, attachments.length);
      if (errors.length > 0) alert(errors.join('\n'));
      if (uploaded.length > 0) {
        await persistAttachments([...attachments, ...uploaded]);
      }
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleRemoveAttachment = async (idxToRemove: number) => {
    const nextList = attachments.filter((_, idx) => idx !== idxToRemove);
    setUploadingAtt(true);
    try {
      await persistAttachments(nextList);
      setSelectedAttIdx((prev) => Math.min(prev, Math.max(0, nextList.length - 1)));
      if (nextList.length === 0) setPrintView('form');
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleSetPrimaryAttachment = async (idxToPromote: number) => {
    if (idxToPromote <= 0 || idxToPromote >= attachments.length) return;
    const target = attachments[idxToPromote];
    const nextList = [target, ...attachments.filter((_, idx) => idx !== idxToPromote)];
    setUploadingAtt(true);
    try {
      await persistAttachments(nextList);
      setSelectedAttIdx(0);
    } finally {
      setUploadingAtt(false);
    }
  };

  const photoSections = parseSitePhotoSections(activeRev?.sitePhotoUrl);
  const photoPages = paginatePhotoSections(photoSections, 4);

  let effectiveItemLines = 0;
  let categoryCount = 0;
  (activeRev?.categories || []).forEach((cat: any) => {
    categoryCount += 1;
    const items = cat.items || [];
    const catTitleLines = (cat.name || '').split('\n').filter(Boolean).length || 1;
    effectiveItemLines += catTitleLines;
    if (items.length > 0) {
      items.forEach((it: any, idx: number) => {
        const desc = (it.description || '').trim();
        const isFirstSelf =
          idx === 0 && (desc === (cat.name || '').trim() || formatDescriptionTitle(desc) === formatDescriptionTitle(cat.name));
        if (!isFirstSelf) {
          const splitLines = desc.split('\n').filter(Boolean);
          if (splitLines.length === 0) {
            effectiveItemLines += 1;
          } else {
            splitLines.forEach((l: string) => {
              effectiveItemLines += Math.max(1, Math.ceil(l.length / 56));
            });
          }
        }
        if (it.specification) {
          it.specification
            .split('\n')
            .filter(Boolean)
            .forEach((l: string) => {
              effectiveItemLines += Math.max(1, Math.ceil(l.length / 56));
            });
        }
      });
    }
  });

  // Calibrated spacer so Page 1 fills A4 down to ~95% height without spilling onto a blank second page
  const estimatedItemsHeightMm = effectiveItemLines * 4.05 + categoryCount * 1.4;
  const targetItemsAreaMm = contractYears > 1 ? 120 : 131;
  const spacerHeight =
    estimatedItemsHeightMm <= targetItemsAreaMm
      ? Math.max(3, Math.round(targetItemsAreaMm - estimatedItemsHeightMm))
      : 5;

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

        {/* View Switcher Tabs (If attachments exist) */}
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
              <span>📄 ไฟล์แนบ ({attachments.length})</span>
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
          {hasAttachment && printView === 'attachment' && selectedAttachment ? (
            <>
              <a
                href={selectedAttachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition"
              >
                <Printer className="w-4 h-4" />
                <span>เปิดดูเต็มจอ / สั่งพิมพ์ไฟล์นี้</span>
              </a>
              <a
                href={selectedAttachment.url}
                download={selectedAttachment.name}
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
        <div className="no-print max-w-[210mm] lg:max-w-5xl mx-auto space-y-4">
          {/* File selector bar for switching between multiple attachments */}
          <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-xs flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 mr-1">
              เลือกดูไฟล์แนบ ({attachments.length} ไฟล์):
            </span>
            {attachments.map((att, idx) => (
              <button
                key={`${att.url}-tab-${idx}`}
                type="button"
                onClick={() => setSelectedAttIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  safeSelectedAttIdx === idx
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {idx + 1}. {att.name}
              </button>
            ))}
          </div>

          {selectedAttachment && <AttachmentFileViewer attachment={selectedAttachment} />}
        </div>
      )}

      {/* Form View (System Generated Quotation Sheet) */}
      {(!hasAttachment || printView === 'form') && (
      <div className="print-sheet max-w-[210mm] mx-auto bg-white p-[5.8mm_5mm_5mm_5mm] shadow-2xl print:shadow-none print:p-[5.8mm_5mm_5mm_5mm] print:max-w-none print:w-full min-h-[296mm] flex flex-col justify-start leading-normal text-black box-border">
        {/* Main Quotation Container */}
        <div className="flex-1 flex flex-col">
          <QuotationHeaderBlock
            company={company}
            document={document}
            activeRev={activeRev}
            formattedDocDate={formattedDocDate}
          />

          {/* Block 1: Table of BOQ Items + Summary Row */}
          <table className="w-full border-collapse border border-black text-[10px] mb-0 table-fixed">
            <QuotationTableColGroup />
            <QuotationTableHeader />
            <tbody>
              {/* Excel R15 thin blank breather row under table header */}
              <tr className="h-[2.4mm]">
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
              {(activeRev?.categories || []).map((cat: any, cIdx: number) => {
                const items = cat.items || [];
                const isSingleItemCategory =
                  items.length === 1 &&
                  (cat.name.trim() === items[0].description?.trim() ||
                    items[0].description?.trim().includes(cat.name.trim()) ||
                    cat.name.trim().includes(items[0].description?.trim()) ||
                    formatDescriptionTitle(cat.name) === formatDescriptionTitle(items[0].description) ||
                    !items[0].description?.trim());

                const firstIsSelfHeader =
                  !isSingleItemCategory &&
                  items.length > 1 &&
                  (cat.name.trim() === items[0].description?.trim() ||
                    formatDescriptionTitle(cat.name) === formatDescriptionTitle(items[0].description));

                const renderNumberedLine = (it: any, subBullets: any[]) => {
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
                    <React.Fragment key={cat.id || cIdx}>
                      <tr className="align-top">
                        <td className="border-x border-black px-1 py-[1px] text-center align-top font-bold">
                          {cIdx + 1}
                        </td>
                        <td className="border-r border-black px-1.5 py-[1px]">
                          <div className="font-bold text-black whitespace-pre-line leading-[1.3]">
                            {formatDescriptionTitle(cat.name || it.description)}
                          </div>
                          {it.specification && (
                            <div className="font-normal text-black whitespace-pre-line text-[10px] leading-[1.3]">
                              {it.specification}
                            </div>
                          )}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-center font-bold">
                          {it.unit || 'JOB'}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-center tabular-nums font-bold">
                          {(q || 1).toLocaleString('th-TH')}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-right tabular-nums font-bold">
                          {mPrice > 0 ? mPrice.toLocaleString('th-TH') : '-'}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-right tabular-nums font-bold">
                          {mAmt > 0 ? mAmt.toLocaleString('th-TH') : '-'}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-right tabular-nums font-bold">
                          {lPrice > 0 ? lPrice.toLocaleString('th-TH') : '-'}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-right tabular-nums font-bold">
                          {lAmt > 0 ? lAmt.toLocaleString('th-TH') : '-'}
                        </td>
                        <td className="border-r border-black px-1 py-[1px] text-right tabular-nums font-bold">
                          {rowTotal > 0 ? rowTotal.toLocaleString('th-TH') : '-'}
                        </td>
                      </tr>
                      {subBullets.map((sub: any) => {
                        const sq = Number(sub.quantity) || 0;
                        const smp = Number(sub.materialPrice) || 0;
                        const slp = Number(sub.laborPrice) || 0;
                        const sma =
                          sub.materialAmount !== undefined && sub.materialAmount !== null
                            ? Number(sub.materialAmount)
                            : sq * smp;
                        const sla =
                          sub.laborAmount !== undefined && sub.laborAmount !== null
                            ? Number(sub.laborAmount)
                            : sq * slp;
                        const srt = sma + sla > 0 ? sma + sla : Number(sub.amount) || 0;
                        const hasPrice = smp > 0 || slp > 0 || srt > 0;
                        const rawDesc = (sub.description || '').trim();
                        const bulletText =
                          !rawDesc || rawDesc.startsWith('-') || rawDesc.startsWith('•')
                            ? rawDesc
                            : `- ${rawDesc}`;

                        return (
                          <tr key={sub.id} className="align-top">
                            <td className="border-x border-black px-1 py-0"></td>
                            <td className="border-r border-black px-1.5 py-0">
                              <div className="text-black whitespace-pre-line font-normal leading-[1.28]">
                                {bulletText}
                              </div>
                              {sub.specification && (
                                <div className="text-black whitespace-pre-line text-[10px] leading-[1.28]">
                                  {sub.specification}
                                </div>
                              )}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-center font-bold">
                              {hasPrice ? sub.unit || 'JOB' : ''}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-center tabular-nums font-bold">
                              {hasPrice ? (sq || 1).toLocaleString('th-TH') : ''}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                              {hasPrice ? (smp > 0 ? smp.toLocaleString('th-TH') : '-') : ''}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                              {hasPrice ? (sma > 0 ? sma.toLocaleString('th-TH') : '-') : ''}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                              {hasPrice ? (slp > 0 ? slp.toLocaleString('th-TH') : '-') : ''}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                              {hasPrice ? (sla > 0 ? sla.toLocaleString('th-TH') : '-') : ''}
                            </td>
                            <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                              {hasPrice ? (srt > 0 ? srt.toLocaleString('th-TH') : '-') : ''}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                };

                if (isSingleItemCategory) {
                  return renderNumberedLine(items[0], []);
                }
                if (firstIsSelfHeader) {
                  return renderNumberedLine(items[0], items.slice(1));
                }

                return (
                  <React.Fragment key={cat.id || cIdx}>
                    {/* Category Header Row */}
                    <tr className="align-top">
                      <td className="border-x border-black px-1 py-[1px] text-center font-bold">
                        {cIdx + 1}
                      </td>
                      <td className="border-r border-black px-1.5 py-[1px] font-bold text-black align-top leading-[1.3]">
                        {formatDescriptionTitle(cat.name)}
                      </td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
                      <td className="border-r border-black px-1 py-[1px]"></td>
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
                      const hasPrice = mPrice > 0 || lPrice > 0 || rowTotal > 0;

                      const rawSubDesc = (it.description || '').trim();
                      const formattedSubDesc =
                        !rawSubDesc || rawSubDesc.startsWith('-') || rawSubDesc.startsWith('•')
                          ? rawSubDesc
                          : `- ${rawSubDesc}`;

                      return (
                        <tr key={it.id} className="align-top">
                          <td className="border-x border-black px-1 py-0 text-center"></td>
                          <td className="border-r border-black px-1.5 py-0">
                            <div className="text-black whitespace-pre-line font-normal leading-[1.28]">
                              {formattedSubDesc}
                            </div>
                            {it.specification && (
                              <div className="text-black whitespace-pre-line text-[10px] leading-[1.28]">
                                {it.specification}
                              </div>
                            )}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-center font-bold">
                            {hasPrice ? it.unit || 'JOB' : ''}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-center tabular-nums font-bold">
                            {hasPrice ? (q || 1).toLocaleString('th-TH') : ''}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                            {hasPrice ? (mPrice > 0 ? mPrice.toLocaleString('th-TH') : '-') : ''}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                            {hasPrice ? (mAmt > 0 ? mAmt.toLocaleString('th-TH') : '-') : ''}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                            {hasPrice ? (lPrice > 0 ? lPrice.toLocaleString('th-TH') : '-') : ''}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                            {hasPrice ? (lAmt > 0 ? lAmt.toLocaleString('th-TH') : '-') : ''}
                          </td>
                          <td className="border-r border-black px-1 py-0 text-right tabular-nums font-bold">
                            {hasPrice ? (rowTotal > 0 ? rowTotal.toLocaleString('th-TH') : '-') : ''}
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
              <tr className="border border-black font-bold text-[10px] bg-white">
                <td colSpan={4} className="border border-black px-1 py-[3px] text-center font-bold">
                  สรุปหมวดค่าแรงงานและอุปกรณ์
                </td>
                <td className="border border-black px-1 py-[3px] text-center"></td>
                <td className="border border-black px-1 py-[3px] text-right tabular-nums font-bold">
                  {totalMaterial > 0 ? totalMaterial.toLocaleString('th-TH') : '-'}
                </td>
                <td className="border border-black px-1 py-[3px] text-center"></td>
                <td className="border border-black px-1 py-[3px] text-right tabular-nums font-bold">
                  {totalLabour > 0 ? totalLabour.toLocaleString('th-TH') : '-'}
                </td>
                <td className="border border-black px-1 py-[3px] text-right tabular-nums font-bold">
                  {annualSubtotal.toLocaleString('th-TH')}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Excel R39 / R41 white separator gap */}
          <div className="h-[2.8mm]" />

          {/* Block 2: Remarks & Financial Totals Table (shares exact 9-col alignment) */}
          <table className="w-full border-collapse border border-black text-[10px] mb-0 table-fixed">
            <QuotationTableColGroup />
            <tbody>
              <tr>
                <td colSpan={4} rowSpan={(showProfit ? 5 : 4) + (contractYears > 1 ? 2 : 0)} className="border border-black px-2 py-1.5 align-top">
                  <div className="space-y-0.5 text-[10px] leading-[1.35]">
                    <div className="font-bold">
                      หมายเหตุ : {activeRev?.notes || 'ระยะเวลาในการดำเนินงาน 30 วัน'}
                    </div>
                    {activeRev?.revisionCode &&
                      activeRev.revisionCode !== 'Rev.00' &&
                      activeRev?.revisionReason &&
                      activeRev.revisionReason !== 'Initial Document' &&
                      activeRev.revisionReason !== 'จัดทำเอกสารฉบับเริ่มต้น' && (
                        <div className="text-[9.5px] text-slate-800 font-semibold bg-slate-100 border border-slate-300 p-1 rounded mt-1">
                          หมายเหตุ Revision ({activeRev.revisionCode}): {activeRev.revisionReason}
                        </div>
                      )}
                    <div className="font-bold pt-0.5">เงื่อนไขในการชำระเงิน</div>
                    <div className="text-black whitespace-pre-line font-bold leading-[1.35]">
                      {activeRev?.paymentTerms || '- เบิกหลังส่งมอบงาน เครดิต 30 วัน'}
                    </div>
                  </div>
                </td>

                {contractYears > 1 ? (
                  <>
                    <td colSpan={4} className="border border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                      รวมราคา 1 ปี
                    </td>
                    <td className="border border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                      {annualSubtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </>
                ) : (
                  <>
                    {/* Row 1: ค่าใช้จ่ายทั้งหมด */}
                    <td colSpan={4} className="border border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                      ค่าใช้จ่ายทั้งหมด
                    </td>
                    <td className="border border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                      {subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </>
                )}
              </tr>

              {contractYears > 1 && (
                <>
                  <tr>
                    <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                      รวมเงิน {contractYears} ปี
                    </td>
                    <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                      {subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                      ค่าใช้จ่ายทั้งหมด
                    </td>
                    <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                      {subtotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </>
              )}

              {/* Row 2: ค่าดำเนินการและผลกำไร (Admin & Accounting) */}
              {showProfit && (
              <tr>
                <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                  ค่าดำเนินการและผลกำไร
                </td>
                <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                  {overheadAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
              )}

              {/* Row 3: ราคารวมทั้งหมด */}
              <tr>
                <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                  ราคารวมทั้งหมด
                </td>
                <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                  {totalBeforeVat.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>

              {/* Row 4: ภาษีมูลค่าเพิ่ม 7% */}
              <tr>
                <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                  ภาษีมูลค่าเพิ่ม {vatRate}%
                </td>
                <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                  {vatAmount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>

              {/* Row 5: รวมยอดเงินทั้งหมด */}
              <tr>
                <td colSpan={4} className="border-r border-b border-black py-[2.5px] px-2 text-right font-bold text-[10px]">
                  รวมยอดเงินทั้งหมด
                </td>
                <td className="border-r border-b border-black py-[2.5px] px-1 text-right tabular-nums font-bold text-[10px] whitespace-nowrap">
                  {grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Excel R45 / R47 white separator gap */}
          <div className="h-[2.8mm]" />

          {/* Block 3: Signature Box (53% / 47% split matching Excel A46:G46 vs H48:M48) */}
          <div className="border border-black grid grid-cols-[53%_47%] text-center text-[10px] bg-white">
            {/* Left Col: ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น */}
            <div className="px-4 py-1.5 border-r border-black flex flex-col justify-between min-h-[28.5mm]">
              <div className="font-bold text-black">ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น</div>
              <div className="my-auto pt-2 flex flex-col items-center justify-center">
                {activeRev?.clientSignatureUrl ? (
                  <img
                    src={activeRev.clientSignatureUrl}
                    alt="Client Signature"
                    className="h-9 object-contain mb-1"
                  />
                ) : activeRev?.clientSignerName ? (
                  <div className="font-bold text-black text-[10.5px] mb-1">
                    {activeRev.clientSignerName}
                  </div>
                ) : null}
                <div className="w-44 border-b border-dashed border-black mt-2.5"></div>
                <div className="font-bold text-black mt-0.5">ผู้อนุมัติการสั่งซื้อ</div>
              </div>
              <div className="mt-0.5 flex items-end justify-start pl-14 gap-2 text-[10px]">
                <span className="font-bold text-black">วันที่</span>
                {activeRev?.clientSignedDate ? (
                  <span className="tabular-nums font-normal text-[10px]">
                    {new Date(activeRev.clientSignedDate).toLocaleDateString('th-TH')}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Right Col: ผู้มีอำนาจลงนาม (AUTHORIZED SIGNATURE) */}
            <div className="px-4 py-1.5 flex flex-col justify-center min-h-[28.5mm]">
              <div className="flex flex-col items-center justify-center">
                <img
                  src={activeRev?.approvedSignatureUrl || company.signatureUrl || '/default-signature.png'}
                  alt="Signature"
                  className="h-[12.5mm] object-contain mb-[1px]"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="font-normal text-black text-[10.5px]">
                  {formatParenApprover(activeRev?.approvedBy, company.approverName)}
                </div>
                <div className="font-bold text-black text-[10px] mt-0.5">ผู้มีอำนาจลงนาม</div>
                <div className="font-bold text-black text-[9.5px] tracking-wide">
                  (AUTHORIZED SIGNATURE)
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
      )}

      {/* Reference Attachments Bar under Quotation (hidden when printing to PDF) */}
      {(!hasAttachment || printView === 'form') && (
        <div className="no-print max-w-[210mm] mx-auto mt-5">
          <ReferenceAttachmentsCard
            attachments={attachments}
            canEdit={canEdit}
            uploading={uploadingAtt}
            onUploadFiles={handleUploadAttachments}
            onRemove={handleRemoveAttachment}
            onSetPrimary={handleSetPrimaryAttachment}
            onView={(idx) => {
              setSelectedAttIdx(idx);
              setPrintView('attachment');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      )}

      {/* Photo Pages: Rendered grouped under section headings, up to 4 photos (2x2 left-right pairs) per A4 page */}
      {(!hasAttachment || printView === 'form') &&
        photoPages.map((photoPage, pageIdx) => {
          const imgHeightClass = photoPage.totalPhotos <= 2 ? 'max-h-[128mm]' : 'max-h-[70mm]';
          return (
            <div
              key={`photo-page-${pageIdx}`}
              className="print-sheet print-break-page max-w-[210mm] mx-auto bg-white p-[5.8mm_5mm_5mm_5mm] shadow-2xl print:shadow-none print:p-[5.8mm_5mm_5mm_5mm] print:max-w-none print:w-full min-h-[296mm] flex flex-col justify-start leading-normal text-black box-border mt-6 print:mt-0"
            >
              <QuotationHeaderBlock
                company={company}
                document={document}
                activeRev={activeRev}
                formattedDocDate={formattedDocDate}
              />

              <table className="w-full border-collapse border border-black text-[10px] mb-1.5 table-fixed">
                <QuotationTableColGroup />
                <QuotationTableHeader />
              </table>

              <div className="text-center font-bold text-[12.5px] text-black mb-2">
                รูปภาพตัวอย่างประกอบหน้างานเบื้องต้น
              </div>

              <div className="space-y-3 flex-1 px-1">
                {photoPage.sections.map((sec, sIdx) => (
                  <div key={`sec-${pageIdx}-${sIdx}`} className="space-y-1.5">
                    {sec.title && (
                      <div className="font-bold text-[11px] text-black border-b border-slate-300 pb-0.5">
                        {sec.title}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4 items-start">
                      {sec.photos.map((photoUrl, pIdx) => (
                        <div key={pIdx} className="w-full flex items-center justify-center">
                          <img
                            src={photoUrl}
                            alt={`${sec.title || 'ภาพถ่ายประกอบ'} ${pIdx + 1}`}
                            className={`w-full ${imgHeightClass} object-contain`}
                          />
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

export default function DocumentPrintPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">กำลังเตรียมเอกสาร PDF...</div>}>
      <DocumentPrintContent />
    </Suspense>
  );
}
