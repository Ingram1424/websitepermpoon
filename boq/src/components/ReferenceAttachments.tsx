'use client';

import React, { useState } from 'react';
import {
  Paperclip,
  Upload,
  Eye,
  Trash2,
  FileText,
  FileSpreadsheet,
  File,
  Download,
  ExternalLink,
  X,
  ShieldAlert,
  Star,
} from 'lucide-react';
import {
  AttachmentItem,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  formatFileSize,
  getAttachmentKind,
  sanitizeAttachmentUrl,
} from '@/lib/attachmentUtils';
import { compressImageIfNeeded } from '@/lib/imageCompress';

const ACCEPTED_ATTACHMENT_TYPES = '.pdf,.xlsx,.xls,.csv,.doc,.docx,.png,.jpg,.jpeg,.webp';

export async function uploadAttachmentFiles(
  fileList: FileList,
  existingCount: number
): Promise<{ uploaded: AttachmentItem[]; errors: string[] }> {
  const files = Array.from(fileList);
  const errors: string[] = [];
  const uploaded: AttachmentItem[] = [];

  const remaining = Math.max(0, MAX_ATTACHMENTS - existingCount);
  if (remaining === 0) {
    errors.push(`แนบได้สูงสุด ${MAX_ATTACHMENTS} ไฟล์ต่อฉบับ กรุณาลบไฟล์เดิมก่อนเพิ่มไฟล์ใหม่`);
    return { uploaded, errors };
  }

  if (files.length > remaining) {
    errors.push(`แนบได้สูงสุด ${MAX_ATTACHMENTS} ไฟล์ต่อฉบับ (อัปโหลดได้อีก ${remaining} ไฟล์)`);
  }

  for (const rawFile of files.slice(0, remaining)) {
    if (rawFile.size <= 0) {
      errors.push(`ไฟล์ "${rawFile.name}" ว่างเปล่า ไม่สามารถอัปโหลดได้`);
      continue;
    }
    const { file } = await compressImageIfNeeded(rawFile);
    if (file.size > MAX_ATTACHMENT_BYTES) {
      errors.push(`ไฟล์ "${file.name}" มีขนาดเกิน 4 MB`);
      continue;
    }

    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });
    if (res.status === 413) {
      errors.push(`ไฟล์ "${file.name}" มีขนาดเกิน 4 MB`);
      continue;
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      const safeUrl = sanitizeAttachmentUrl(data.url);
      if (safeUrl) {
        uploaded.push({
          url: safeUrl,
          name: data.name || file.name,
          size: typeof data.size === 'number' ? data.size : file.size,
        });
      }
    } else {
      errors.push(data.error || `อัปโหลดไฟล์ "${file.name}" ไม่สำเร็จ`);
    }
  }

  return { uploaded, errors };
}

