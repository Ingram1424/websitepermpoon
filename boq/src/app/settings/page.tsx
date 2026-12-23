'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { Settings, Save, Download, Database, Building2, CheckCircle2, Image as ImageIcon, PenTool, Upload, Trash2, Hash } from 'lucide-react';
import { SignaturePadModal } from '@/components/SignaturePadModal';
import { isAdminRole } from '@/lib/roles';

export default function SettingsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [settings, setSettings] = useState<any>({
    companyNameTh: '',
    companyNameEn: '',
    taxId: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    logoUrl: '',
    signatureUrl: '',
    approverName: '',
    quotationPrefix: 'PP',
    boqPrefix: 'PP',
    defaultVatRate: 7.0,
    defaultPaymentTerms: '',
    defaultWarrantyDuration: '',
  });

  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSig, setUploadingSig] = useState(false);
  const [showSigPad, setShowSigPad] = useState(false);

  // Document Sequence state
  const [seqDocType, setSeqDocType] = useState<'BOQ' | 'QUOTATION'>('BOQ');
  const [seqYear, setSeqYear] = useState<number>(new Date().getFullYear());
  const [seqCurrent, setSeqCurrent] = useState<number>(0);
  const [seqPreviews, setSeqPreviews] = useState<{ BOQ?: string; QUOTATION?: string }>({});
  const [sequencesList, setSequencesList] = useState<any[]>([]);
  const [savingSeq, setSavingSeq] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!user) router.replace('/login');
      else if (!isAdminRole(user.role)) {
        alert('เฉพาะ Admin เท่านั้นที่สามารถเข้าถึงการตั้งค่าระบบได้');
        router.replace('/');
      }
    }
  }, [user, loading, router]);

  const loadSequences = async () => {
    try {
      const r = await fetch('/api/sequences');
      if (r.ok) {
        const d = await r.json();
        setSequencesList(d.sequences || []);
        setSeqPreviews(d.previews || {});
        const activeYear = d.currentYear || new Date().getFullYear();
        setSeqYear(activeYear);
        const match = (d.sequences || []).find((s: any) => s.docType === seqDocType && s.year === activeYear);
        setSeqCurrent(match ? match.currentSequence : 0);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isAdminRole(user?.role)) {
      Promise.all([
        fetch('/api/settings').then((r) => r.json()),
        loadSequences(),
      ])
        .then(([data]) => {
          if (data.settings) setSettings(data.settings);
        })
        .finally(() => setFetching(false));
    }
  }, [user]);

  useEffect(() => {
    const match = sequencesList.find((s: any) => s.docType === seqDocType && s.year === seqYear);
    setSeqCurrent(match ? match.currentSequence : 0);
  }, [seqDocType, seqYear, sequencesList]);

  const handleUploadAsset = async (
    file: File,
    field: 'logoUrl' | 'signatureUrl',
    setUploading: (v: boolean) => void
  ) => {
    if (file.size > 4 * 1024 * 1024) {
      alert('ไฟล์มีขนาดเกิน 4 MB กรุณาเลือกไฟล์ขนาดไม่เกิน 4 MB');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        setSettings((prev: any) => ({ ...prev, [field]: data.url }));
      } else {
        alert(data.error || 'อัปโหลดไฟล์ไม่สำเร็จ');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveSequence = async () => {
    setSavingSeq(true);
    try {
      const res = await fetch('/api/sequences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docType: seqDocType,
          year: seqYear,
          currentSequence: Math.max(0, Math.floor(Number(seqCurrent) || 0)),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await loadSequences();
        alert(`บันทึกเลขรันเอกสารเรียบร้อยแล้ว (เลขถัดไป: ${data.nextNumber})`);
      } else {
        alert(data.error || 'บันทึกเลขรันเอกสารไม่สำเร็จ');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setSavingSeq(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSuccess(true);
        await loadSequences();
        setTimeout(() => setSavedSuccess(false), 3000);
      } else {
        alert(data.error || 'เกิดข้อผิดพลาดในการบันทึกการตั้งค่า');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setSaving(false);
    }
  };

  const handleBackupDownload = () => {
    window.open('/api/backup', '_blank');
  };

  const handleBackupRestore = async (file: File) => {
    if (!confirm(`ยืนยันการนำเข้าข้อมูลจากไฟล์ "${file.name}"?\nระบบจะเพิ่มและอัปเดตข้อมูลโครงการ ลูกค้า และเอกสารโดยไม่ลบบัญชีผู้ใช้งานเดิม`)) {
      return;
    }
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const r = data.restored || {};
        alert(
          `กู้คืนข้อมูลสำเร็จ:\n` +
          `- ลูกค้า: ${r.customers || 0} รายการ\n` +
          `- โครงการ: ${r.projects || 0} โครงการ\n` +
          `- เอกสาร: ${r.documents || 0} ฉบับ (${r.revisions || 0} Revision)`
        );
        const settsRes = await fetch('/api/settings').then((x) => x.json()).catch(() => null);
        if (settsRes?.settings) setSettings(settsRes.settings);
        await loadSequences();
      } else {
        alert(data.error || 'นำเข้าไฟล์สำรองข้อมูลไม่สำเร็จ');
      }
    } catch {
      alert('ไฟล์ JSON ไม่ถูกต้อง หรือไม่สามารถอ่านไฟล์ได้');
    } finally {
      setRestoring(false);
    }
  };

  if (loading || !isAdminRole(user?.role)) return <div className="p-8 text-center text-slate-400">กำลังตรวจสอบสิทธิ์...</div>;

  return (
    <div className="flex-1 flex flex-col pb-24">
      <Header
        title="ตั้งค่าระบบและข้อมูลบริษัท (Company & System Settings)"
        subtitle="จัดการหัวเอกสาร PDF การคิดภาษี รูปแบบเลขที่เอกสาร และการสำรองฐานข้อมูล"
        actions={
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
          </button>
        }
      />

      <div className="p-6 max-w-5xl mx-auto w-full space-y-6">
        {savedSuccess && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            บันทึกการตั้งค่าเรียบร้อยแล้ว ข้อมูลในเอกสารและ PDF จะอัปเดตตามค่าใหม่ทันที
          </div>
        )}

        {/* Company profile card */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              ข้อมูลหัวจดหมายบริษัท (ปรากฏบน PDF ใบเสนอราคาและ BOQ)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อบริษัท (ภาษาไทย)
                </label>
                <input
                  type="text"
                  value={settings.companyNameTh || ''}
                  onChange={(e) => setSettings({ ...settings, companyNameTh: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อบริษัท (ภาษาอังกฤษ)
                </label>
                <input
                  type="text"
                  value={settings.companyNameEn || ''}
                  onChange={(e) => setSettings({ ...settings, companyNameEn: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  เลขประจำตัวผู้เสียภาษี (13 หลัก)
                </label>
                <input
                  type="text"
                  value={settings.taxId || ''}
                  onChange={(e) => setSettings({ ...settings, taxId: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                <input
                  type="text"
                  value={settings.phone || ''}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">ที่อยู่จดทะเบียน</label>
                <input
                  type="text"
                  value={settings.address || ''}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">อีเมลติดต่อ</label>
                <input
                  type="email"
                  value={settings.email || ''}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">เว็บไซต์</label>
                <input
                  type="text"
                  value={settings.website || ''}
                  onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>
            </div>
          </div>

          {/* Logo & Authorized Signature Card */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-5">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-blue-600" />
              โลโก้บริษัทและลายเซ็นผู้อนุมัติเริ่มต้น (บนเอกสาร PDF)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              {/* Company Logo */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">โลโก้บริษัท</span>
                  {settings.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, logoUrl: null })}
                      className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      ใช้โลโก้เริ่มต้น
                    </button>
                  )}
                </div>

                <div className="h-24 bg-white border border-dashed border-slate-300 rounded-lg flex items-center justify-center p-2 overflow-hidden">
                  <img
                    src={settings.logoUrl || '/logo.png'}
                    alt="Company Logo"
                    className="max-h-20 max-w-full object-contain"
                  />
                </div>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>{uploadingLogo ? 'กำลังอัปโหลด...' : 'อัปโหลดโลโก้ใหม่ (PNG/JPG)'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingLogo}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAsset(f, 'logoUrl', setUploadingLogo);
                      e.target.value = '';
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-500">แสดงบนหัวใบเสนอราคาและใบ BOQ เวลาพิมพ์/ส่งออก PDF (กดปุ่ม &quot;บันทึกการตั้งค่า&quot; ด้านบนหลังอัปโหลด)</p>
              </div>

              {/* Authorized Signature */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">ลายเซ็นบริษัท / ผู้มีอำนาจลงนามเริ่มต้น</span>
                  {settings.signatureUrl && (
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, signatureUrl: null })}
                      className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      ลบลายเซ็น
                    </button>
                  )}
                </div>

                <div className="h-24 bg-white border border-dashed border-slate-300 rounded-lg flex items-center justify-center p-2 overflow-hidden">
                  {settings.signatureUrl ? (
                    <img
                      src={settings.signatureUrl}
                      alt="Company Signature"
                      className="max-h-20 max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-slate-400 text-[11px]">ยังไม่ได้ตั้งค่าลายเซ็นเริ่มต้น</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSigPad(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-2xs"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    เซ็นลายเซ็น
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer shadow-2xs">
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    <span>{uploadingSig ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปลายเซ็น'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={uploadingSig}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadAsset(f, 'signatureUrl', setUploadingSig);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ชื่อผู้มีอำนาจลงนามเริ่มต้น</label>
                  <input
                    type="text"
                    value={settings.approverName || ''}
                    onChange={(e) => setSettings({ ...settings, approverName: e.target.value })}
                    placeholder="เช่น ผู้มีอำนาจลงนาม / ชื่อกรรมการ"
                    className="w-full border border-slate-300 rounded p-2 bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Numbering & Defaults */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Settings className="w-4 h-4 text-blue-600" />
              การตั้งค่าเลขที่เอกสารและค่าเริ่มต้นทางการค้า
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prefix BOQ</label>
                <input
                  type="text"
                  value={settings.boqPrefix || 'PP'}
                  onChange={(e) => setSettings({ ...settings, boqPrefix: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2 font-mono"
                />
                <span className="text-[11px] text-slate-400 mt-0.5 block">เลขถัดไป: {seqPreviews.BOQ || 'PP-69-001'}</span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prefix ใบเสนอราคา (Quotation)</label>
                <input
                  type="text"
                  value={settings.quotationPrefix || 'PP'}
                  onChange={(e) => setSettings({ ...settings, quotationPrefix: e.target.value })}
                  className="w-full border border-slate-300 rounded p-2 font-mono"
                />
                <span className="text-[11px] text-slate-400 mt-0.5 block">เลขถัดไป: {seqPreviews.QUOTATION || 'PP-69-001'}</span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">อัตรา VAT เริ่มต้น (%)</label>
                <input
                  type="number"
                  step="any"
                  value={settings.defaultVatRate || 7.0}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultVatRate: Number(e.target.value) || 0 })
                  }
                  className="w-full border border-slate-300 rounded p-2 font-mono"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  เงื่อนไขการชำระเงินเริ่มต้น
                </label>
                <textarea
                  rows={2}
                  value={settings.defaultPaymentTerms || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultPaymentTerms: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ระยะเวลารับประกันเริ่มต้น
                </label>
                <input
                  type="text"
                  value={settings.defaultWarrantyDuration || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultWarrantyDuration: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>
            </div>
          </div>
        </form>

        {/* Document Sequence Adjustment */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Hash className="w-4 h-4 text-blue-600" />
              ตั้งค่าเลขรันเอกสารเริ่มต้น (Document Sequence)
            </h3>
            <span className="text-xs text-slate-500">
              BOQ ถัดไป: <strong className="font-mono text-blue-700">{seqPreviews.BOQ || '-'}</strong> | ใบเสนอราคาถัดไป: <strong className="font-mono text-blue-700">{seqPreviews.QUOTATION || '-'}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">ประเภทเอกสาร</label>
              <select
                value={seqDocType}
                onChange={(e) => setSeqDocType(e.target.value as 'BOQ' | 'QUOTATION')}
                className="w-full border border-slate-300 rounded p-2 bg-white"
              >
                <option value="BOQ">BOQ</option>
                <option value="QUOTATION">ใบเสนอราคา (QUOTATION)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">ปี (ค.ศ.)</label>
              <input
                type="number"
                value={seqYear}
                onChange={(e) => setSeqYear(Number(e.target.value) || new Date().getFullYear())}
                className="w-full border border-slate-300 rounded p-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">เลขรันล่าสุด (ถัดไปจะเป็นเลขนี้ + 1)</label>
              <input
                type="number"
                min={0}
                value={seqCurrent}
                onChange={(e) => setSeqCurrent(Math.max(0, Number(e.target.value) || 0))}
                className="w-full border border-slate-300 rounded p-2 font-mono"
              />
            </div>
            <div>
              <button
                type="button"
                onClick={handleSaveSequence}
                disabled={savingSeq}
                className="w-full px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs disabled:opacity-50"
              >
                {savingSeq ? 'กำลังบันทึก...' : 'อัปเดตเลขรัน'}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            * ตั้งเป็น <code className="font-mono">0</code> เพื่อรันอัตโนมัติจาก 001 (รันต่อจากเลขสูงสุดเสมอ ไม่ย้อนกลับไปเติมเลขที่ถูกลบ) หรือกรอกเลขล่าสุด เช่น <code className="font-mono">50</code> เพื่อให้เอกสารใหม่เริ่มที่ 051
          </p>
        </div>

        {/* Backup & Disaster Recovery Section */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-600" />
              การสำรองและกู้คืนข้อมูลฐานข้อมูล (Database Backup &amp; Restore)
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{restoring ? 'กำลังนำเข้า...' : 'กู้คืนข้อมูลจากไฟล์ (JSON Restore)'}</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  disabled={restoring}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleBackupRestore(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={handleBackupDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-xs"
              >
                <Download className="w-4 h-4" />
                ดาวน์โหลดไฟล์สำรองข้อมูล (JSON Backup)
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-600 space-y-2">
            <p>
              • <strong>ความสมบูรณ์ของฐานข้อมูล:</strong> ระบบใช้ฐานข้อมูลเชิงสัมพันธ์ PostgreSQL
              พร้อม Prisma ORM รองรับ ACID Transaction เต็มรูปแบบ มี Foreign Keys
              และแยกลำดับ Revision ไว้อย่างชัดเจน
            </p>
            <p>
              • <strong>การสำรองข้อมูล (Backup):</strong> สามารถกดปุ่ม{' '}
              <span className="font-bold text-emerald-800">&quot;ดาวน์โหลดไฟล์สำรองข้อมูล&quot;</span>{' '}
              ด้านบน เพื่อบันทึกข้อมูลเอกสาร Revision ลูกค้า โครงการ สิทธิ์ทีมงานในโครงการ และประวัติ Audit Log ทั้งหมดเป็นไฟล์ JSON เก็บไว้ได้โดยตรง
            </p>
            <p>
              • <strong>การกู้คืนข้อมูล (Restore):</strong> กดปุ่ม{' '}
              <span className="font-bold text-blue-700">&quot;กู้คืนข้อมูลจากไฟล์ (JSON Restore)&quot;</span>{' '}
              เพื่อนำเข้าข้อมูลลูกค้า โครงการ และเอกสาร BOQ จากไฟล์ JSON Backup กลับเข้าระบบอย่างปลอดภัยโดยไม่กระทบสิทธิ์ผู้ใช้งานเดิม
            </p>
          </div>
        </div>
      </div>

      <SignaturePadModal
        isOpen={showSigPad}
        onClose={() => setShowSigPad(false)}
        title="เซ็นลายเซ็นบริษัท / ผู้มีอำนาจลงนามเริ่มต้น"
        onSave={(url) => setSettings((prev: any) => ({ ...prev, signatureUrl: url }))}
      />
    </div>
  );
}
