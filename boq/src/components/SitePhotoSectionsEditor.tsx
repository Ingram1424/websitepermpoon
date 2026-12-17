'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, FolderPlus, Trash2, Upload } from 'lucide-react';
import { compressImageIfNeeded } from '@/lib/imageCompress';
import type { SitePhotoSection } from '@/lib/photoUtils';

interface SitePhotoSectionsEditorProps {
  sections: SitePhotoSection[];
  onChange: (sections: SitePhotoSection[]) => void;
}

export function SitePhotoSectionsEditor({ sections, onChange }: SitePhotoSectionsEditorProps) {
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const displaySections: SitePhotoSection[] =
    sections.length > 0 ? sections : [{ title: '', photos: [] }];

  // Keep latest sections in a ref so async multi-file uploads never commit against stale state.
  const sectionsRef = useRef<SitePhotoSection[]>(displaySections);
  useEffect(() => {
    sectionsRef.current = displaySections;
  }, [displaySections]);

  const totalPhotos = displaySections.reduce((sum, s) => sum + s.photos.length, 0);

  const handleAddSection = () => {
    onChange([...displaySections, { title: '', photos: [] }]);
  };

  const handleRemoveSection = (secIdx: number) => {
    const next = displaySections.filter((_, i) => i !== secIdx);
    onChange(next.length > 0 ? next : []);
  };

  const handleTitleChange = (secIdx: number, title: string) => {
    const next = displaySections.map((s, i) => (i === secIdx ? { ...s, title } : s));
    onChange(next);
  };

  const handleUploadToSection = async (
    secIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const inputEl = e.currentTarget;
    const files = Array.from(inputEl.files || []);
    if (files.length === 0) return;

    setUploadingIdx(secIdx);
    setStatusNotice(null);
    let compressedCount = 0;

    try {
      const uploadedUrls: string[] = [];
      for (const rawFile of files) {
        const { file, wasCompressed } = await compressImageIfNeeded(rawFile);
        if (wasCompressed) compressedCount++;

        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body: formData });
        if (res.status === 413) {
          alert(`ไฟล์ "${rawFile.name}" มีขนาดใหญ่เกิน 4 MB แม้หลังย่อขนาดแล้ว`);
          continue;
        }
        const data = await res.json();
        if (res.ok && data.success && data.url) {
          uploadedUrls.push(data.url);
        } else {
          alert(data.error || `อัปโหลดรูปภาพ "${rawFile.name}" ไม่สำเร็จ`);
        }
      }

      if (uploadedUrls.length > 0) {
        const next = sectionsRef.current.map((s, i) =>
          i === secIdx ? { ...s, photos: [...s.photos, ...uploadedUrls] } : s
        );
        sectionsRef.current = next;
        onChange(next);
      }

      if (compressedCount > 0) {
        setStatusNotice(`ย่อขนาดรูปที่ใหญ่เกิน 4 MB ให้อัตโนมัติ ${compressedCount} รูปเรียบร้อย`);
        setTimeout(() => setStatusNotice(null), 4000);
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ');
    } finally {
      setUploadingIdx(null);
      inputEl.value = '';
    }
  };

  const handleRemovePhoto = (secIdx: number, photoIdx: number) => {
    const next = displaySections.map((s, i) =>
      i === secIdx ? { ...s, photos: s.photos.filter((_, p) => p !== photoIdx) } : s
    );
    const nonEmpty = next.filter((s) => s.photos.length > 0 || s.title.trim() !== '');
    onChange(nonEmpty);
  };

  return (
    <div className="pt-4 border-t border-slate-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-blue-600" />
          <span>รูปภาพประกอบหน้างาน / อุปกรณ์ (แบ่งหัวข้อได้ · พิมพ์หน้าละ 4 รูป)</span>
          {totalPhotos > 0 && (
            <span className="text-[11px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 normal-case">
              แนบแล้ว {totalPhotos} รูป
            </span>
          )}
        </h4>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddSection}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold transition"
          >
            <FolderPlus className="w-3.5 h-3.5 text-blue-600" />
            <span>+ เพิ่มหัวข้อรูปหน้างาน</span>
          </button>

          {totalPhotos > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ลบรูปทั้งหมด</span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
          {statusNotice}
        </div>
      )}

      <div className="space-y-3">
        {displaySections.map((sec, secIdx) => (
          <div
            key={secIdx}
            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={sec.title}
                onChange={(e) => handleTitleChange(secIdx, e.target.value)}
                placeholder={`หัวข้อรูปชุดที่ ${secIdx + 1} (เช่น ชั้น 1 ประตูหนีไฟ — เว้นว่างได้)`}
                className="flex-1 min-w-[220px] border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />

              <label
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition ${
                  uploadingIdx === secIdx
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingIdx === secIdx ? 'กำลังย่อ/อัปโหลด...' : '+ เลือกรูปในหัวข้อนี้'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploadingIdx !== null}
                  onChange={(e) => handleUploadToSection(secIdx, e)}
                  className="hidden"
                />
              </label>

              {displaySections.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveSection(secIdx)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 border border-rose-200 bg-white transition"
                  title="ลบหัวข้อรูปนี้"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {sec.photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {sec.photos.map((url, pIdx) => (
                  <div
                    key={`${url}-${pIdx}`}
                    className="relative bg-white p-2 rounded-xl border border-slate-200 shadow-2xs"
                  >
                    <div className="w-full h-28 rounded-lg overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center">
                      <img
                        src={url}
                        alt={`${sec.title || 'รูปหน้างาน'} ${pIdx + 1}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 px-0.5">
                      <span className="font-semibold text-slate-700">รูปที่ {pIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(secIdx, pIdx)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="ลบรูปนี้"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 italic">
                ยังไม่มีรูปในหัวข้อนี้ — รองรับ JPG, PNG, WebP (รูปขนาดเกิน 4 MB ระบบจะย่อขนาดให้อัตโนมัติ)
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
