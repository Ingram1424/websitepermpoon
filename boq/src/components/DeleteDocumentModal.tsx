'use client';

import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export interface DeleteDocumentTarget {
  id: string;
  documentNumber: string;
  title?: string | null;
  customerName?: string | null;
  customer?: { name?: string | null } | null;
  latestRevisionCode?: string | null;
  revisions?: Array<{ grandTotal?: number | null }>;
}

interface DeleteDocumentModalProps {
  document: DeleteDocumentTarget;
  showCosts?: boolean;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

export function DeleteDocumentModal({
  document,
  showCosts = true,
  onClose,
  onDeleted,
}: DeleteDocumentModalProps) {
  const [confirmStep, setConfirmStep] = useState<1 | 2 | 3>(1);
  const [ackChecked, setAckChecked] = useState(false);
  const [typedDocNumber, setTypedDocNumber] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    if (deleting) return;
    onClose();
  };

  const handleFinalDelete = async () => {
    if (typedDocNumber.trim() !== document.documentNumber) return;

    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/documents/${document.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmDocumentNumber: typedDocNumber.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        onDeleted(data.message || `ลบเอกสาร ${document.documentNumber} เรียบร้อยแล้ว`);
      } else {
        setErrorMsg(data.error || 'ไม่สามารถลบเอกสารได้');
      }
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเครือข่าย');
    } finally {
      setDeleting(false);
    }
  };

  const grandTotal = Number((document.revisions || [])[0]?.grandTotal || 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <span>ยืนยันการลบเอกสารร่าง (รอบที่ {confirmStep} จาก 3)</span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={deleting}
            className="p-1 rounded text-rose-500 hover:bg-rose-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="grid grid-cols-3 h-1.5 bg-slate-100">
          <div className="bg-rose-500" />
          <div className={confirmStep >= 2 ? 'bg-rose-500' : 'bg-slate-200'} />
          <div className={confirmStep >= 3 ? 'bg-rose-600' : 'bg-slate-200'} />
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Target Document Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">เลขที่เอกสาร</span>
              <span className="font-mono font-bold text-sm text-rose-700">
                {document.documentNumber}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 shrink-0">ชื่องาน</span>
              <span className="font-semibold text-slate-800 text-right truncate">
                {document.title || '-'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 shrink-0">ลูกค้า</span>
              <span className="text-slate-700 text-right truncate">
                {document.customerName || document.customer?.name || '-'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">เวอร์ชันล่าสุด</span>
              <span className="font-mono font-semibold text-slate-800">
                {document.latestRevisionCode || 'Rev.00'}
              </span>
            </div>
            {showCosts && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">ยอดรวมสุทธิ</span>
                <span className="font-mono font-bold text-slate-900">
                  ฿{grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>

          {confirmStep === 1 && (
            <div className="space-y-3">
              <p className="text-slate-700 leading-relaxed">
                <strong>รอบที่ 1/3:</strong> กรุณาตรวจสอบข้อมูลเอกสารด้านบนให้แน่ใจว่าต้องการลบเอกสารร่างฉบับนี้จริง ๆ
                การลบจะทำให้รายการ BOQ และประวัติ Revision ทั้งหมดของเอกสารนี้หายไปถาวร
              </p>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmStep(2)}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                >
                  ดำเนินการต่อ (รอบที่ 1/3)
                </button>
              </div>
            </div>
          )}

          {confirmStep === 2 && (
            <div className="space-y-3">
              <p className="text-slate-700 font-semibold">
                รอบที่ 2/3: ยืนยันการรับทราบผลกระทบของการลบถาวร
              </p>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 bg-rose-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ackChecked}
                  onChange={(e) => setAckChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-rose-600"
                />
                <span className="text-rose-950 font-medium leading-snug">
                  ข้าพเจ้าเข้าใจว่าเอกสารนี้และประวัติ Revision ทั้งหมดจะถูกลบถาวร ไม่สามารถกู้คืนได้
                  และเลขที่เอกสารจะไม่ถูกนำมารันซ้ำ
                </span>
              </label>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfirmStep(1)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="button"
                  disabled={!ackChecked}
                  onClick={() => setConfirmStep(3)}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  ยืนยันรอบที่ 2/3
                </button>
              </div>
            </div>
          )}

          {confirmStep === 3 && (
            <div className="space-y-3">
              <p className="text-slate-700 leading-relaxed">
                <strong>รอบที่ 3/3 (ขั้นตอนสุดท้าย):</strong> กรุณาพิมพ์เลขที่เอกสาร{' '}
                <code className="font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                  {document.documentNumber}
                </code>{' '}
                ลงในช่องด้านล่างเพื่อปลดล็อคปุ่มลบ
              </p>
              <input
                type="text"
                value={typedDocNumber}
                onChange={(e) => setTypedDocNumber(e.target.value)}
                placeholder={`พิมพ์ ${document.documentNumber}`}
                className="w-full border-2 border-rose-300 focus:border-rose-600 rounded-lg px-3 py-2.5 text-sm font-mono font-bold text-slate-900 focus:outline-none"
                autoFocus
              />
              {errorMsg && (
                <div className="text-rose-700 font-semibold text-[11px]">{errorMsg}</div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfirmStep(2)}
                  disabled={deleting}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="button"
                  disabled={deleting || typedDocNumber.trim() !== document.documentNumber}
                  onClick={handleFinalDelete}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  {deleting ? 'กำลังลบเอกสาร...' : 'ยืนยันรอบที่ 3/3 — ลบถาวร'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
