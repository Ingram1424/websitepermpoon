'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Plus,
  Trash2,
  Upload,
  PenTool,
  ArrowLeft,
  ArrowRight,
  FileText,
  LayoutGrid,
  GripVertical,
} from 'lucide-react';
import { compressImageIfNeeded } from '@/lib/imageCompress';
import {
  BOARD_PHOTOS_PER_PAGE,
  autoDistributeBoardPages,
  boardPagesToConfig,
  configToBoardPages,
  normalizePhotosPerPage,
  type SitePhotoBoardPage,
  type SitePhotoConfig,
  type SitePhotoItem,
} from '@/lib/photoUtils';
import { PhotoAnnotatorModal } from '@/components/PhotoAnnotatorModal';

interface SitePhotoSectionsEditorProps {
  config: SitePhotoConfig;
  onChange: (next: SitePhotoConfig) => void;
  savingStatus?: string | null;
}

interface DragPayload {
  fromPageIdx: number;
  fromPhotoIdx: number;
}

export function SitePhotoSectionsEditor({
  config,
  onChange,
  savingStatus,
}: SitePhotoSectionsEditorProps) {
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [autoPerPage, setAutoPerPage] = useState<number>(normalizePhotosPerPage(config.photosPerPage));
  const [dragState, setDragState] = useState<DragPayload | null>(null);
  const [dragOverPageIdx, setDragOverPageIdx] = useState<number | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<{ pageIdx: number; photoIdx: number } | null>(null);
  const [annotating, setAnnotating] = useState<{
    pageIdx: number;
    photoIdx: number;
    photo: SitePhotoItem;
  } | null>(null);

  const pages = configToBoardPages(config);
  const pagesRef = useRef<SitePhotoBoardPage[]>(pages);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  const emitPages = (nextPages: SitePhotoBoardPage[], defaultPerPage = autoPerPage) => {
    pagesRef.current = nextPages;
    onChange(boardPagesToConfig(nextPages, defaultPerPage));
  };

  const totalPhotos = pages.reduce((sum, pg) => sum + pg.photos.length, 0);
  const nonEmptyPageCount = pages.filter((pg) => pg.photos.length > 0).length;

  const handleAutoDistribute = () => {
    const nextPages = autoDistributeBoardPages(pages, autoPerPage);
    emitPages(nextPages, autoPerPage);
    setStatusNotice(`จัดเรียงรูปอัตโนมัติหน้าละ ${autoPerPage} รูป (${nextPages.length} หน้า) เรียบร้อย`);
    setTimeout(() => setStatusNotice(null), 3000);
  };

  const handleAddPage = () => {
    const next: SitePhotoBoardPage[] = [
      ...pages,
      {
        id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: '',
        perPage: autoPerPage,
        photos: [],
      },
    ];
    emitPages(next);
  };

  const handleRemovePage = (pageIdx: number) => {
    const pg = pages[pageIdx];
    if (pg?.photos.length > 0) {
      if (!confirm(`ต้องการลบ "หน้าแนบ ${pageIdx + 1}" และรูปภาพ ${pg.photos.length} รูปในหน้านี้ใช่หรือไม่?`)) {
        return;
      }
    }
    const next = pages.filter((_, i) => i !== pageIdx);
    emitPages(
      next.length > 0
        ? next
        : [{ id: 'page_1', title: '', perPage: autoPerPage, photos: [] }]
    );
  };

  const handlePageTitleChange = (pageIdx: number, title: string) => {
    emitPages(pages.map((pg, i) => (i === pageIdx ? { ...pg, title } : pg)));
  };

  const handlePagePerPageChange = (pageIdx: number, perPage: number) => {
    emitPages(
      pages.map((pg, i) =>
        i === pageIdx ? { ...pg, perPage: normalizePhotosPerPage(perPage) } : pg
      )
    );
  };

  const uploadFiles = async (
    targetKey: string,
    pageIdx: number | 'auto',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const inputEl = e.currentTarget;
    const files = Array.from(inputEl.files || []);
    if (files.length === 0) return;

    setUploadingTarget(targetKey);
    setStatusNotice(null);
    let compressedCount = 0;

    try {
      const uploadedItems: SitePhotoItem[] = [];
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
          uploadedItems.push({ url: data.url });
        } else {
          alert(data.error || `อัปโหลดรูปภาพ "${rawFile.name}" ไม่สำเร็จ`);
        }
      }

      if (uploadedItems.length > 0) {
        const curPages = pagesRef.current.map((pg) => ({
          ...pg,
          photos: [...pg.photos],
        }));

        if (pageIdx === 'auto') {
          const all = [...curPages.flatMap((pg) => pg.photos), ...uploadedItems];
          const tempPages: SitePhotoBoardPage[] = [
            { id: 'page_1', title: '', perPage: autoPerPage, photos: all },
          ];
          emitPages(autoDistributeBoardPages(tempPages, autoPerPage), autoPerPage);
        } else {
          if (curPages[pageIdx]) {
            curPages[pageIdx].photos.push(...uploadedItems);
          }
          emitPages(curPages);
        }
      }

      if (compressedCount > 0) {
        setStatusNotice(`ย่อขนาดรูปที่ใหญ่เกิน 4 MB ให้อัตโนมัติ ${compressedCount} รูปเรียบร้อย`);
        setTimeout(() => setStatusNotice(null), 4000);
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ');
    } finally {
      setUploadingTarget(null);
      inputEl.value = '';
    }
  };

  const handleRemovePhoto = (pageIdx: number, photoIdx: number) => {
    const next = pages.map((pg, i) =>
      i === pageIdx ? { ...pg, photos: pg.photos.filter((_, p) => p !== photoIdx) } : pg
    );
    emitPages(next);
  };

  const handleUpdatePhotoField = (
    pageIdx: number,
    photoIdx: number,
    patch: Partial<SitePhotoItem>
  ) => {
    const next = pages.map((pg, i) => {
      if (i !== pageIdx) return pg;
      return {
        ...pg,
        photos: pg.photos.map((p, idx) => (idx === photoIdx ? { ...p, ...patch } : p)),
      };
    });
    emitPages(next);
  };

  const movePhoto = (
    fromPageIdx: number,
    fromPhotoIdx: number,
    toPageIdx: number,
    toPhotoIdx: number
  ) => {
    const next = pages.map((pg) => ({ ...pg, photos: [...pg.photos] }));
    const srcPage = next[fromPageIdx];
    const dstPage = next[toPageIdx];
    if (!srcPage || !dstPage) return;
    if (fromPhotoIdx < 0 || fromPhotoIdx >= srcPage.photos.length) return;

    const [moved] = srcPage.photos.splice(fromPhotoIdx, 1);
    let insertIdx = toPhotoIdx;
    if (fromPageIdx === toPageIdx && fromPhotoIdx < insertIdx) {
      insertIdx = Math.max(0, insertIdx - 1);
    }
    insertIdx = Math.max(0, Math.min(dstPage.photos.length, insertIdx));
    dstPage.photos.splice(insertIdx, 0, moved);
    emitPages(next);
  };

  const handleMoveWithinPage = (pageIdx: number, photoIdx: number, delta: -1 | 1) => {
    const target = photoIdx + delta;
    if (target < 0 || target >= pages[pageIdx].photos.length) return;
    const next = pages.map((pg) => ({ ...pg, photos: [...pg.photos] }));
    const list = next[pageIdx].photos;
    const [moved] = list.splice(photoIdx, 1);
    list.splice(target, 0, moved);
    emitPages(next);
  };

  // Drag & Drop handlers (supports reorder within page AND move across pages)
  const handlePhotoDragStart = (
    e: React.DragEvent,
    fromPageIdx: number,
    fromPhotoIdx: number
  ) => {
    setDragState({ fromPageIdx, fromPhotoIdx });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `${fromPageIdx}:${fromPhotoIdx}`);
  };

  const handlePhotoDragEnd = () => {
    setDragState(null);
    setDragOverPageIdx(null);
    setDragOverSlot(null);
  };

  const handlePageDragOver = (e: React.DragEvent, pageIdx: number) => {
    if (!dragState) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverPageIdx !== pageIdx) setDragOverPageIdx(pageIdx);
  };

  const handlePageDrop = (e: React.DragEvent, toPageIdx: number) => {
    e.preventDefault();
    if (!dragState) return;
    const toPhotoIdx = pages[toPageIdx]?.photos.length ?? 0;
    movePhoto(dragState.fromPageIdx, dragState.fromPhotoIdx, toPageIdx, toPhotoIdx);
    handlePhotoDragEnd();
  };

  const handleSlotDragOver = (
    e: React.DragEvent,
    pageIdx: number,
    photoIdx: number
  ) => {
    if (!dragState) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDragOverPageIdx(pageIdx);
    if (!dragOverSlot || dragOverSlot.pageIdx !== pageIdx || dragOverSlot.photoIdx !== photoIdx) {
      setDragOverSlot({ pageIdx, photoIdx });
    }
  };

  const handleSlotDrop = (
    e: React.DragEvent,
    toPageIdx: number,
    toPhotoIdx: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragState) return;
    if (dragState.fromPageIdx === toPageIdx && dragState.fromPhotoIdx === toPhotoIdx) {
      handlePhotoDragEnd();
      return;
    }
    movePhoto(dragState.fromPageIdx, dragState.fromPhotoIdx, toPageIdx, toPhotoIdx);
    handlePhotoDragEnd();
  };

  // Running photo number across all pages for clear "รูปที่ 1, 2, 3..." labels
  let globalPhotoCounter = 0;

  return (
    <div className="pt-4 border-t border-slate-100 space-y-4">
      {/* Board Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-blue-600" />
            <span>บอร์ดจัดหน้ากระดาษรูปภาพ (Photo Page Board)</span>
          </h4>
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 inline-flex items-center gap-1">
            <FileText className="w-3 h-3" />
            แนบแล้ว {totalPhotos} รูป · {nonEmptyPageCount || pages.length} หน้า A4
          </span>
          {savingStatus && (
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              {savingStatus}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Auto Distribute */}
          <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs">
            <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={autoPerPage}
              onChange={(e) => setAutoPerPage(normalizePhotosPerPage(e.target.value))}
              className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-bold text-blue-800 focus:outline-none cursor-pointer"
            >
              {BOARD_PHOTOS_PER_PAGE.map((n) => (
                <option key={n} value={n}>
                  {n} รูป
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAutoDistribute}
              disabled={totalPhotos === 0}
              className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold disabled:opacity-40 transition whitespace-nowrap"
              title="แบ่งรูปทั้งหมดลงแต่ละหน้าอัตโนมัติตามจำนวนที่เลือก"
            >
              จัดอัตโนมัติหน้าละ {autoPerPage} รูป
            </button>
          </div>

          {/* Global Upload */}
          <label
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition ${
              uploadingTarget === 'auto'
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadingTarget === 'auto' ? 'กำลังอัปโหลด...' : '+ อัปโหลดรูป'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploadingTarget !== null}
              onChange={(e) => uploadFiles('auto', 'auto', e)}
              className="hidden"
            />
          </label>

          {/* Add New A4 Page Frame */}
          <button
            type="button"
            onClick={handleAddPage}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5 text-blue-600" />
            <span>+ เพิ่มหน้ากระดาษใหม่</span>
          </button>

          {totalPhotos > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirm('คุณต้องการลบรูปภาพประกอบทั้งหมดใช่หรือไม่?')) return;
                emitPages([{ id: 'page_1', title: '', perPage: autoPerPage, photos: [] }], autoPerPage);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ลบทั้งหมด</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        💡 จับลากรูปภาพ (Drag &amp; Drop) เพื่อสลับตำแหน่งในหน้าเดียวกัน หรือลากข้ามไปวางในกรอบ <strong>หน้าแนบ</strong> อื่นได้ทันที · แต่ละหน้าตั้งจำนวนรูปได้อิสระ · คลิกใต้รูปเพื่อพิมพ์คำอธิบาย · กด <strong>&quot;วาด&quot;</strong> มุมขวาบนของรูปเพื่อวาด/พิมพ์ข้อความลงบนรูป
      </p>

      {statusNotice && (
        <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
          {statusNotice}
        </div>
      )}

      {/* Visual A4 Page Frames Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {pages.map((pg, pageIdx) => {
          const perPage = normalizePhotosPerPage(pg.perPage);
          const isPageDropTarget = dragOverPageIdx === pageIdx;
          const gridClass =
            perPage <= 1
              ? 'grid-cols-1'
              : perPage === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : perPage <= 4
              ? 'grid-cols-2'
              : 'grid-cols-2 sm:grid-cols-3';

          const thumbHeightClass =
            perPage <= 1 ? 'h-64' : perPage === 2 ? 'h-44' : perPage <= 4 ? 'h-36' : 'h-28';

          return (
            <div
              key={pg.id}
              onDragOver={(e) => handlePageDragOver(e, pageIdx)}
              onDragLeave={() => {
                if (dragOverPageIdx === pageIdx) setDragOverPageIdx(null);
              }}
              onDrop={(e) => handlePageDrop(e, pageIdx)}
              className={`rounded-2xl border-2 transition-all bg-white shadow-sm flex flex-col overflow-hidden ${
                isPageDropTarget
                  ? 'border-blue-500 ring-4 ring-blue-100 bg-blue-50/20'
                  : 'border-slate-300'
              }`}
            >
              {/* A4 Page Frame Header */}
              <div className="px-3.5 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#002060] text-white text-[11px] font-bold shrink-0">
                  หน้าแนบ {pageIdx + 1}
                </span>

                <input
                  type="text"
                  value={pg.title}
                  onChange={(e) => handlePageTitleChange(pageIdx, e.target.value)}
                  placeholder="ชื่อหัวข้อหน้านี้ (เว้นว่างได้)"
                  className="flex-1 min-w-[120px] border border-slate-300 rounded-md px-2 py-1 text-xs bg-white font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500"
                />

                {/* Per-page independent layout selector */}
                <select
                  value={perPage}
                  onChange={(e) => handlePagePerPageChange(pageIdx, Number(e.target.value))}
                  aria-label={`จำนวนรูปหน้าแนบ ${pageIdx + 1}`}
                  className="border border-slate-300 rounded-md px-1.5 py-1 text-[11px] font-bold text-blue-800 bg-white focus:outline-none cursor-pointer"
                >
                  {BOARD_PHOTOS_PER_PAGE.map((n) => (
                    <option key={n} value={n}>
                      {n === 4 ? '4 รูป (2×2)' : n === 6 ? '6 รูป (2×3)' : `${n} รูป`}
                    </option>
                  ))}
                  {!BOARD_PHOTOS_PER_PAGE.includes(perPage as 1 | 2 | 3 | 4 | 6) && (
                    <option value={perPage}>{perPage} รูป</option>
                  )}
                </select>

                <label
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition ${
                    uploadingTarget === `page-${pageIdx}`
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                  }`}
                >
                  <Upload className="w-3 h-3" />
                  <span>{uploadingTarget === `page-${pageIdx}` ? 'กำลังอัปโหลด...' : '+ เพิ่มรูปหน้านี้'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingTarget !== null}
                    onChange={(e) => uploadFiles(`page-${pageIdx}`, pageIdx, e)}
                    className="hidden"
                  />
                </label>

                {pages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemovePage(pageIdx)}
                    className="p-1 rounded-md text-rose-600 hover:bg-rose-100 border border-rose-200 bg-white transition"
                    title={`ลบหน้าแนบ ${pageIdx + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* A4 Sheet Body Drop Zone */}
              <div className="p-3.5 flex-1 min-h-[260px] flex flex-col bg-slate-50/40">
                {pg.photos.length === 0 ? (
                  <div className="flex-1 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center p-6 text-center text-slate-400 text-xs">
                    <Camera className="w-8 h-8 mb-1.5 opacity-60" />
                    <div className="font-semibold text-slate-600">
                      ลากรูปจากหน้าอื่นมาวางที่นี่ หรือกด &quot;+ เพิ่มรูปหน้านี้&quot;
                    </div>
                    <div className="text-[11px] mt-0.5">
                      ขนาดหน้านี้: {perPage} รูป / หน้า A4
                    </div>
                  </div>
                ) : (
                  <div className={`grid ${gridClass} gap-3`}>
                    {pg.photos.map((photo, pIdx) => {
                      globalPhotoCounter += 1;
                      const displayNo = globalPhotoCounter;
                      const isDraggingThis =
                        dragState?.fromPageIdx === pageIdx && dragState?.fromPhotoIdx === pIdx;
                      const isSlotTarget =
                        dragOverSlot?.pageIdx === pageIdx && dragOverSlot?.photoIdx === pIdx;

                      return (
                        <div
                          key={`${photo.url}-${pIdx}`}
                          draggable
                          onDragStart={(e) => handlePhotoDragStart(e, pageIdx, pIdx)}
                          onDragEnd={handlePhotoDragEnd}
                          onDragOver={(e) => handleSlotDragOver(e, pageIdx, pIdx)}
                          onDrop={(e) => handleSlotDrop(e, pageIdx, pIdx)}
                          className={`bg-white p-2 rounded-xl border transition flex flex-col gap-1.5 cursor-grab active:cursor-grabbing ${
                            isDraggingThis
                              ? 'opacity-40 border-blue-400 scale-[0.98]'
                              : isSlotTarget
                              ? 'border-blue-600 ring-2 ring-blue-300'
                              : 'border-slate-200 hover:border-blue-300 shadow-2xs'
                          }`}
                        >
                          {/* Photo frame with top-right Draw button */}
                          <div className={`relative w-full ${thumbHeightClass} rounded-lg overflow-hidden bg-slate-50 border border-slate-200 flex items-center justify-center`}>
                            <img
                              src={photo.url}
                              alt={photo.caption || `รูปที่ ${displayNo}`}
                              className="w-full h-full object-contain pointer-events-none select-none"
                            />

                            {/* Top-left drag handle + photo number */}
                            <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 bg-slate-900/75 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                              <GripVertical className="w-2.5 h-2.5 opacity-80" />
                              รูปที่ {displayNo}
                            </span>

                            {/* Top-right วาด button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnnotating({ pageIdx, photoIdx: pIdx, photo });
                              }}
                              className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold shadow-sm transition"
                              title="วาด / วงจุด / เขียนข้อความลงบนรูป"
                            >
                              <PenTool className="w-2.5 h-2.5" />
                              วาด
                            </button>

                            {photo.originalUrl && photo.originalUrl !== photo.url && (
                              <span className="absolute bottom-1.5 left-1.5 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                วาดแล้ว
                              </span>
                            )}
                          </div>

                          {/* Click directly under photo to type caption */}
                          <input
                            type="text"
                            value={photo.caption || ''}
                            onChange={(e) =>
                              handleUpdatePhotoField(pageIdx, pIdx, { caption: e.target.value })
                            }
                            placeholder={`รูปที่ ${displayNo} (คลิกพิมพ์คำอธิบาย...)`}
                            className="w-full text-[11px] text-slate-800 placeholder:text-slate-400 bg-slate-50/70 hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-blue-500 rounded-md px-2 py-1 text-center focus:outline-none transition"
                          />

                          {/* Compact Reorder / Delete footer */}
                          <div className="flex items-center justify-between pt-0.5 border-t border-slate-100">
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleMoveWithinPage(pageIdx, pIdx, -1)}
                                disabled={pIdx === 0}
                                className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 transition"
                                title="เลื่อนไปก่อนหน้า"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveWithinPage(pageIdx, pIdx, 1)}
                                disabled={pIdx >= pg.photos.length - 1}
                                className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 transition"
                                title="เลื่อนไปถัดไป"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {pg.photos.length > perPage ? 'เกินโควตาหน้า' : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(pageIdx, pIdx)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="ลบรูปนี้"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Subtle A4 footer indicator */}
              <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                <span>หน้าแนบ {pageIdx + 1} / {pages.length}</span>
                <span>{pg.photos.length} รูป (ตั้งค่าหน้าละ {perPage} รูป)</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Draw / Annotate Modal */}
      {annotating && (
        <PhotoAnnotatorModal
          isOpen={true}
          imageUrl={annotating.photo.url}
          originalUrl={annotating.photo.originalUrl}
          onClose={() => setAnnotating(null)}
          onSave={(newUrl) => {
            handleUpdatePhotoField(annotating.pageIdx, annotating.photoIdx, {
              url: newUrl,
              originalUrl: annotating.photo.originalUrl || annotating.photo.url,
            });
          }}
        />
      )}
    </div>
  );
}
