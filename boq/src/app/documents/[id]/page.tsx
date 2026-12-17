'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { StatusBadge, DocTypeBadge, RevisionBadge } from '@/components/StatusBadge';
import { parseSitePhotos, parseSitePhotoSections, serializeSitePhotoSections } from '@/lib/photoUtils';
import { compressImageIfNeeded } from '@/lib/imageCompress';
import { parseAttachments, serializeAttachments, AttachmentItem } from '@/lib/attachmentUtils';
import { canManageDocuments, canViewCosts, canViewProfit } from '@/lib/roles';
import { ReferenceAttachmentsCard, uploadAttachmentFiles } from '@/components/ReferenceAttachments';
import {
  FileText,
  Edit3,
  Copy,
  GitBranch,
  Printer,
  History,
  Layers,
  Building,
  MapPin,
  Calendar,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Trash2,
  Camera,
  Paperclip,
  ExternalLink,
  FileDown,
  Plus,
} from 'lucide-react';

export default function DocumentDetailPage() {
  const { id } = useParams() as { id: string };
  const { user, loading } = useAuth();
  const router = useRouter();

  const [document, setDocument] = useState<any>(null);
  const [selectedRevisionId, setSelectedRevisionId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'boq' | 'revisions' | 'audit'>('boq');
  const [fetching, setFetching] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Status Change Dropdown
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [showSystemDetails, setShowSystemDetails] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEditDocument) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingPhoto(true);
    try {
      const uploadedUrls: string[] = [];
      for (const rawFile of files) {
        const { file } = await compressImageIfNeeded(rawFile);
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        if (res.status === 413) {
          alert(`ไฟล์ "${rawFile.name}" มีขนาดใหญ่เกินกว่าที่เซิร์ฟเวอร์รองรับแม้หลังย่อขนาดแล้ว (ไม่เกิน 4 MB)`);
          continue;
        }
        const data = await res.json();
        if (res.ok && data.url) {
          uploadedUrls.push(data.url);
        } else {
          alert(data.error || `อัปโหลดรูปภาพ "${rawFile.name}" ไม่สำเร็จ`);
        }
      }

      if (uploadedUrls.length > 0) {
        const targetRev = document?.revisions?.find((r: any) => r.id === selectedRevisionId) || document?.revisions?.[0];
        const existingSections = parseSitePhotoSections(targetRev?.sitePhotoUrl);
        const nextSections =
          existingSections.length > 0
            ? existingSections.map((sec, idx) =>
                idx === existingSections.length - 1
                  ? { ...sec, photos: [...sec.photos, ...uploadedUrls] }
                  : sec
              )
            : [{ title: '', photos: uploadedUrls }];

        const serialized = serializeSitePhotoSections(nextSections);

        // Optimistically update document in memory so scroll position never jumps!
        setDocument((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            revisions: (prev.revisions || []).map((r: any) =>
              r.id === targetRev?.id ? { ...r, sitePhotoUrl: serialized } : r
            ),
          };
        });

        const saveRes = await fetch(`/api/documents/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            revisionId: targetRev?.id,
            sitePhotoUrl: serialized,
          }),
        });
        if (saveRes.ok) {
          await fetchDocument(false); // Silent background refresh
        } else {
          alert('ไม่สามารถบันทึกรูปภาพลงเอกสารได้');
          await fetchDocument(false);
        }
      } else {
        alert('อัปโหลดรูปภาพล้มเหลว');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemoveSpecificPhoto = async (indexToRemove: number) => {
    if (!canEditDocument) return;
    if (!confirm('คุณต้องการลบรูปภาพประกอบนี้ใช่หรือไม่?')) return;
    setUploadingPhoto(true);
    try {
      const targetRev = document?.revisions?.find((r: any) => r.id === selectedRevisionId) || document?.revisions?.[0];
      const sections = parseSitePhotoSections(targetRev?.sitePhotoUrl);
      let cursor = 0;
      const nextSections = sections
        .map((sec) => ({
          ...sec,
          photos: sec.photos.filter(() => cursor++ !== indexToRemove),
        }))
        .filter((sec) => sec.photos.length > 0);
      const serialized = serializeSitePhotoSections(nextSections);

      // Optimistically update in memory
      setDocument((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          revisions: (prev.revisions || []).map((r: any) =>
            r.id === targetRev?.id ? { ...r, sitePhotoUrl: serialized } : r
          ),
        };
      });

      const saveRes = await fetch(`/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionId: targetRev?.id,
          sitePhotoUrl: serialized,
        }),
      });
      if (saveRes.ok) {
        await fetchDocument(false);
      } else {
        alert('ไม่สามารถลบรูปภาพได้');
        await fetchDocument(false);
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการลบรูปภาพ');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!confirm('คุณต้องการลบรูปภาพประกอบทั้งหมดใช่หรือไม่?')) return;
    setUploadingPhoto(true);
    try {
      const targetRev = document?.revisions?.find((r: any) => r.id === selectedRevisionId) || document?.revisions?.[0];

      // Optimistically update in memory
      setDocument((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          revisions: (prev.revisions || []).map((r: any) =>
            r.id === targetRev?.id ? { ...r, sitePhotoUrl: null } : r
          ),
        };
      });

      const saveRes = await fetch(`/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionId: targetRev?.id,
          sitePhotoUrl: null,
        }),
      });
      if (saveRes.ok) {
        await fetchDocument(false);
      } else {
        alert('ไม่สามารถลบรูปภาพได้');
        await fetchDocument(false);
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการลบรูปภาพ');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUploadAttachments = async (fileList: FileList) => {
    const targetRev =
      document?.revisions?.find((r: any) => r.id === selectedRevisionId) ||
      document?.revisions?.[0];
    const currentList = parseAttachments(targetRev);

    setUploadingAttachment(true);
    try {
      const { uploaded, errors } = await uploadAttachmentFiles(fileList, currentList.length);
      if (errors.length > 0) alert(errors.join('\n'));
      if (uploaded.length === 0) return;

      const nextList: AttachmentItem[] = [...currentList, ...uploaded];
      const first = nextList[0] || null;
      const serialized = serializeAttachments(nextList);

      setDocument((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          revisions: (prev.revisions || []).map((r: any) =>
            r.id === targetRev?.id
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

      const saveRes = await fetch(`/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionId: targetRev?.id,
          attachments: nextList,
        }),
      });
      if (saveRes.ok) {
        await fetchDocument(false);
      } else {
        alert('ไม่สามารถบันทึกไฟล์แนบลงเอกสารได้');
        await fetchDocument(false);
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const persistAttachmentList = async (targetRevId: string | undefined, nextList: AttachmentItem[], errMsg: string) => {
    const first = nextList[0] || null;
    const serialized = serializeAttachments(nextList);

    setUploadingAttachment(true);
    try {
      setDocument((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          revisions: (prev.revisions || []).map((r: any) =>
            r.id === targetRevId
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

      const saveRes = await fetch(`/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionId: targetRevId,
          attachments: nextList,
        }),
      });
      if (saveRes.ok) {
        await fetchDocument(false);
      } else {
        alert(errMsg);
        await fetchDocument(false);
      }
    } catch {
      alert(errMsg);
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleRemoveAttachmentAt = async (idxToRemove: number) => {
    const targetRev =
      document?.revisions?.find((r: any) => r.id === selectedRevisionId) ||
      document?.revisions?.[0];
    const currentList = parseAttachments(targetRev);
    const nextList = currentList.filter((_, idx) => idx !== idxToRemove);
    await persistAttachmentList(targetRev?.id, nextList, 'ไม่สามารถลบไฟล์แนบได้');
  };

  const handleSetPrimaryAttachment = async (idxToPromote: number) => {
    const targetRev =
      document?.revisions?.find((r: any) => r.id === selectedRevisionId) ||
      document?.revisions?.[0];
    const currentList = parseAttachments(targetRev);
    if (idxToPromote <= 0 || idxToPromote >= currentList.length) return;
    const nextList = [
      currentList[idxToPromote],
      ...currentList.filter((_, idx) => idx !== idxToPromote),
    ];
    await persistAttachmentList(targetRev?.id, nextList, 'ไม่สามารถตั้งไฟล์หลักได้');
  };

  const fetchDocument = async (showLoading = false) => {
    if (showLoading) setFetching(true);
    try {
      const res = await fetch(`/api/documents/${id}`);
      if (res.ok) {
        const data = await res.json();
        setDocument(data.document);
        // Preserve current selected revision if valid
        setSelectedRevisionId((prevId) => {
          if (prevId && data.document?.revisions?.some((r: any) => r.id === prevId)) {
            return prevId;
          }
          return data.document?.revisions?.[0]?.id || '';
        });
      } else {
        alert('ไม่พบเอกสารนี้');
        router.push('/documents');
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (showLoading) setFetching(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && id) fetchDocument(true);
  }, [user, loading, id]);

  const handleDuplicate = async () => {
    if (!confirm(`คุณต้องการทำสำเนาเอกสาร ${document?.documentNumber} เป็นเอกสารฉบับใหม่ใช่หรือไม่?`)) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/documents/${id}/duplicate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(`ทำสำเนาเรียบร้อย ได้รับเลขที่เอกสารใหม่: ${data.document.documentNumber}`);
        router.push(`/documents/${data.document.id}`);
      } else {
        alert(data.error || 'เกิดข้อผิดพลาดในการทำสำเนา');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!document) return;
    setStatusUpdating(true);
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          expectedVersion: document.version,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDocument((prev: any) => ({ ...prev, status: newStatus, version: prev.version + 1 }));
      } else if (res.status === 409) {
        alert(data.message || 'ข้อมูลขัดแย้งกับผู้ใช้อื่น กรุณารีเฟรช');
        fetchDocument();
      } else {
        alert(data.error || 'ไม่สามารถเปลี่ยนสถานะได้');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setStatusUpdating(false);
    }
  };

  if (loading || fetching || !user || !document) {
    return <div className="p-12 text-center text-slate-400">กำลังโหลดเอกสาร...</div>;
  }

  const canEditDocument = canManageDocuments(user?.role || '');
  const showCosts = canViewCosts(user?.role || '');
  const showProfit = canViewProfit(user?.role || '');

  // Active revision object
  const activeRev =
    document.revisions?.find((r: any) => r.id === selectedRevisionId) ||
    document.revisions?.[0];

  const isViewingLatest = activeRev?.isLatest ?? true;

  const hasCustomItems = (activeRev?.categories || []).some((c: any) =>
    (c.items || []).some((it: any) =>
      Boolean(it.description && it.description !== '-' && it.description !== 'หมวดที่ 1' && it.description.trim() !== '') ||
      (Number(it.materialPrice) || 0) > 0 ||
      (Number(it.laborPrice) || 0) > 0 ||
      (Number(it.amount) || 0) > 0
    )
  );
  const activeAttachments = parseAttachments(activeRev);
  const isAttachmentOnly = Boolean(activeAttachments.length > 0 && !hasCustomItems);

  return (
    <div className="flex-1 flex flex-col pb-20">
      <Header
        title={`${document.documentNumber} - ${document.title}`}
        subtitle={`${document.documentType === 'QUOTATION' ? 'ใบเสนอราคา' : 'BOQ'} | สร้างเมื่อ ${new Date(
          document.createdAt
        ).toLocaleDateString('th-TH')}`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {/* Status Selector */}
            {canEditDocument && <select
                value={document.status}
                disabled={statusUpdating}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white text-slate-800"
              >
                <option value="DRAFT">ร่างเอกสาร (Draft)</option>
                <option value="IN_PROGRESS">กำลังจัดทำ (In Progress)</option>
                <option value="PENDING_REVIEW">รอตรวจสอบ (Review)</option>
                <option value="APPROVED">อนุมัติแล้ว (Approved)</option>
                <option value="SENT">ส่งลูกค้าแล้ว (Sent)</option>
                <option value="ACCEPTED">ลูกค้ารับราคา (Accepted)</option>
                <option value="REJECTED">ปฏิเสธ (Rejected)</option>
                <option value="CANCELLED">ยกเลิก (Cancelled)</option>
              </select>}

            {/* Edit Button (Auto-Revision) */}
            {canEditDocument && <Link
              href={`/documents/${id}/edit`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
            >
              <Edit3 className="w-4 h-4" />
              แก้ไขเอกสาร (รัน Rev ใหม่)
            </Link>}

            {/* Compare Revisions */}
            {showCosts && (document.revisions || []).length > 1 && (
              <Link
                href={`/documents/${id}/compare?revA=${document.revisions[1].id}&revB=${document.revisions[0].id}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300"
              >
                <History className="w-4 h-4 text-slate-500" />
                เปรียบเทียบ Revision
              </Link>
            )}

            {/* Print / PDF Actions */}
            {isAttachmentOnly ? (
              <>
                <Link
                  href={`/documents/${id}/print?revId=${activeRev?.id}&view=attachment`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
                  title="เปิดดูไฟล์แนบต้นฉบับ"
                >
                  <Printer className="w-4 h-4" />
                  <span>ดู / พิมพ์ไฟล์แนบ ({activeAttachments.length})</span>
                </Link>

                <Link
                  href={`/documents/${id}/print?revId=${activeRev?.id}&view=form`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300"
                  title="พิมพ์แบบฟอร์มใบเสนอราคาของระบบ"
                >
                  <FileText className="w-4 h-4 text-slate-500" />
                  <span>แบบฟอร์มระบบ</span>
                </Link>
              </>
            ) : (
              <Link
                href={`/documents/${id}/print?revId=${activeRev?.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs"
              >
                <Printer className="w-4 h-4" />
                พิมพ์ / ส่งออก PDF
              </Link>
            )}
          </div>
        }
      />

      <div className="p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* Revision Switcher Banner */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              กำลังดูเวอร์ชัน:
            </span>
            <select
              value={selectedRevisionId}
              onChange={(e) => setSelectedRevisionId(e.target.value)}
              className="border-2 border-blue-600 rounded-lg px-3 py-1.5 text-xs font-bold bg-blue-50 text-blue-950 focus:outline-none"
            >
              {document.revisions?.map((rev: any) => (
                <option key={rev.id} value={rev.id}>
                  {rev.revisionCode} {rev.isLatest ? '(ฉบับล่าสุด)' : ''} - {rev.revisionReason}
                  {showCosts ? ` (฿${rev.grandTotal?.toLocaleString('th-TH')})` : ''}
                </option>
              ))}
            </select>

            <RevisionBadge code={activeRev?.revisionCode || 'Rev.00'} isLatest={isViewingLatest} />
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>
              ผู้สร้าง Revision: <strong className="text-slate-800">{activeRev?.createdBy?.name}</strong>
            </span>
            <span>•</span>
            <span>
              วันที่จัดทำ: {new Date(activeRev?.documentDate).toLocaleDateString('th-TH')}
            </span>
          </div>
        </div>

        {/* Warning banner if looking at an older revision */}
        {!isViewingLatest && (
          <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                คุณกำลังเปิดดูข้อมูลย้อนหลังของ <strong>{activeRev?.revisionCode}</strong>{' '}
                (ข้อมูลถูกล็อคถาวร ยอดเงินและรายการจะไม่มีวันเปลี่ยนแปลง)
              </span>
            </div>
            <button
              onClick={() => setSelectedRevisionId(document.revisions[0].id)}
              className="font-bold underline text-blue-700 hover:text-blue-900"
            >
              กลับไปดูฉบับล่าสุด ({document.latestRevisionCode})
            </button>
          </div>
        )}

        {/* Info Header Card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-xs">
            <div>
              <span className="text-slate-400 font-semibold block mb-0.5">ประเภทเอกสาร</span>
              <DocTypeBadge type={document.documentType} />
              <div className="mt-2 text-slate-500">
                สถานะ: <StatusBadge status={document.status} />
              </div>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block mb-0.5">ลูกค้า / ผู้สั่งจ้าง</span>
              <div className="font-bold text-slate-800 text-sm">
                {document.customerName || document.customer?.name || '-'}
              </div>
              <div className="text-slate-500 mt-0.5">
                เลขประจำตัวผู้เสียภาษี: {document.customerTaxId || document.customer?.taxId || '-'}
              </div>
              <div className="text-slate-500 truncate mt-0.5">
                ที่อยู่: {document.customerAddress || document.customer?.address || '-'}
              </div>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block mb-0.5">สถานที่ปฏิบัติงาน</span>
              <div className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-400" />
                {document.workingLocation || document.location?.name || '-'}
              </div>
            </div>

            <div>
              <span className="text-slate-400 font-semibold block mb-0.5">การทำงานร่วมกัน</span>
              <div className="text-slate-700">
                ผู้จัดทำ:{' '}
                <strong className="text-slate-900">{document.createdBy?.name}</strong>
              </div>
              <div className="text-slate-600 mt-0.5">
                แก้ไขล่าสุดโดย: {document.updatedBy?.name}
              </div>
              <div className="text-slate-400 mt-0.5">
                เวอร์ชันข้อมูล: v{document.version} (Optimistic Locking Protected)
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 flex items-center gap-6 text-sm font-semibold">
          <button
            onClick={() => setActiveTab('boq')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'boq'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isAttachmentOnly ? (
              <>
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>📄 ไฟล์แนบ ({activeAttachments.length})</span>
              </>
            ) : (
              <>
                <Layers className="w-4 h-4" />
                <span>ตารางรายการ BOQ และราคา</span>
              </>
            )}
          </button>
          <button
            onClick={() => setActiveTab('revisions')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'revisions'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            ประวัติ Revision ({document.revisions?.length})
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'audit'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            บันทึก Audit Logs ({document.auditLogs?.length})
          </button>
        </div>

        {/* Tab 1: BOQ Items & Financial Summary */}
        {activeTab === 'boq' && (
          <div className="space-y-6">
            {/* Reference Attachments Section */}
            <ReferenceAttachmentsCard
              attachments={activeAttachments}
              canEdit={canEditDocument}
              uploading={uploadingAttachment}
              onUploadFiles={handleUploadAttachments}
              onRemove={handleRemoveAttachmentAt}
              onSetPrimary={handleSetPrimaryAttachment}
            />

            {/* BOQ Table, Terms, Calculations, Signatures - Hidden if it's an attachment-only document */}
            {(!isAttachmentOnly || showSystemDetails) ? (
              <>
                {isAttachmentOnly && showSystemDetails && (
                  <div className="flex justify-between items-center bg-blue-50 border border-blue-200 p-3 rounded-xl mb-4">
                    <span className="text-xs font-bold text-blue-900">
                      แบบฟอร์มตารางระบบและข้อมูลลายเซ็น:
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSystemDetails(false)}
                      className="text-xs text-blue-700 font-bold hover:underline"
                    >
                      ✕ ซ่อนตารางระบบ
                    </button>
                  </div>
                )}
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900">
                  รายการงานในฉบับ {activeRev?.revisionCode} (เหตุผล: {activeRev?.revisionReason})
                </h3>
                <span className="text-xs text-slate-500">
                  หน่วยเงิน: บาท (THB)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                      <th className="p-2.5 text-center w-12">ลำดับ</th>
                      <th className="p-2.5 text-left min-w-[260px]">รายการ / รายละเอียดงาน</th>
                      <th className="p-2.5 text-center w-16">หน่วย</th>
                      <th className="p-2.5 text-right w-16">จำนวน</th>
                      {showCosts && <>
                        <th className="p-2.5 text-center bg-blue-50 border-l border-blue-200" colSpan={2}>
                          Material Charge (ค่าวัสดุ)
                        </th>
                        <th className="p-2.5 text-center bg-emerald-50 border-l border-emerald-200" colSpan={2}>
                          Labour Charge (ค่าแรง)
                        </th>
                        <th className="p-2.5 text-right w-28 border-l border-slate-200">Total (รวมเงิน)</th>
                      </>}
                    </tr>
                    <tr className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 text-[11px]">
                      <th colSpan={4}></th>
                      {showCosts && <>
                        <th className="p-1.5 text-right w-24 bg-blue-50/50 border-l border-blue-200">ราคา/หน่วย</th>
                        <th className="p-1.5 text-right w-24 bg-blue-50/50">รวมค่าของ</th>
                        <th className="p-1.5 text-right w-24 bg-emerald-50/50 border-l border-emerald-200">ราคา/หน่วย</th>
                        <th className="p-1.5 text-right w-24 bg-emerald-50/50">รวมค่าแรง</th>
                        <th></th>
                      </>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeRev?.categories || []).map((cat: any, cIdx: number) => {
                      const items = cat.items || [];
                      const catTitle = (cat.name || '').trim();
                      const isSingleSelfItem =
                        items.length === 1 &&
                        (!items[0].description?.trim() || items[0].description.trim() === catTitle);

                      if (isSingleSelfItem) {
                        const it = items[0];
                        const matAmt =
                          it.materialAmount !== undefined && it.materialAmount !== null
                            ? it.materialAmount
                            : (it.quantity || 1) * (it.materialPrice || 0);
                        const labAmt =
                          it.laborAmount !== undefined && it.laborAmount !== null
                            ? it.laborAmount
                            : (it.quantity || 1) * (it.laborPrice || 0);

                        return (
                          <tr key={cat.id || cIdx} className="hover:bg-slate-50 transition font-semibold text-slate-900">
                            <td className="p-2.5 text-center font-mono text-slate-900">
                              {cIdx + 1}
                            </td>
                            <td className="p-2.5 font-bold text-slate-900 whitespace-pre-wrap">
                              {catTitle || it.description}
                              {it.specification && (
                                <div className="font-normal text-slate-600 text-[11px] mt-0.5 whitespace-pre-wrap">
                                  {it.specification}
                                </div>
                              )}
                            </td>
                            <td className="p-2.5 text-center font-normal text-slate-600">{it.unit || 'JOB'}</td>
                            <td className="p-2.5 text-right font-mono font-normal text-slate-800">
                              {it.quantity}
                            </td>
                            {showCosts && <>
                              <td className="p-2.5 text-right font-mono font-normal bg-blue-50/20 border-l border-blue-100 text-slate-700">
                                {it.materialPrice > 0 ? it.materialPrice.toLocaleString('th-TH') : '-'}
                              </td>
                              <td className="p-2.5 text-right font-mono font-normal bg-blue-50/20 text-slate-800">
                                {matAmt > 0 ? matAmt.toLocaleString('th-TH') : '-'}
                              </td>
                              <td className="p-2.5 text-right font-mono font-normal bg-emerald-50/20 border-l border-emerald-100 text-slate-700">
                                {it.laborPrice > 0 ? it.laborPrice.toLocaleString('th-TH') : '-'}
                              </td>
                              <td className="p-2.5 text-right font-mono font-normal bg-emerald-50/20 text-slate-800">
                                {labAmt > 0 ? labAmt.toLocaleString('th-TH') : '-'}
                              </td>
                              <td className="p-2.5 text-right font-mono font-bold text-slate-900 border-l border-slate-200">
                                ฿{it.amount?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                              </td>
                            </>}
                          </tr>
                        );
                      }

                      return (
                        <React.Fragment key={cat.id || cIdx}>
                          <tr className="bg-slate-100/80 font-bold text-slate-900 border-t border-b border-slate-200">
                            <td className="p-2.5 text-center font-mono text-slate-900">
                              {cIdx + 1}
                            </td>
                            <td colSpan={showCosts ? 7 : 3} className="p-2.5">
                              {cat.name}
                            </td>
                            {showCosts && <td className="p-2.5 text-right font-mono text-blue-900">
                              ฿{cat.subtotal?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                            </td>}
                          </tr>

                          {items.map((it: any) => {
                            const matAmt = it.materialAmount !== undefined && it.materialAmount !== null
                              ? it.materialAmount
                              : ((it.quantity || 1) * (it.materialPrice || 0));
                            const labAmt = it.laborAmount !== undefined && it.laborAmount !== null
                              ? it.laborAmount
                              : ((it.quantity || 1) * (it.laborPrice || 0));

                            const rawDesc = (it.description || '').trim();
                            const isSelfRow = rawDesc === catTitle;
                            const displayDesc =
                              isSelfRow || !rawDesc
                                ? rawDesc
                                : rawDesc.startsWith('-') || rawDesc.startsWith('•')
                                ? rawDesc
                                : `- ${rawDesc}`;

                            return (
                              <tr key={it.id} className="hover:bg-slate-50 transition">
                                <td className="p-2.5 text-center text-slate-400 font-mono">
                                  {/* Sub-items do not show separate numbering */}
                                </td>
                                <td className={`p-2.5 text-slate-900 whitespace-pre-wrap ${isSelfRow ? 'font-bold' : 'font-normal pl-5'}`}>
                                  {displayDesc}
                                  {it.specification && (
                                    <div className="text-slate-500 text-[11px] mt-0.5 pl-2 whitespace-pre-wrap">
                                      {it.specification}
                                    </div>
                                  )}
                                </td>
                                <td className="p-2.5 text-center text-slate-600">{it.unit || 'JOB'}</td>
                                <td className="p-2.5 text-right font-mono text-slate-800">
                                  {it.quantity}
                                </td>
                                {showCosts && <>
                                  <td className="p-2.5 text-right font-mono bg-blue-50/20 border-l border-blue-100 text-slate-700">
                                    {it.materialPrice > 0 ? it.materialPrice.toLocaleString('th-TH') : '-'}
                                  </td>
                                  <td className="p-2.5 text-right font-mono bg-blue-50/20 text-slate-800">
                                    {matAmt > 0 ? matAmt.toLocaleString('th-TH') : '-'}
                                  </td>
                                  <td className="p-2.5 text-right font-mono bg-emerald-50/20 border-l border-emerald-100 text-slate-700">
                                    {it.laborPrice > 0 ? it.laborPrice.toLocaleString('th-TH') : '-'}
                                  </td>
                                  <td className="p-2.5 text-right font-mono bg-emerald-50/20 text-slate-800">
                                    {labAmt > 0 ? labAmt.toLocaleString('th-TH') : '-'}
                                  </td>
                                  <td className="p-2.5 text-right font-mono font-bold text-slate-900 border-l border-slate-200">
                                    ฿{it.amount?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                                  </td>
                                </>}
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial Summary & Commercial Terms */}
            <div className={`grid grid-cols-1 ${showCosts ? 'md:grid-cols-2' : ''} gap-6`}>
              {/* Terms */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3 text-xs">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">
                  เงื่อนไขและข้อกำหนด
                </h4>
                <div>
                  <span className="text-slate-400 font-semibold block">ระยะเวลาดำเนินงาน:</span>
                  <span className="text-slate-800 font-medium">
                    {activeRev?.executionDuration || 'ตามที่ตกลงในสัญญา'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">ระยะเวลารับประกัน:</span>
                  <span className="text-slate-800 font-medium">
                    {activeRev?.warrantyDuration || '1 ปี นับจากวันส่งมอบงาน'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">เงื่อนไขการชำระเงิน:</span>
                  <span className="text-slate-800 font-medium">
                    {activeRev?.paymentTerms || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">หมายเหตุ:</span>
                  <span className="text-slate-600">{activeRev?.notes || '-'}</span>
                </div>
              </div>

              {/* Calculations breakdown */}
              {showCosts && <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-2.5 text-xs">
                {(Number(activeRev?.contractYears) || 1) > 1 && (
                  <>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-600">รวมราคา 1 ปี:</span>
                      <span className="font-mono font-bold text-slate-800">
                        ฿{(Math.round(((Number(activeRev?.subtotal) || 0) / Number(activeRev?.contractYears)) * 100) / 100).toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 bg-amber-50/70 px-1.5 rounded">
                      <span className="text-amber-900 font-semibold">รวมเงิน {activeRev.contractYears} ปี:</span>
                      <span className="font-mono font-bold text-amber-900">
                        ฿{activeRev?.subtotal?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">ค่าใช้จ่ายทั้งหมด (Subtotal):</span>
                  <span className="font-mono font-bold text-slate-800">
                    ฿{activeRev?.subtotal?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                {showProfit && <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">
                    ค่าดำเนินการและผลกำไร ({activeRev?.overheadRate || 10}%):
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    ฿{(activeRev?.overheadAmount || 0)?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>}

                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">ราคารวมทั้งหมด (Total Before VAT):</span>
                  <span className="font-mono font-bold text-slate-800">
                    ฿{activeRev?.totalBeforeVat?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-600">ภาษีมูลค่าเพิ่ม VAT {activeRev?.vatRate}%:</span>
                  <span className="font-mono font-bold text-slate-800">
                    ฿{activeRev?.vatAmount?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex justify-between py-2 border-t-2 border-slate-300 text-sm">
                  <span className="font-bold text-slate-900">รวมยอดเงินทั้งหมด (Grand Total):</span>
                  <span className="font-mono font-extrabold text-blue-900 text-base">
                    ฿{activeRev?.grandTotal?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="p-2.5 rounded bg-blue-50 border border-blue-200 text-blue-950 font-medium text-center">
                  ({activeRev?.thaiBahtText})
                </div>
                </div>}
            </div>

            {/* Signature Boxes (Matching authentic print format) */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  ผู้ลงนามในเอกสารและลายเซ็นดิจิทัล (Signatures)
                </h4>
                {canEditDocument && <Link
                  href={`/documents/${id}/edit`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>แก้ไขผู้ลงนาม/วันที่/ลายเซ็น</span>
                </Link>}
              </div>

              <div className="border border-slate-800 grid grid-cols-1 md:grid-cols-2 text-center text-xs divide-y md:divide-y-0 md:divide-x divide-slate-800 bg-white">
                {/* Col 1: ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น */}
                <div className="p-4 flex flex-col justify-between min-h-[140px]">
                  <div className="font-bold text-slate-900">ยืนยันการสั่งซื้อสินค้าตามรายการข้างต้น</div>
                  <div className="my-auto flex flex-col items-center justify-center pt-2">
                    {activeRev?.clientSignatureUrl ? (
                      <img
                        src={activeRev.clientSignatureUrl}
                        alt="Client Signature"
                        className="h-10 object-contain mb-1"
                      />
                    ) : activeRev?.clientSignerName ? (
                      <div className="font-bold text-slate-800 text-xs mb-1">{activeRev.clientSignerName}</div>
                    ) : null}
                    <div className="w-full border-b border-dashed border-slate-400 max-w-[190px] mt-1"></div>
                    <div className="font-bold text-slate-900 mt-1">ผู้อนุมัติการสั่งซื้อ</div>
                  </div>
                  <div className="mt-auto flex items-end justify-start pl-4 gap-1.5 w-full max-w-[220px] mx-auto text-[11px] text-slate-700">
                    <span className="shrink-0 pb-0.5">วันที่</span>
                    <div className="flex-1 border-b border-dotted border-slate-400 relative flex items-center justify-center h-4">
                      {activeRev?.clientSignedDate ? (
                        <span className="font-mono text-xs text-slate-800 absolute bottom-0.5 text-center">
                          {new Date(activeRev.clientSignedDate).toLocaleDateString('th-TH')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Col 2: ผู้มีอำนาจลงนาม (AUTHORIZED SIGNATURE) */}
                <div className="p-4 flex flex-col justify-between min-h-[140px]">
                  <div className="my-auto flex flex-col items-center justify-center">
                    {activeRev?.approvedSignatureUrl ? (
                      <img
                        src={activeRev.approvedSignatureUrl}
                        alt="Signature"
                        className="h-11 object-contain mb-1"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="h-11"></div>
                    )}
                    <div className="font-semibold text-slate-900 text-xs">
                      (  {activeRev?.approvedBy || 'นายเด่นศักดิ์ พูลเพิ่ม'}  )
                    </div>
                    <div className="font-bold text-slate-900 text-xs mt-0.5">ผู้มีอำนาจลงนาม</div>
                    <div className="font-bold text-slate-800 text-[11px] mt-0.5">(AUTHORIZED SIGNATURE)</div>
                  </div>
                </div>
              </div>
            </div>
            </>
            ) : (
              <div className="text-center pt-2 pb-2">
                <button
                  type="button"
                  onClick={() => setShowSystemDetails(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 text-xs font-semibold border border-slate-300 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>แสดงแบบฟอร์มตารางระบบและลายเซ็นเพิ่มเติม (Advanced)</span>
                </button>
              </div>
            )}

            {/* Attached Photo Section (Site / Equipment Photo) */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
                <div>
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                    <Camera className="w-4 h-4 text-blue-600" />
                    รูปภาพประกอบหน้างาน / อุปกรณ์ (แนบได้หลายรูป)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    รูปภาพเหล่านี้จะไปแสดงผลในใบเสนอราคาและเอกสารแนบ PDF อัตโนมัติ
                  </p>
                </div>

                {canEditDocument && (
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'กำลังอัปโหลด...' : '+ เพิ่มรูปภาพ (เลือกได้หลายรูป)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  {parseSitePhotos(activeRev?.sitePhotoUrl).length > 0 && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold transition"
                      title="ลบรูปภาพประกอบทั้งหมด"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบทั้งหมด</span>
                    </button>
                  )}
                </div>
                )}
              </div>

              {parseSitePhotoSections(activeRev?.sitePhotoUrl).length > 0 ? (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span>ภาพถ่ายหน้างานทั้งหมด ({parseSitePhotos(activeRev?.sitePhotoUrl).length} รูป)</span>
                    <span className="text-[11px] text-slate-400">คลิกที่รูปเพื่อเปิดดูรูปใหญ่</span>
                  </div>
                  {(() => {
                    let globalIdx = 0;
                    const sections = parseSitePhotoSections(activeRev?.sitePhotoUrl);
                    return sections.map((sec, sIdx) => (
                      <div key={sIdx} className="space-y-2">
                        {sec.title && (
                          <div className="text-xs font-bold text-slate-800 bg-white px-3 py-1.5 rounded-lg border border-slate-200 inline-block">
                            {sec.title}
                          </div>
                        )}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                          {sec.photos.map((photoUrl, localIdx) => {
                            const flatIdx = globalIdx++;
                            return (
                              <div key={flatIdx} className="relative group bg-white p-2 rounded-xl border border-slate-200 shadow-2xs hover:shadow-md transition">
                                <a href={photoUrl} target="_blank" rel="noreferrer" className="block w-full h-36 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                                  <img
                                    src={photoUrl}
                                    alt={`รูปภาพประกอบ ${flatIdx + 1}`}
                                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                                  />
                                </a>
                                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 px-0.5">
                                  <span className="font-semibold text-slate-700">รูปที่ {localIdx + 1}</span>
                                  {canEditDocument && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSpecificPhoto(flatIdx)}
                                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                      title="ลบรูปนี้"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              ) : (
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center bg-slate-50/50">
                  <ImageIcon className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                  <div className="text-xs font-semibold text-slate-700">
                    ยังไม่มีรูปภาพประกอบสำหรับเอกสารนี้
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 mb-3">
                    สามารถใส่รูปภาพหน้างาน อุปกรณ์ หรือรูปสถานที่ปฏิบัติงานเพื่อแนบท้ายใบเสนอราคาได้
                  </p>
                  {canEditDocument && (
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'กำลังอัปโหลด...' : 'คลิกเพื่อเลือกไฟล์รูปภาพจากเครื่อง'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Revision Timeline */}
        {activeTab === 'revisions' && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  ประวัติการแก้ไขและเวอร์ชัน (Revision History)
                </h3>
                <p className="text-xs text-slate-500">
                  แต่ละ Revision ถูกจัดเก็บเป็นคนละชุดข้อมูลแบบถาวร ไม่มีการเขียนทับ
                </p>
              </div>

              {canEditDocument && <Link
                href={`/documents/${id}/edit`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Edit3 className="w-3.5 h-3.5" />
                แก้ไขเพื่อรัน Revision ถัดไป
              </Link>}
            </div>

            <div className="space-y-4">
              {document.revisions?.map((rev: any, idx: number) => (
                <div
                  key={rev.id}
                  className={`p-4 rounded-xl border transition ${
                    rev.id === selectedRevisionId
                      ? 'border-blue-500 bg-blue-50/30 ring-1 ring-blue-500'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <RevisionBadge code={rev.revisionCode} isLatest={rev.isLatest} />
                      <span className="font-bold text-slate-900 text-sm">
                        {rev.revisionReason}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {showCosts && <span className="font-mono font-bold text-blue-900 text-sm">
                        ฿{rev.grandTotal?.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </span>}
                      <button
                        onClick={() => {
                          setSelectedRevisionId(rev.id);
                          setActiveTab('boq');
                        }}
                        className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300"
                      >
                        เปิดดูฉบับนี้
                      </button>
                      <Link
                        href={`/documents/${id}/print?revId=${rev.id}`}
                        target="_blank"
                        className="p-1.5 rounded bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-700 border border-slate-300"
                        title="พิมพ์ PDF ฉบับนี้"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <div>
                      ผู้จัดทำ Rev: <strong className="text-slate-700">{rev.createdBy?.name}</strong>
                    </div>
                    <div>
                      วันที่:{' '}
                      {new Date(rev.createdAt).toLocaleDateString('th-TH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    {showCosts && (
                      <>
                        <div>
                          ส่วนลด:{' '}
                          {rev.discountAmount > 0
                            ? `฿${rev.discountAmount?.toLocaleString('th-TH')}`
                            : 'ไม่มี'}
                        </div>
                        <div>VAT: {rev.vatRate}%</div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Audit Logs */}
        {activeTab === 'audit' && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
              บันทึกประวัติการกระทำ (Audit Trail)
            </h3>

            <div className="space-y-3">
              {document.auditLogs?.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs">ยังไม่มีบันทึก</div>
              ) : (
                document.auditLogs?.map((log: any) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between text-xs gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">
                          {log.user?.name || 'ผู้ใช้'}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 font-mono text-[10px]">
                          {log.action}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{log.details}</p>
                    </div>

                    <div className="text-slate-400 text-[11px] shrink-0">
                      {new Date(log.createdAt).toLocaleString('th-TH')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