function AttachmentThumbnail({ item }: { item: AttachmentItem }) {
  const kind = getAttachmentKind(item);
  const safeUrl = sanitizeAttachmentUrl(item.url);

  if (kind === 'image' && safeUrl) {
    return (
      <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 flex items-center justify-center">
        <img src={safeUrl} alt={item.name} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (kind === 'pdf') {
    return (
      <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 shrink-0 flex flex-col items-center justify-center">
        <FileText className="w-4 h-4" />
        <span className="text-[8px] font-extrabold leading-none mt-0.5">PDF</span>
      </div>
    );
  }

  if (kind === 'excel' || kind === 'csv') {
    return (
      <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0 flex flex-col items-center justify-center">
        <FileSpreadsheet className="w-4 h-4" />
        <span className="text-[8px] font-extrabold leading-none mt-0.5">
          {kind === 'csv' ? 'CSV' : 'XLS'}
        </span>
      </div>
    );
  }

  if (kind === 'word') {
    return (
      <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 shrink-0 flex flex-col items-center justify-center">
        <FileText className="w-4 h-4" />
        <span className="text-[8px] font-extrabold leading-none mt-0.5">DOC</span>
      </div>
    );
  }

  return (
    <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 shrink-0 flex items-center justify-center">
      <File className="w-4 h-4" />
    </div>
  );
}

export function AttachmentFileViewer({ attachment }: { attachment: AttachmentItem }) {
  const safeUrl = sanitizeAttachmentUrl(attachment.url);
  const kind = getAttachmentKind(attachment);

  if (!safeUrl) {
    return (
      <div className="bg-white p-10 rounded-xl border border-rose-200 shadow-sm text-center space-y-2">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
        <h4 className="font-bold text-sm text-rose-800">ไม่สามารถแสดงลิงก์ไฟล์นี้ได้</h4>
        <p className="text-xs text-slate-500">ลิงก์ไฟล์ไม่ปลอดภัยหรือไม่ถูกต้อง</p>
      </div>
    );
  }

  const sizeLabel = formatFileSize(attachment.size);

  return (
    <div className="space-y-3">
      <div className="bg-white p-3.5 rounded-xl border border-slate-300 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <AttachmentThumbnail item={attachment} />
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-slate-900 truncate">{attachment.name}</h3>
            <p className="text-xs text-slate-500">
              {sizeLabel ? `ขนาด ${sizeLabel} · ` : ''}
              เอกสารแนบอ้างอิง
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>เปิดหน้าต่างใหม่</span>
          </a>
          <a
            href={safeUrl}
            download={attachment.name}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ดาวน์โหลด</span>
          </a>
        </div>
      </div>

      {kind === 'pdf' ? (
        <div className="bg-white rounded-xl border border-slate-300 shadow-xl overflow-hidden">
          <iframe
            src={safeUrl}
            className="w-full h-[80vh] border-0"
            title={attachment.name || 'PDF Preview'}
          />
        </div>
      ) : kind === 'image' ? (
        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xl flex justify-center">
          <img
            src={safeUrl}
            alt={attachment.name || 'Image Attachment'}
            className="max-w-full max-h-[82vh] object-contain rounded-lg"
          />
        </div>
      ) : (
        <div className="bg-white p-10 rounded-xl border border-slate-300 shadow-xl text-center space-y-4">
          <div className="flex justify-center">
            <AttachmentThumbnail item={attachment} />
          </div>
          <h4 className="font-bold text-base text-slate-800">{attachment.name}</h4>
          <p className="text-xs text-slate-500">
            ไฟล์เอกสารสำนักงาน ({kind === 'excel' ? 'Excel' : kind === 'word' ? 'Word' : kind === 'csv' ? 'CSV' : 'Office'})
            {sizeLabel ? ` • ${sizeLabel}` : ''}
          </p>
          <a
            href={safeUrl}
            download={attachment.name}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition"
          >
            <Download className="w-4 h-4" />
            <span>ดาวน์โหลดไฟล์</span>
          </a>
        </div>
      )}
    </div>
  );
}

export function ReferenceAttachmentsCard({
  attachments,
  canEdit = true,
  uploading = false,
  onUploadFiles,
  onRemove,
  onSetPrimary,
  onView,
  title = 'เอกสารแนบอ้างอิง',
  subtitle = 'รองรับ PDF, Excel, Word, CSV และรูปภาพ (สูงสุด 20 ไฟล์ต่อฉบับ · ย่อรูปเกิน 4 MB อัตโนมัติ)',
  className = '',
}: {
  attachments: AttachmentItem[];
  canEdit?: boolean;
  uploading?: boolean;
  onUploadFiles?: (files: FileList) => void;
  onRemove?: (index: number) => void;
  onSetPrimary?: (index: number) => void;
  onView?: (index: number) => void;
  title?: string;
  subtitle?: string;
  className?: string;
}) {
  const [modalIdx, setModalIdx] = useState<number | null>(null);
  const safeAttachments = attachments.filter((item) => sanitizeAttachmentUrl(item.url) !== null);
  const atLimit = safeAttachments.length >= MAX_ATTACHMENTS;

  const handleOpen = (idx: number) => {
    if (onView) {
      onView(idx);
    } else {
      setModalIdx(idx);
    }
  };

  return (
    <>
      <div
        className={`bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-3 ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Paperclip className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                <span>{title}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {safeAttachments.length} / {MAX_ATTACHMENTS} ไฟล์
                </span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
            </div>
          </div>

          {canEdit && onUploadFiles && (
            <label
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-xs transition ${
                uploading || atLimit
                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploading
                  ? 'กำลังอัปโหลด...'
                  : atLimit
                  ? `ครบ ${MAX_ATTACHMENTS} ไฟล์แล้ว`
                  : '+ แนบไฟล์'}
              </span>
              <input
                type="file"
                multiple
                accept={ACCEPTED_ATTACHMENT_TYPES}
                disabled={uploading || atLimit}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onUploadFiles(e.target.files);
                  }
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          )}
        </div>

        {safeAttachments.length > 0 ? (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
            {safeAttachments.map((att, idx) => {
              const sizeStr = formatFileSize(att.size);
              return (
                <li
                  key={`${att.url}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-white hover:bg-slate-50/80 transition"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <AttachmentThumbnail item={att} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate">{att.name}</span>
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold shrink-0">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                            ไฟล์หลัก
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>ไฟล์ที่ {idx + 1}</span>
                        {sizeStr && (
                          <>
                            <span>•</span>
                            <span>{sizeStr}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canEdit && onSetPrimary && idx > 0 && (
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => onSetPrimary(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition disabled:opacity-50"
                        title="ตั้งเป็นไฟล์หลัก (แสดงเป็นไฟล์แรก)"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-600" />
                        <span>ตั้งเป็นไฟล์หลัก</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpen(idx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-xs font-semibold transition"
                      title="ดูไฟล์นี้"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>ดู</span>
                    </button>

                    {canEdit && onRemove && (
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => onRemove(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold transition disabled:opacity-50"
                        title="ลบไฟล์นี้"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="border border-dashed border-slate-300 rounded-xl p-4 text-center text-xs text-slate-500 bg-slate-50/40">
            ยังไม่มีเอกสารแนบอ้างอิง กดปุ่ม <strong>+ แนบไฟล์</strong> เพื่อเลือกไฟล์ได้หลายไฟล์พร้อมกัน
          </div>
        )}
      </div>

      {/* Inline File Preview Modal (when onView isn't delegated to a tab) */}
      {modalIdx !== null && safeAttachments[modalIdx] && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalIdx(null)}
        >
          <div
            className="bg-slate-100 rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                {safeAttachments.map((att, idx) => (
                  <button
                    key={`${att.url}-pill-${idx}`}
                    type="button"
                    onClick={() => setModalIdx(idx)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition border ${
                      modalIdx === idx
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {idx + 1}. {att.name.length > 22 ? att.name.slice(0, 20) + '...' : att.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setModalIdx(null)}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-200 text-slate-600 border border-slate-300"
                title="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <AttachmentFileViewer attachment={safeAttachments[modalIdx]} />
          </div>
        </div>
      )}
    </>
  );
}
