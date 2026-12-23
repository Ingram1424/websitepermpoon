'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { StatusBadge, RevisionBadge } from '@/components/StatusBadge';
import { HorizontalScrollTable } from '@/components/HorizontalScrollTable';
import { DeleteDocumentModal } from '@/components/DeleteDocumentModal';
import { canManageDocuments, canViewCosts } from '@/lib/roles';
import { canDeleteDocumentStatus } from '@/lib/documentRules';
import {
  Trash2,
  ShieldAlert,
  Lock,
  Search,
  ArrowLeft,
  AlertTriangle,
  X,
  CheckCircle2,
} from 'lucide-react';

export default function DeleteDocumentsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [documents, setDocuments] = useState<any[]>([]);
  const [fetching, setFetching] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // 3-Step Confirmation Modal state
  const [targetDoc, setTargetDoc] = useState<any | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (!loading && user && !canManageDocuments(user.role)) {
      router.replace('/documents');
    }
  }, [user, loading, router]);

  const fetchDocuments = async () => {
    setFetching(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/documents?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents || []);
      }
    } catch {
      // ignore
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (user && canManageDocuments(user.role)) {
      fetchDocuments();
    }
  }, [user, query, statusFilter]);

  const openDeleteModal = (doc: any) => {
    if (!canDeleteDocumentStatus(doc.status)) return;
    setTargetDoc(doc);
    setFeedback(null);
  };

  if (loading || !user || !canManageDocuments(user.role)) {
    return <div className="p-8 text-center text-slate-400">กำลังตรวจสอบสิทธิ์...</div>;
  }

  return (
    <div className="flex-1 flex flex-col pb-16">
      <Header
        title="จัดการลบเอกสาร (เฉพาะเอกสารร่าง / กำลังจัดทำ)"
        subtitle="เอกสารที่ส่งรออนุมัติ อนุมัติแล้ว หรือส่งกลับแก้ไขถูกล็อคห้ามลบ • เอกสารร่างต้องยืนยันครบ 3 รอบ"
        actions={
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-300 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับหน้ารายการเอกสาร
          </Link>
        }
      />

      <div className="p-6 space-y-4">
        {/* Safety Rules Warning Banner */}
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-sm text-amber-900">ข้อกำหนดความปลอดภัยในการลบเอกสาร</div>
            <ul className="list-disc pl-5 space-y-0.5 text-amber-900/90">
              <li>
                ลบได้เฉพาะเอกสารสถานะ <strong>ร่างเอกสาร (DRAFT)</strong> หรือ{' '}
                <strong>กำลังจัดทำ (IN_PROGRESS)</strong> ที่ยังไม่เคยส่งเข้าอนุมัติเท่านั้น
              </li>
              <li>
                เอกสารที่กด <strong>ส่งรออนุมัติ / อนุมัติแล้ว / ส่งลูกค้า / ลูกค้ารับราคา / ส่งกลับแก้ไข / ยกเลิก</strong>{' '}
                ถูกล็อคถาวร <strong>ห้ามลบโดยเด็ดขาด</strong>
              </li>
              <li>
                การลบเอกสารร่างต้อง <strong>ยืนยันครบ 3 ขั้นตอน</strong> (รอบที่ 1/3 → รอบที่ 2/3 → รอบที่ 3/3 — ลบถาวร)
                และเลขที่เอกสารฉบับอื่นจะไม่เปลี่ยนแปลง
              </li>
            </ul>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-rose-50 border-rose-300 text-rose-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              {feedback.text}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 hover:bg-black/5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาเลขที่เอกสาร, ชื่องาน, หรือลูกค้า..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-700"
          >
            <option value="">ทุกสถานะ</option>
            <option value="DRAFT">ร่างเอกสาร (ลบได้)</option>
            <option value="IN_PROGRESS">กำลังจัดทำ (ลบได้)</option>
            <option value="PENDING_REVIEW">รอตรวจสอบ/รออนุมัติ (ห้ามลบ)</option>
            <option value="APPROVED">อนุมัติแล้ว (ห้ามลบ)</option>
            <option value="SENT">ส่งลูกค้าแล้ว (ห้ามลบ)</option>
            <option value="ACCEPTED">ลูกค้ารับราคา (ห้ามลบ)</option>
            <option value="REJECTED">ส่งกลับแก้ไข/ปฏิเสธ (ห้ามลบ)</option>
            <option value="CANCELLED">ยกเลิก (ห้ามลบ)</option>
          </select>
        </div>

        {/* Documents Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
          <HorizontalScrollTable>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="p-3 whitespace-nowrap">เลขที่เอกสาร</th>
                  <th className="p-3 min-w-[220px]">ชื่องาน</th>
                  <th className="p-3 min-w-[160px]">ลูกค้า</th>
                  <th className="p-3 text-center whitespace-nowrap">Revision</th>
                  {canViewCosts(user.role) && (
                    <th className="p-3 text-right whitespace-nowrap">ยอดรวมสุทธิ</th>
                  )}
                  <th className="p-3 text-center whitespace-nowrap">สถานะ</th>
                  <th className="p-3 text-center whitespace-nowrap">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fetching ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      กำลังโหลดรายการเอกสาร...
                    </td>
                  </tr>
                ) : documents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-slate-400">
                      ไม่พบเอกสารตามเงื่อนไขที่ค้นหา
                    </td>
                  </tr>
                ) : (
                  documents.map((doc) => {
                    const latestRev = (doc.revisions || [])[0] || {};
                    const locked = !canDeleteDocumentStatus(doc.status);
                    return (
                      <tr key={doc.id} className="hover:bg-slate-50 transition">
                        <td className="p-3 font-mono font-bold text-blue-900 whitespace-nowrap">
                          <Link href={`/documents/${doc.id}`} className="hover:underline">
                            {doc.documentNumber}
                          </Link>
                        </td>
                        <td className="p-3 font-semibold text-slate-800">{doc.title}</td>
                        <td className="p-3 text-slate-600">
                          {doc.customerName || doc.customer?.name || '-'}
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          <RevisionBadge code={doc.latestRevisionCode || 'Rev.00'} isLatest={true} />
                        </td>
                        {canViewCosts(user.role) && (
                          <td className="p-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {typeof latestRev.grandTotal === 'number'
                              ? `฿${latestRev.grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`
                              : '-'}
                          </td>
                        )}
                        <td className="p-3 text-center whitespace-nowrap">
                          <StatusBadge status={doc.status} />
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          {locked ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-semibold">
                              <Lock className="w-3 h-3" />
                              ส่งอนุมัติ/ล็อคแล้ว ห้ามลบ
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openDeleteModal(doc)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-semibold transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              ลบเอกสารร่าง
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </HorizontalScrollTable>
        </div>
      </div>

      {/* 3-Step Confirmation Modal */}
      {targetDoc && (
        <DeleteDocumentModal
          document={targetDoc}
          showCosts={canViewCosts(user.role)}
          onClose={() => setTargetDoc(null)}
          onDeleted={async (message) => {
            setTargetDoc(null);
            setFeedback({ type: 'success', text: message });
            await fetchDocuments();
          }}
        />
      )}
    </div>
  );
}
