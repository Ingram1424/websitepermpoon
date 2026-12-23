'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Header } from '@/components/Header';
import { calculateDocumentTotals } from '@/lib/calculations';
import {
  serializeSitePhotoConfig,
  type SitePhotoConfig,
} from '@/lib/photoUtils';
import {
  parseBoqTableStyle,
  serializeBoqTableStyle,
  type BoqTableStyle,
} from '@/lib/boqStyleUtils';
import { AttachmentItem } from '@/lib/attachmentUtils';
import { ReferenceAttachmentsCard, uploadAttachmentFiles } from '@/components/ReferenceAttachments';
import { ThaiDateInput } from '@/components/ThaiDateInput';
import { SitePhotoSectionsEditor } from '@/components/SitePhotoSectionsEditor';
import { BoqInlineTotalsTable } from '@/components/BoqInlineTotalsTable';
import { QuotationLivePreview } from '@/components/QuotationLivePreview';
import {
  FileText,
  Plus,
  Trash2,
  Copy,
  Layers,
  Save,
  Building,
  FolderKanban,
  MapPin,
  Calendar,
  Sparkles,
  ArrowLeft,
  X,
  Upload,
  Camera,
  Image as ImageIcon,
  PenTool,
  Paperclip,
  FileDown,
  ExternalLink,
  Coins,
  History,
  BookmarkPlus,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronDown,
  Send,
  PanelRightOpen,
} from 'lucide-react';
import Link from 'next/link';
import { SignaturePadModal } from '@/components/SignaturePadModal';
import { ExcelBoqGrid, ExcelBoqRow, createEmptyExcelRow } from '@/components/ExcelBoqGrid';
import { categoriesToExcelRows, excelRowsToCategories } from '@/lib/excelBoqMapper';
import { canManageDocuments, canManageProjects } from '@/lib/roles';

interface BoqItemInput {
  id?: string;
  itemNo: number;
  description: string;
  specification: string;
  unit: string;
  quantity: number;
  materialPrice: number;
  materialAmount: number;
  laborPrice: number;
  laborAmount: number;
  unitPrice: number;
  amount: number;
  notes: string;
  styleJson?: string | null;
}

interface CategoryInput {
  name: string;
  styleJson?: string | null;
  items: BoqItemInput[];
}

function NewDocumentForm() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Form State (Default to BOQ)
  const docType = 'BOQ';
  const [documentNumber, setDocumentNumber] = useState('');
  const [isCustomDocNumber, setIsCustomDocNumber] = useState(false);
  const [title, setTitle] = useState('');
  const [documentDate, setDocumentDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [preparedBy, setPreparedBy] = useState('');
  const [preparedSignatureUrl, setPreparedSignatureUrl] = useState('');
  const [preparedDate, setPreparedDate] = useState(new Date().toISOString().slice(0, 10));

  const [checkedBy, setCheckedBy] = useState('');
  const [checkedSignatureUrl, setCheckedSignatureUrl] = useState('');
  const [checkedDate, setCheckedDate] = useState('');

  const [approvedBy, setApprovedBy] = useState('นายเด่นศักดิ์ พูลเพิ่ม');
  const [approvedSignatureUrl, setApprovedSignatureUrl] = useState('');
  const [approvedDate, setApprovedDate] = useState(new Date().toISOString().slice(0, 10));

  const [clientSignerName, setClientSignerName] = useState('');
  const [clientSignatureUrl, setClientSignatureUrl] = useState('');
  const [clientSignedDate, setClientSignedDate] = useState('');

  const [signModalConfig, setSignModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    onSave: (url: string) => void;
  }>({
    isOpen: false,
    title: '',
    onSave: () => {},
  });

  const handleUploadSignature = async (
    file: File,
    onSuccess: (url: string) => void
  ) => {
    if (file.size > 4 * 1024 * 1024) {
      alert(`ไฟล์ "${file.name}" มีขนาดเกิน 4 MB กรุณาเลือกไฟล์ที่มีขนาดไม่เกิน 4 MB`);
      return;
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.status === 413) {
        alert('ไฟล์มีขนาดใหญ่เกินกว่าที่เซิร์ฟเวอร์รองรับ (ขนาดสูงสุดไม่เกิน 4 MB)');
        return;
      }
      const data = await res.json();
      if (res.ok && data.url) {
        onSuccess(data.url);
      } else {
        alert(data.error || 'อัปโหลดรูปลายเซ็นไม่สำเร็จ');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดรูปลายเซ็น');
    }
  };

  // Project & Customer & Location
  const [projects, setProjects] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [isProjectJob, setIsProjectJob] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');
  const [savingProject, setSavingProject] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerTaxId, setCustomerTaxId] = useState('');
  const [workingLocation, setWorkingLocation] = useState('');
  const [attnName, setAttnName] = useState('ผู้จัดการฝ่ายวิศวกรรม');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [photoConfig, setPhotoConfig] = useState<SitePhotoConfig>({
    photosPerPage: 4,
    sections: [],
  });
  const [tableStyle, setTableStyle] = useState<BoqTableStyle>({});
  const [sheetTab, setSheetTab] = useState<'edit' | 'preview'>('edit');
  const [showNotesColumn, setShowNotesColumn] = useState(false);
  const [showInternalRef, setShowInternalRef] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<any>({
    companyNameTh: 'บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด',
    address: 'สำนักงานใหญ่ เลขที่ 19/57 ซอยเลียบคลองสอง 27 แขวงสามวาตะวันตก เขตคลองสามวา กรุงเทพมหานคร 10510',
    phone: '062-989-5256',
    email: 'phoemphoon.pp@gmail.com',
  });

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setCompanyInfo(d.settings);
      })
      .catch(() => {});
  }, []);

  // File Attachments State (up to 20 files, max 4 MB each)
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [creationMode, setCreationMode] = useState<'attachment' | 'table'>('table');
  const [attachmentGrandTotal, setAttachmentGrandTotal] = useState<number | ''>('');

  // Quick Add Customer Modal State
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerTaxId, setNewCustomerTaxId] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Clone from Existing Document Modal State
  const [showCloneDocModal, setShowCloneDocModal] = useState(false);
  const [existingDocs, setExistingDocs] = useState<any[]>([]);
  const [loadingExistingDocs, setLoadingExistingDocs] = useState(false);
  const [cloneDocSearch, setCloneDocSearch] = useState('');

  // Save as Template Modal State
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateCategory, setNewTemplateCategory] = useState('งานก่อสร้าง / รีโนเวท');
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Local Auto-Save Draft State
  const DRAFT_KEY = 'permpoon_boq_new_draft_v1';
  const [savedDraftMeta, setSavedDraftMeta] = useState<{ savedAt: string; title: string } | null>(null);
  const [draftChecked, setDraftChecked] = useState(false);

  const handleUploadAttachments = async (fileList: FileList) => {
    setUploadingAttachment(true);
    try {
      const { uploaded, errors } = await uploadAttachmentFiles(fileList, attachments.length);
      if (errors.length > 0) alert(errors.join('\n'));
      if (uploaded.length > 0) {
        setAttachments((prev) => [...prev, ...uploaded]);
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleRemoveAttachment = (idxToRemove: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleSetPrimaryAttachment = (idxToPromote: number) => {
    if (idxToPromote <= 0) return;
    setAttachments((prev) => {
      if (idxToPromote >= prev.length) return prev;
      const target = prev[idxToPromote];
      return [target, ...prev.filter((_, i) => i !== idxToPromote)];
    });
  };

  // Terms
  const [paymentTerms, setPaymentTerms] = useState('- เบิกหลังส่งมอบงาน เครดิต 30 วัน');
  const [executionDuration, setExecutionDuration] = useState('30 วัน');
  const [warrantyDuration, setWarrantyDuration] = useState('1 ปี');
  const [notes, setNotes] = useState('ระยะเวลาในการดำเนินงาน 30 วัน');

  // Pricing & VAT & Overhead
  const [overheadRate, setOverheadRate] = useState(10.0);
  const [vatRate, setVatRate] = useState(7.0);
  const [isVatIncluded, setIsVatIncluded] = useState(false);
  const [discountType, setDiscountType] = useState<'PERCENT' | 'AMOUNT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState(0);
  const [contractYears, setContractYears] = useState(1);

  // Categories & Items
  const [categories, setCategories] = useState<CategoryInput[]>([
    {
      name: 'หมวดงานใหม่',
      items: [
        {
          itemNo: 1,
          description: '',
          specification: '',
          unit: 'JOB',
          quantity: 1,
          materialPrice: 0,
          materialAmount: 0,
          laborPrice: 0,
          laborAmount: 0,
          unitPrice: 0,
          amount: 0,
          notes: '',
        },
      ],
    },
  ]);

  const [excelRows, setExcelRows] = useState<ExcelBoqRow[]>(() => [
    createEmptyExcelRow('category'),
    createEmptyExcelRow('item'),
  ]);

  const handleExcelRowsChange = (nextRows: ExcelBoqRow[]) => {
    setExcelRows(nextRows);
    setCategories(excelRowsToCategories(nextRows));
  };

  // Quick Add Location Modal
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationAddress, setNewLocationAddress] = useState('');
  const [newLocationNotes, setNewLocationNotes] = useState('');

  // Template Modal
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (user && !canManageDocuments(user.role)) router.replace('/documents');
    if (user && !preparedBy) {
      setPreparedBy(user.name);
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      Promise.all([
        fetch('/api/projects').then((r) => r.json()),
        fetch('/api/customers').then((r) => r.json()),
        fetch('/api/locations').then((r) => r.json()),
        fetch('/api/templates').then((r) => r.json()),
        fetch('/api/settings').then((r) => r.json()).catch(() => ({})),
      ]).then(([p, c, l, t, s]) => {
        const projs = p.projects || [];
        const custs = c.customers || [];
        setProjects(projs);
        setCustomers(custs);
        setLocations(l.locations || []);
        setTemplates(t.templates || []);
        if (s?.settings?.signatureUrl && !approvedSignatureUrl) {
          setApprovedSignatureUrl(s.settings.signatureUrl);
        }
        if (s?.settings?.approverName) {
          setApprovedBy(s.settings.approverName);
        }

        const initialProjId = searchParams.get('projectId');
        if (initialProjId) {
          const found = projs.find((x: any) => x.id === initialProjId);
          if (found) {
            setSelectedProjectId(found.id);
            setIsProjectJob(true);
            if (!title) setTitle(found.name);
            if (found.workingLocation) setWorkingLocation(found.workingLocation);
            if (found.customerId) {
              setSelectedCustomerId(found.customerId);
              const cust = custs.find((x: any) => x.id === found.customerId);
              if (cust) {
                setCustomerName(cust.name);
                setCustomerAddress(cust.address || '');
                setCustomerTaxId(cust.taxId || '');
              }
            }
          }
        }
      });
    }
  }, [user]);

  useEffect(() => {
    if (user && !isCustomDocNumber) {
      fetch(`/api/documents/next-number?type=${docType}&date=${documentDate}`)
        .then((r) => r.json())
        .then((numRes) => {
          if (numRes?.documentNumber) {
            setDocumentNumber(numRes.documentNumber);
          }
        })
        .catch(() => {});
    }
  }, [user, docType, documentDate, isCustomDocNumber]);

  // Auto-fill when Project changes
  const handleProjectChange = (projId: string) => {
    setSelectedProjectId(projId);
    const p = projects.find((x) => x.id === projId);
    if (p) {
      if (!title) setTitle(p.name);
      if (p.workingLocation) setWorkingLocation(p.workingLocation);
      if (p.customerId) {
        setSelectedCustomerId(p.customerId);
        const c = customers.find((x) => x.id === p.customerId);
        if (c) {
          setCustomerName(c.name);
          setCustomerAddress(c.address || '');
          setCustomerTaxId(c.taxId || '');
        }
      }
    }
  };

  // Auto-fill when Customer changes
  const handleCustomerChange = (custId: string) => {
    setSelectedCustomerId(custId);
    const c = customers.find((x) => x.id === custId);
    if (c) {
      setCustomerName(c.name);
      setCustomerAddress(c.address || '');
      setCustomerTaxId(c.taxId || '');
    }
  };

  // Auto-fill when Location changes
  const handleLocationChange = (locId: string) => {
    setSelectedLocationId(locId);
    const l = locations.find((x) => x.id === locId);
    if (l) {
      setWorkingLocation(l.name);
    }
  };

  // Quick Add Customer Handler
  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) {
      alert('กรุณากรอกชื่อลูกค้า / บริษัท');
      return;
    }
    setSavingCustomer(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCustomerName.trim(),
          taxId: newCustomerTaxId.trim() || undefined,
          phone: newCustomerPhone.trim() || undefined,
          address: newCustomerAddress.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.customer) {
        setCustomers((prev) => [data.customer, ...prev]);
        setSelectedCustomerId(data.customer.id);
        setCustomerName(data.customer.name);
        setCustomerAddress(data.customer.address || '');
        setCustomerTaxId(data.customer.taxId || '');
        setShowNewCustomerModal(false);
        setNewCustomerName('');
        setNewCustomerTaxId('');
        setNewCustomerPhone('');
        setNewCustomerAddress('');
      } else {
        alert(data.error || 'ไม่สามารถเพิ่มรายชื่อลูกค้าได้');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setSavingCustomer(false);
    }
  };

  // Clone from Existing Document Handlers
  const handleOpenCloneDocModal = async () => {
    setShowCloneDocModal(true);
    if (existingDocs.length > 0) return;
    setLoadingExistingDocs(true);
    try {
      const res = await fetch('/api/documents');
      const data = await res.json();
      setExistingDocs(data.documents || []);
    } catch {
      alert('ไม่สามารถโหลดรายการเอกสารเดิมได้');
    } finally {
      setLoadingExistingDocs(false);
    }
  };

  const handleApplyExistingDoc = async (docIdToClone: string) => {
    try {
      const res = await fetch(`/api/documents/${docIdToClone}`);
      const data = await res.json();
      const doc = data.document;
      const rev = doc?.revisions?.[0];
      if (!doc || !rev) {
        alert('ไม่พบข้อมูลเอกสารที่เลือก');
        return;
      }
      const cats = (rev.categories || []).map((cat: any) => ({
        name: cat.name || 'หมวดงาน',
        styleJson: cat.styleJson ?? null,
        items: (cat.items || []).map((it: any, idx: number) => {
          const q = Number(it.quantity) || 1;
          const mp = Number(it.materialPrice) || 0;
          const lp = Number(it.laborPrice) || 0;
          const mAmt = Number(it.materialAmount) || Math.round(q * mp * 100) / 100;
          const lAmt = Number(it.laborAmount) || Math.round(q * lp * 100) / 100;
          return {
            itemNo: idx + 1,
            description: it.description || '',
            specification: it.specification || '',
            unit: it.unit || 'JOB',
            quantity: q,
            materialPrice: mp,
            materialAmount: mAmt,
            laborPrice: lp,
            laborAmount: lAmt,
            unitPrice: mp + lp,
            amount: Number(it.amount) || mAmt + lAmt,
            notes: it.notes || '',
            styleJson: it.styleJson ?? null,
          };
        }),
      }));
      if (cats.length > 0) {
        setCategories(cats);
        setExcelRows(categoriesToExcelRows(cats));
      }
      if (rev.tableStyleJson !== undefined) {
        setTableStyle(parseBoqTableStyle(rev.tableStyleJson));
      }
      if (!title.trim() && doc.title) setTitle(doc.title);
      if (!customerName.trim() && (doc.customerName || doc.customer?.name)) {
        setCustomerName(doc.customerName || doc.customer?.name || '');
        setCustomerAddress(doc.customerAddress || doc.customer?.address || '');
        if (doc.customerId) setSelectedCustomerId(doc.customerId);
      }
      if (!workingLocation.trim() && doc.workingLocation) setWorkingLocation(doc.workingLocation);
      if (rev.paymentTerms) setPaymentTerms(rev.paymentTerms);
      if (rev.notes) setNotes(rev.notes);
      if (rev.overheadRate !== undefined) setOverheadRate(Number(rev.overheadRate) || 0);
      if (rev.vatRate !== undefined) setVatRate(Number(rev.vatRate) || 0);
      if (rev.contractYears !== undefined) setContractYears(Math.min(99, Math.max(1, Math.floor(Number(rev.contractYears) || 1))));
      setShowCloneDocModal(false);
    } catch {
      alert('ไม่สามารถดึงข้อมูลเอกสารที่เลือกได้');
    }
  };

  // Save Current BOQ Categories as Reusable Template
  const handleSaveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) {
      alert('กรุณากรอกชื่อ Template');
      return;
    }
    setSavingTemplate(true);
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTemplateName.trim(),
          category: newTemplateCategory.trim() || 'ทั่วไป',
          description: title.trim() || `สร้างจากหน้ากรอก BOQ (${categories.length} หมวดงาน)`,
          defaultItemsJson: JSON.stringify(categories),
        }),
      });
      const data = await res.json();
      if (res.ok && data.template) {
        setTemplates((prev) => [data.template, ...prev]);
        setShowSaveTemplateModal(false);
        setNewTemplateName('');
        alert(`บันทึก Template "${data.template.name}" เรียบร้อยแล้ว`);
      } else {
        alert(data.error || 'ไม่สามารถบันทึก Template ได้');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setSavingTemplate(false);
    }
  };

  // Quick Add Project Handler
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) {
      alert('กรุณากรอกชื่อโครงการ');
      return;
    }
    setSavingProject(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProjectName.trim(),
          projectCode: newProjectCode.trim() || undefined,
          customerId: selectedCustomerId || undefined,
          workingLocation: workingLocation.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setProjects((prev) => [data.project, ...prev]);
        setSelectedProjectId(data.project.id);
        setIsProjectJob(true);
        setShowNewProjectModal(false);
        setNewProjectName('');
        setNewProjectCode('');
        if (!title) setTitle(data.project.name);
      } else {
        alert(data.error || 'ไม่สามารถสร้างโครงการได้');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setSavingProject(false);
    }
  };

  // Quick Add Location Handler
  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocationName.trim()) return;

    try {
      const res = await fetch('/api/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newLocationName.trim(),
          address: newLocationAddress.trim() || null,
          notes: newLocationNotes.trim() || null,
          projectId: selectedProjectId || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLocations((prev) => [data.location, ...prev]);
        setSelectedLocationId(data.location.id);
        setWorkingLocation(data.location.name);
        setShowLocationModal(false);
        setNewLocationName('');
        setNewLocationAddress('');
        setNewLocationNotes('');
        alert('เพิ่มสถานที่ใหม่เรียบร้อยแล้ว');
      } else {
        alert(data.error || 'เกิดข้อผิดพลาดในการสร้างสถานที่');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อ');
    }
  };

  // Apply Template Handler
  const handleApplyTemplate = (tpl: any) => {
    try {
      const parsed = typeof tpl.defaultItemsJson === 'string'
        ? JSON.parse(tpl.defaultItemsJson)
        : tpl.defaultItemsJson;

      if (Array.isArray(parsed) && parsed.length > 0) {
        const formatted = parsed.map((cat: any, cIdx: number) => ({
          name: cat.name || `หมวดงานที่ ${cIdx + 1}`,
          styleJson: cat.styleJson ?? null,
          items: (cat.items || []).map((it: any, iIdx: number) => ({
            itemNo: iIdx + 1,
            description: it.description || '',
            specification: it.specification || '',
            unit: it.unit || 'งาน',
            quantity: Number(it.quantity) || 1,
            materialPrice: Number(it.materialPrice) || 0,
            materialAmount: (Number(it.quantity) || 1) * (Number(it.materialPrice) || 0),
            laborPrice: Number(it.laborPrice) || 0,
            laborAmount: (Number(it.quantity) || 1) * (Number(it.laborPrice) || 0),
            unitPrice: Number(it.unitPrice) || 0,
            amount: (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0),
            notes: it.notes || '',
            styleJson: it.styleJson ?? null,
          })),
        }));
        setCategories(formatted);
        setExcelRows(categoriesToExcelRows(formatted));
        setShowTemplateModal(false);
      }
    } catch (err) {
      alert('ไม่สามารถโหลด Template ได้');
    }
  };

  // Category & Item operations
  const addCategory = () => {
    const nextIdx = categories.length + 1;
    setCategories([
      ...categories,
      {
        name: 'หมวดงานใหม่',
        items: [
          {
            itemNo: 1,
            description: '',
            specification: '',
            unit: 'JOB',
            quantity: 1,
            materialPrice: 0,
            materialAmount: 0,
            laborPrice: 0,
            laborAmount: 0,
            unitPrice: 0,
            amount: 0,
            notes: '',
          },
        ],
      },
    ]);
  };

  const removeCategory = (cIdx: number) => {
    if (categories.length <= 1) {
      alert('ต้องมีหมวดงานอย่างน้อย 1 หมวด');
      return;
    }
    setCategories(categories.filter((_, idx) => idx !== cIdx));
  };

  const updateCategoryName = (cIdx: number, name: string) => {
    const copy = [...categories];
    copy[cIdx].name = name;
    setCategories(copy);
  };

  const addItem = (cIdx: number) => {
    const copy = [...categories];
    const nextNo = copy[cIdx].items.length + 1;
    copy[cIdx].items.push({
      itemNo: nextNo,
      description: '',
      specification: '',
      unit: 'JOB',
      quantity: 1,
      materialPrice: 0,
      materialAmount: 0,
      laborPrice: 0,
      laborAmount: 0,
      unitPrice: 0,
      amount: 0,
      notes: '',
    });
    setCategories(copy);
  };

  const duplicateItem = (cIdx: number, iIdx: number) => {
    const copy = [...categories];
    const source = copy[cIdx].items[iIdx];
    const nextNo = copy[cIdx].items.length + 1;
    copy[cIdx].items.splice(iIdx + 1, 0, {
      ...source,
      itemNo: nextNo,
      description: `${source.description} (สำเนา)`,
    });
    setCategories(copy);
  };

  const removeItem = (cIdx: number, iIdx: number) => {
    const copy = [...categories];
    if (copy[cIdx].items.length <= 1) {
      alert('แต่ละหมวดงานต้องมีรายการอย่างน้อย 1 รายการ');
      return;
    }
    copy[cIdx].items = copy[cIdx].items.filter((_, idx) => idx !== iIdx);
    // Renumber
    copy[cIdx].items.forEach((it, idx) => {
      it.itemNo = idx + 1;
    });
    setCategories(copy);
  };

  const updateItemField = (
    cIdx: number,
    iIdx: number,
    field: keyof BoqItemInput,
    val: any
  ) => {
    const copy = [...categories];
    const target = { ...copy[cIdx].items[iIdx], [field]: val };

    if (
      field === 'quantity' ||
      field === 'materialPrice' ||
      field === 'laborPrice' ||
      field === 'unitPrice'
    ) {
      const q = field === 'quantity' ? Number(val) || 0 : Number(target.quantity) || 0;
      const m = field === 'materialPrice' ? Number(val) || 0 : Number(target.materialPrice) || 0;
      const l = field === 'laborPrice' ? Number(val) || 0 : Number(target.laborPrice) || 0;

      target.materialPrice = m;
      target.laborPrice = l;
      target.materialAmount = Math.round(q * m * 100) / 100;
      target.laborAmount = Math.round(q * l * 100) / 100;
      target.unitPrice = m + l > 0 ? m + l : (field === 'unitPrice' ? Number(val) || 0 : Number(target.unitPrice) || 0);
      target.amount =
        target.materialAmount + target.laborAmount > 0
          ? Math.round((target.materialAmount + target.laborAmount) * 100) / 100
          : Math.round(q * target.unitPrice * 100) / 100;
    }

    copy[cIdx].items[iIdx] = target;
    setCategories(copy);
  };

  // Live calculation
  const allFlat = categories.flatMap((c) =>
    c.items.map((i) => ({
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      materialPrice: i.materialPrice,
      laborPrice: i.laborPrice,
    }))
  );
  const totals = calculateDocumentTotals({
    items: allFlat,
    vatRate,
    isVatIncluded,
    discountType,
    discountValue,
    overheadRate,
    contractYears,
  });

  // Submit Handler
  const handleSubmit = async (e?: React.FormEvent, targetStatus: string = 'PENDING_REVIEW') => {
    if (e && e.preventDefault) e.preventDefault();
    if (!title.trim()) {
      alert('กรุณากรอกชื่องาน');
      return;
    }

    if (discountValue < 0) {
      alert('ส่วนลดไม่สามารถเป็นค่าติดลบได้');
      return;
    }
    if (discountType === 'PERCENT' && discountValue > 100) {
      alert('ส่วนลดเปอร์เซ็นต์ต้องไม่เกิน 100%');
      return;
    }
    if (discountType === 'AMOUNT' && totals.subtotal > 0 && discountValue > totals.subtotal) {
      alert('ส่วนลดต้องไม่เกินยอดรวมค่าใช้จ่าย (Subtotal)');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        documentNumber: documentNumber.trim() || undefined,
        documentType: docType,
        status: targetStatus,
        title: title.trim(),
        projectId: selectedProjectId || null,
        customerId: selectedCustomerId || null,
        locationId: selectedLocationId || null,
        customerName: customerName.trim() || null,
        customerAddress: customerAddress.trim() || null,
        customerTaxId: customerTaxId.trim() || null,
        workingLocation: workingLocation.trim() || null,
        attnName: attnName.trim() || null,
        contactPerson: contactPerson.trim() || null,
        contactPhone: contactPhone.trim() || null,
        sitePhotoUrl: serializeSitePhotoConfig(photoConfig),
        tableStyleJson: serializeBoqTableStyle(tableStyle),
        attachments,
        attachmentUrl: attachments[0]?.url || null,
        attachmentName: attachments[0]?.name || null,
        attachmentSize: attachments[0]?.size ?? null,
        contractYears: creationMode === 'attachment' ? 1 : contractYears,
        grandTotal: creationMode === 'attachment' ? (Number(attachmentGrandTotal) || 0) : undefined,
        documentDate,
        expiryDate: expiryDate || null,
        preparedBy,
        preparedSignatureUrl,
        preparedDate: preparedDate || null,
        checkedBy,
        checkedSignatureUrl,
        checkedDate: checkedDate || null,
        approvedBy,
        approvedSignatureUrl,
        approvedDate: approvedDate || null,
        clientSignerName,
        clientSignatureUrl,
        clientSignedDate: clientSignedDate || null,
        notes,
        paymentTerms: creationMode === 'attachment' ? null : paymentTerms,
        executionDuration: creationMode === 'attachment' ? null : executionDuration,
        warrantyDuration: creationMode === 'attachment' ? null : warrantyDuration,
        overheadRate: creationMode === 'attachment' ? 0 : overheadRate,
        vatRate: creationMode === 'attachment' ? 0 : vatRate,
        isVatIncluded,
        discountType,
        discountValue,
        categories: creationMode === 'attachment' ? [] : categories,
      };

      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        try { localStorage.removeItem(DRAFT_KEY); } catch {}
        alert(`บันทึกเอกสารเรียบร้อย! ได้รับเลขที่: ${data.document.documentNumber}`);
        router.push(`/documents/${data.document.id}`);
      } else {
        alert(data.error || 'เกิดข้อผิดพลาดในการบันทึก');
      }
    } catch {
      alert('เกิดข้อผิดพลาดในการเชื่อมต่อเครือข่าย');
    } finally {
      setSaving(false);
    }
  };

  const filteredProjects = selectedCustomerId
    ? projects.filter((p) => !p.customerId || p.customerId === selectedCustomerId)
    : projects;

  const isFormDirty = Boolean(
    title.trim() ||
    isCustomDocNumber ||
    photoConfig.sections.some((s) => s.photos.length > 0 || s.title.trim()) ||
    attachments.length > 0 ||
    excelRows.some((r) => {
      const description = r.description.trim();
      if (r.rowType === 'category') return Boolean(description);
      return (
        (description !== '' && description !== '-') ||
        (String(r.quantity).trim() !== '' && String(r.quantity).trim() !== '1') ||
        (r.unit.trim() !== '' && r.unit !== 'JOB') ||
        Boolean(String(r.materialPrice).trim() || String(r.laborPrice).trim())
      );
    })
  );

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isFormDirty && !saving) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isFormDirty, saving]);

  // Check for saved local draft once on mount
  useEffect(() => {
    if (draftChecked) return;
    setDraftChecked(true);
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.title || parsed.customerName || parsed.excelRows?.length > 2)) {
          setSavedDraftMeta({
            savedAt: parsed.savedAt || '',
            title: parsed.title || parsed.customerName || 'แบบร่างไม่มีชื่อ',
          });
        }
      }
    } catch {}
  }, [draftChecked]);

  // Auto-save form draft (debounced)
  useEffect(() => {
    if (!draftChecked || !isFormDirty || saving) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            savedAt: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
            title,
            selectedCustomerId,
            customerName,
            customerAddress,
            customerTaxId,
            selectedProjectId,
            workingLocation,
            attnName,
            contactPerson,
            contactPhone,
            notes,
            paymentTerms,
            overheadRate,
            vatRate,
            contractYears,
            documentDate,
            excelRows,
            tableStyle,
          })
        );
      } catch {}
    }, 800);
    return () => clearTimeout(t);
  }, [
    draftChecked,
    isFormDirty,
    saving,
    title,
    selectedCustomerId,
    customerName,
    customerAddress,
    customerTaxId,
    selectedProjectId,
    workingLocation,
    attnName,
    contactPerson,
    contactPhone,
    notes,
    paymentTerms,
    overheadRate,
    vatRate,
    contractYears,
    documentDate,
    excelRows,
    tableStyle,
  ]);

  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.title) setTitle(d.title);
      if (d.selectedCustomerId) setSelectedCustomerId(d.selectedCustomerId);
      if (d.customerName) setCustomerName(d.customerName);
      if (d.customerAddress) setCustomerAddress(d.customerAddress);
      if (d.customerTaxId) setCustomerTaxId(d.customerTaxId);
      if (d.selectedProjectId) setSelectedProjectId(d.selectedProjectId);
      if (d.workingLocation) setWorkingLocation(d.workingLocation);
      if (d.attnName) setAttnName(d.attnName);
      if (d.contactPerson) setContactPerson(d.contactPerson);
      if (d.contactPhone) setContactPhone(d.contactPhone);
      if (d.notes) setNotes(d.notes);
      if (d.paymentTerms) setPaymentTerms(d.paymentTerms);
      if (d.overheadRate !== undefined) setOverheadRate(d.overheadRate);
      if (d.vatRate !== undefined) setVatRate(d.vatRate);
      if (d.contractYears !== undefined) setContractYears(Math.min(99, Math.max(1, Math.floor(Number(d.contractYears) || 1))));
      if (d.documentDate) setDocumentDate(d.documentDate);
      if (Array.isArray(d.excelRows) && d.excelRows.length > 0) {
        setExcelRows(d.excelRows);
        setCategories(excelRowsToCategories(d.excelRows));
      }
      if (d.tableStyle) {
        setTableStyle(parseBoqTableStyle(d.tableStyle));
      }
      setSavedDraftMeta(null);
    } catch {}
  };

  const handleDiscardDraft = () => {
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    setSavedDraftMeta(null);
  };

  if (loading || !user || !canManageDocuments(user.role)) {
    return <div className="p-8 text-center text-slate-400">กำลังโหลด...</div>;
  }

  return (
    <div className="flex-1 flex flex-col pb-24">
      <Header
        title="สร้าง BOQ ใหม่ (New BOQ)"
        subtitle="กรอกข้อมูลโครงการ รายการงาน BOQ และเงื่อนไขทางการค้า"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (isFormDirty && !confirm('คุณมีข้อมูลที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้ใช่หรือไม่?')) return;
                router.push('/documents');
              }}
              className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(undefined, 'DRAFT')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold shadow-2xs disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกร่าง'}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(undefined, 'PENDING_REVIEW')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs disabled:opacity-50 transition"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'กำลังบันทึก...' : 'ส่งรออนุมัติ'}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(undefined, 'APPROVED')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'กำลังบันทึก...' : 'อนุมัติทันที'}
            </button>
          </div>
        }
      />

      <div className="p-4 sm:p-6 max-w-[1440px] mx-auto w-full space-y-5">
        {/* Auto-Saved Draft Restore Banner */}
        {savedDraftMeta && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2 text-amber-900">
              <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                พบแบบร่างที่บันทึกอัตโนมัติ: <strong>{savedDraftMeta.title}</strong>
                {savedDraftMeta.savedAt ? ` (เวลา ${savedDraftMeta.savedAt})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreDraft}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition"
              >
                กู้คืนข้อมูลที่พิมพ์ค้างไว้
              </button>
              <button
                type="button"
                onClick={handleDiscardDraft}
                className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-amber-800 font-semibold transition"
              >
                ลบทิ้ง
              </button>
            </div>
          </div>
        )}

        {/* UNIFIED SINGLE-SHEET BOQ CARD */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Top Unified Strip */}
          <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            {/* Left: BOQ badge + Tabs */}
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                BOQ
              </span>

              <div className="flex items-center bg-slate-200/60 p-0.5 rounded-lg ml-1">
                <button
                  type="button"
                  onClick={() => setSheetTab('edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition ${
                    sheetTab === 'edit'
                      ? 'bg-white text-slate-900 shadow-2xs border-b-2 border-[#107c41]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-[#107c41]" />
                  กรอกข้อมูล
                </button>
                <button
                  type="button"
                  onClick={() => setSheetTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition ${
                    sheetTab === 'preview'
                      ? 'bg-white text-slate-900 shadow-2xs border-b-2 border-blue-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  ดูหน้ากระดาษก่อนพิมพ์
                </button>
              </div>
            </div>

            {/* Right: toggles + mode switcher + live total */}
            <div className="flex flex-wrap items-center gap-2">
              {sheetTab === 'edit' && creationMode === 'table' && (
                <button
                  type="button"
                  onClick={() => setShowNotesColumn((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold transition ${
                    showNotesColumn
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                  title="เปิด/ปิดคอลัมน์โน้ตภายใน (ไม่แสดงใน PDF)"
                >
                  {showNotesColumn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  คอลัมน์โน้ตภายใน
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowInternalRef((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold transition ${
                  showInternalRef
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <PanelRightOpen className="w-3.5 h-3.5" />
                อ้างอิงภายใน
              </button>

              <div className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-lg border border-slate-300/70">
                <button
                  type="button"
                  onClick={() => setCreationMode('table')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition ${
                    creationMode === 'table'
                      ? 'bg-[#107c41] text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  ทำตารางในระบบ
                </button>
                <button
                  type="button"
                  onClick={() => setCreationMode('attachment')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition ${
                    creationMode === 'attachment'
                      ? 'bg-[#107c41] text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  แนบไฟล์เอกสารเดิม
                </button>
              </div>

              <div className="pl-2 border-l border-slate-300 text-xs font-bold text-slate-600 whitespace-nowrap">
                ยอดสุทธิ{' '}
                <span className="font-mono text-slate-900">
                  ฿{(creationMode === 'attachment' ? Number(attachmentGrandTotal) || 0 : totals.grandTotal).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Collapsible Internal Reference Drawer */}
          {showInternalRef && sheetTab === 'edit' && (
            <div className="px-4 py-3 bg-indigo-50/40 border-b border-indigo-200/70 space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">ผูกโครงการ (Project)</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedProjectId}
                      onChange={(e) => handleProjectChange(e.target.value)}
                      className="flex-1 min-w-0 border border-slate-300 rounded-md px-2 py-1.5 bg-white text-xs"
                    >
                      <option value="">-- ไม่ผูกโครงการ --</option>
                      {filteredProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectCode ? `[${p.projectCode}] ` : ''}{p.name}
                        </option>
                      ))}
                    </select>
                    {canManageProjects(user.role) && (
                      <button
                        type="button"
                        onClick={() => setShowNewProjectModal(true)}
                        className="px-2 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shrink-0"
                        title="สร้างโครงการใหม่"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">เลขผู้เสียภาษีลูกค้า</label>
                  <input
                    type="text"
                    value={customerTaxId}
                    onChange={(e) => setCustomerTaxId(e.target.value)}
                    placeholder="01055xxxxxxxx"
                    className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">ยืนราคาถึงวันที่ (พ.ศ.)</label>
                  <ThaiDateInput value={expiryDate} onChange={setExpiryDate} allowEmpty />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">ผู้จัดทำ</label>
                    <input
                      type="text"
                      value={preparedBy}
                      onChange={(e) => setPreparedBy(e.target.value)}
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">ผู้ตรวจสอบ</label>
                    <input
                      type="text"
                      value={checkedBy}
                      onChange={(e) => setCheckedBy(e.target.value)}
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

              {creationMode === 'table' && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-indigo-200/60">
                  <span className="text-[11px] font-semibold text-indigo-900 mr-1">เครื่องมือช่วยกรอก:</span>
                  <button
                    type="button"
                    onClick={handleOpenCloneDocModal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-sky-50 text-sky-800 border border-sky-200 font-semibold"
                  >
                    <History className="w-3.5 h-3.5 text-sky-600" />
                    ดึงรายการจากเอกสารเดิม
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTemplateModal(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    โหลดจาก Template
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewTemplateName(title.trim() || '');
                      setShowSaveTemplateModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-amber-600" />
                    บันทึกเป็น Template
                  </button>
                  {canManageProjects(user.role) && (
                    <button
                      type="button"
                      onClick={() => setShowNewCustomerModal(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5 text-blue-600" />
                      เพิ่มลูกค้าใหม่
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Live Print Preview Tab */}
          {sheetTab === 'preview' ? (
            <QuotationLivePreview
              company={companyInfo}
              documentNumber={documentNumber}
              title={title}
              customerName={customerName}
              customerAddress={customerAddress}
              workingLocation={workingLocation}
              attnName={attnName}
              contactPerson={contactPerson}
              contactPhone={contactPhone}
              documentDate={documentDate}
              categories={categories}
              totals={totals}
              contractYears={contractYears}
              vatRate={vatRate}
              notes={notes}
              paymentTerms={paymentTerms}
              clientSignerName={clientSignerName}
              clientSignatureUrl={clientSignatureUrl}
              clientSignedDate={clientSignedDate}
              approvedBy={approvedBy}
              approvedSignatureUrl={approvedSignatureUrl}
              tableStyle={tableStyle}
              photoConfig={photoConfig}
            />
          ) : (
            <>
              {/* Compact 2-Column 5-Row Excel Header Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-200 text-xs">
                {/* Left 5 Rows */}
                <div className="lg:col-span-7 lg:border-r border-slate-200 divide-y divide-slate-200">
                  <div className="flex items-center relative">
                    <span className="w-24 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      ลูกค้า :
                    </span>
                    <input
                      type="text"
                      value={customerName}
                      onFocus={() => setShowCustomerDropdown(true)}
                      onBlur={() => setTimeout(() => setShowCustomerDropdown(false), 180)}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        setShowCustomerDropdown(true);
                      }}
                      placeholder="พิมพ์ค้นหาชื่อลูกค้า หรือ บริษัทลูกค้า"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setShowCustomerDropdown((v) => !v);
                      }}
                      className="px-2.5 py-2 text-slate-400 hover:text-slate-700 border-l border-slate-100"
                      title="เลือกลูกค้าจากรายชื่อ"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    {showCustomerDropdown && (
                      <div className="absolute left-24 right-0 top-full z-40 mt-0.5 bg-white border border-slate-200 rounded-lg shadow-xl max-h-56 overflow-y-auto text-xs">
                        {customers
                          .filter((c) => !customerName.trim() || c.name.toLowerCase().includes(customerName.toLowerCase()))
                          .slice(0, 12)
                          .map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleCustomerChange(c.id);
                                setShowCustomerDropdown(false);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-0"
                            >
                              <div className="font-semibold text-slate-900">{c.name}</div>
                              {c.address && <div className="text-[10px] text-slate-500 truncate">{c.address}</div>}
                            </button>
                          ))}
                        {canManageProjects(user.role) && (
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setShowCustomerDropdown(false);
                              setShowNewCustomerModal(true);
                            }}
                            className="w-full text-left px-3 py-2 bg-slate-50 hover:bg-blue-50 text-blue-700 font-bold flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            เพิ่มลูกค้าใหม่
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center">
                    <span className="w-24 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      ที่อยู่ :
                    </span>
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="ที่อยู่ / สาขา / ที่ตั้ง"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>

                  <div className="flex items-center">
                    <span className="w-24 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      ชื่องาน <span className="text-rose-500">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="เช่น งานซ่อมบำรุงระบบปรับอากาศ ชั้น 2"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>

                  <div className="flex items-center">
                    <span className="w-24 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      สถานที่ :
                    </span>
                    <input
                      type="text"
                      value={workingLocation}
                      onChange={(e) => setWorkingLocation(e.target.value)}
                      placeholder="เช่น อาคารสำนักงาน ชั้น 3"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>

                  <div className="flex items-center">
                    <span className="w-24 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      เรียน :
                    </span>
                    <input
                      type="text"
                      value={attnName}
                      onChange={(e) => setAttnName(e.target.value)}
                      placeholder="ผู้จัดการฝ่ายวิศวกรรม"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>
                </div>

                {/* Right 5 Rows */}
                <div className="lg:col-span-5 divide-y divide-slate-200 border-t lg:border-t-0 border-slate-200">
                  <div className="flex items-center">
                    <span className="w-32 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200 uppercase text-[11px]">
                      QUOTATION NO :
                    </span>
                    <input
                      type="text"
                      value={documentNumber}
                      onChange={(e) => {
                        setIsCustomDocNumber(true);
                        setDocumentNumber(e.target.value);
                      }}
                      placeholder="PP-69-001"
                      className="flex-1 min-w-0 px-3 py-2 bg-white font-mono font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>

                  <div className="flex items-center">
                    <span className="w-32 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200 uppercase text-[11px]">
                      วันที่ / DATE :
                    </span>
                    <div className="flex-1 min-w-0 px-2 py-0.5">
                      <ThaiDateInput value={documentDate} onChange={setDocumentDate} />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <span className="w-32 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200 uppercase text-[11px]">
                      CONTACT :
                    </span>
                    <input
                      type="text"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      placeholder="ชื่อผู้เสนอราคา / ผู้ติดต่อ"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>

                  <div className="flex items-center">
                    <span className="w-32 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      โทรศัพท์ :
                    </span>
                    <input
                      type="text"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="062-989-5256"
                      className="flex-1 min-w-0 px-3 py-2 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                    />
                  </div>

                  <div className="flex items-center">
                    <span className="w-32 px-3 py-2 bg-slate-50/70 font-bold text-slate-700 shrink-0 border-r border-slate-200">
                      หน้า :
                    </span>
                    <span className="flex-1 px-3 py-2 text-slate-400 italic">
                      ระบบใส่ให้ตอนพิมพ์
                    </span>
                  </div>
                </div>
              </div>

              {/* Table Mode Body: Embedded Excel Grid + Integrated Totals Table */}
              {creationMode === 'table' ? (
                <>
                  <ExcelBoqGrid
                    embedded
                    showNotesColumn={showNotesColumn}
                    rows={excelRows}
                    onChange={handleExcelRowsChange}
                    tableStyle={tableStyle}
                    onTableStyleChange={setTableStyle}
                  />
                  <BoqInlineTotalsTable
                    totals={totals}
                    contractYears={contractYears}
                    onContractYearsChange={setContractYears}
                    discountType={discountType}
                    onDiscountTypeChange={setDiscountType}
                    discountValue={discountValue}
                    onDiscountValueChange={setDiscountValue}
                    overheadRate={overheadRate}
                    onOverheadRateChange={setOverheadRate}
                    vatRate={vatRate}
                    onVatRateChange={setVatRate}
                    isVatIncluded={isVatIncluded}
                    onIsVatIncludedChange={setIsVatIncluded}
                  />
                </>
              ) : (
                <div className="p-6 space-y-5">
                  <ReferenceAttachmentsCard
                    attachments={attachments}
                    canEdit={true}
                    uploading={uploadingAttachment}
                    onUploadFiles={handleUploadAttachments}
                    onRemove={handleRemoveAttachment}
                    onSetPrimary={handleSetPrimaryAttachment}
                    title="แนบไฟล์เอกสารต้นฉบับ / สัญญาเดิม (สำหรับลง BOQ เก่า)"
                  />
                  <div className="max-w-md space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      ยอดเงินรวมทั้งสิ้นตามเอกสารแนบ (บาท):
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="any"
                        value={attachmentGrandTotal}
                        onChange={(e) => setAttachmentGrandTotal(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="เช่น 150000 (หรือเว้นว่างไว้หากยังไม่สรุปยอด)"
                        className="w-full border-2 border-slate-300 rounded-lg pl-8 pr-4 py-2 text-sm font-mono font-bold focus:border-blue-600 focus:outline-none bg-white"
                      />
                      <span className="absolute left-3 top-2.5 font-bold text-slate-400">฿</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Supporting Sections below the Unified Sheet (edit tab + table mode) */}
        {sheetTab === 'edit' && creationMode === 'table' && (
          <>

        {/* Section 3: Commercial Terms */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
            เงื่อนไขทางการค้าและหมายเหตุท้ายเอกสาร
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ระยะเวลาดำเนินงาน
              </label>
              <input
                type="text"
                value={executionDuration}
                onChange={(e) => setExecutionDuration(e.target.value)}
                placeholder="เช่น 45 วัน นับจากได้รับหนังสือแจ้งเริ่มงาน"
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ระยะเวลารับประกันงาน
              </label>
              <input
                type="text"
                value={warrantyDuration}
                onChange={(e) => setWarrantyDuration(e.target.value)}
                placeholder="เช่น 1 ปี นับจากวันส่งมอบงาน"
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เงื่อนไขการชำระเงิน
              </label>
              <textarea
                rows={3}
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="เช่น งวดที่ 1 มัดจำ 30%&#10;งวดที่ 2 เบิก 40%..."
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">หมายเหตุเพิ่มเติม</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ระบุข้อกำหนดเพิ่มเติม..."
              className="w-full border border-slate-300 rounded p-2 text-xs bg-white"
            />
          </div>
        </div>

        {/* Signatures & Attached Photo */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div>
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Camera className="w-4 h-4 text-blue-600" />
              ลายเซ็นดิจิทัลและผู้ลงนาม (Signatures & Approvals)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              สามารถกรอกชื่อ กำหนดวันที่ และแนบรูปภาพลายเซ็นดิจิทัลสำหรับแต่ละคน เพื่อแสดงผลท้ายเอกสารและ PDF
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1. ผู้ตกลงรับราคา */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">1. ผู้ตกลงรับราคา</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-semibold">Customer / Client</span>
              </div>
              <p className="text-[11px] text-slate-500">สามารถเขียนชื่อ หรือแนบรูปลายเซ็น (หรือเว้นไว้เซ็นสด)</p>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">ชื่อ-นามสกุล ผู้ตกลงรับราคา</label>
                <input
                  type="text"
                  value={clientSignerName}
                  onChange={(e) => setClientSignerName(e.target.value)}
                  placeholder="เช่น นายสมชาย ใจดี หรือเว้นว่างหากเซ็นสด"
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">วันที่ตกลงรับราคา (พ.ศ.)</label>
                <ThaiDateInput value={clientSignedDate} onChange={setClientSignedDate} allowEmpty />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">รูปลายเซ็นดิจิทัล (ถ้ามี)</label>
                {clientSignatureUrl ? (
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex flex-col gap-2">
                    <div className="flex items-center justify-center bg-slate-50/60 rounded p-1.5 min-h-[50px]">
                      <img src={clientSignatureUrl} alt="ลายเซ็นลูกค้า" className="h-10 max-w-[140px] object-contain" />
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSignModalConfig({
                              isOpen: true,
                              title: 'เซ็นลายเซ็นผู้ตกลงรับราคา',
                              onSave: (url) => setClientSignatureUrl(url),
                            })
                          }
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1"
                        >
                          <PenTool className="w-3 h-3 text-slate-600" />
                          <span>เซ็นใหม่</span>
                        </button>
                        <label className="cursor-pointer px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1">
                          <Upload className="w-3 h-3 text-slate-600" />
                          <span>แนบไฟล์ใหม่</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadSignature(f, setClientSignatureUrl);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => setClientSignatureUrl('')}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        title="ลบลายเซ็น"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSignModalConfig({
                          isOpen: true,
                          title: 'เซ็นลายเซ็นผู้ตกลงรับราคา',
                          onSave: (url) => setClientSignatureUrl(url),
                        })
                      }
                      className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 text-[11px] font-semibold transition shadow-2xs"
                    >
                      <PenTool className="w-3.5 h-3.5 text-emerald-600" />
                      <span>เซ็นสด</span>
                    </button>
                    <label className="cursor-pointer flex items-center justify-center gap-1.5 p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      <span>แนบไฟล์</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadSignature(f, setClientSignatureUrl);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* 2. ผู้จัดทำและเสนอราคา */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">2. ผู้จัดทำและเสนอราคา</span>
                <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-semibold">Prepared By</span>
              </div>
              <p className="text-[11px] text-slate-500">เลือกพิมพ์ชื่อลงในช่อง หรือแนบรูปลายเซ็นดิจิทัล</p>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">ชื่อ-นามสกุล ผู้จัดทำ</label>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  placeholder="เช่น คุณสมหญิง รักงาน"
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">วันที่เสนอราคา (พ.ศ.)</label>
                <ThaiDateInput value={preparedDate} onChange={setPreparedDate} allowEmpty />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">รูปลายเซ็นดิจิทัล (ถ้ามี)</label>
                {preparedSignatureUrl ? (
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex flex-col gap-2">
                    <div className="flex items-center justify-center bg-slate-50/60 rounded p-1.5 min-h-[50px]">
                      <img src={preparedSignatureUrl} alt="ลายเซ็น" className="h-10 max-w-[140px] object-contain" />
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSignModalConfig({
                              isOpen: true,
                              title: 'เซ็นลายเซ็นผู้จัดทำและเสนอราคา',
                              onSave: (url) => setPreparedSignatureUrl(url),
                            })
                          }
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1"
                        >
                          <PenTool className="w-3 h-3 text-slate-600" />
                          <span>เซ็นใหม่</span>
                        </button>
                        <label className="cursor-pointer px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1">
                          <Upload className="w-3 h-3 text-slate-600" />
                          <span>แนบไฟล์ใหม่</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadSignature(f, setPreparedSignatureUrl);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreparedSignatureUrl('')}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        title="ลบลายเซ็น"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSignModalConfig({
                          isOpen: true,
                          title: 'เซ็นลายเซ็นผู้จัดทำและเสนอราคา',
                          onSave: (url) => setPreparedSignatureUrl(url),
                        })
                      }
                      className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-blue-300 bg-white hover:bg-blue-50 text-blue-800 text-[11px] font-semibold transition shadow-2xs"
                    >
                      <PenTool className="w-3.5 h-3.5 text-blue-600" />
                      <span>เซ็นสด</span>
                    </button>
                    <label className="cursor-pointer flex items-center justify-center gap-1.5 p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      <span>แนบไฟล์</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadSignature(f, setPreparedSignatureUrl);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* 3. บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">3. บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด</span>
                <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded font-semibold">Authorized</span>
              </div>
              <p className="text-[11px] text-slate-500">ผู้มีอำนาจลงนาม พร้อมลายเซ็นและตราประทับบริษัท</p>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">ชื่อ / ตำแหน่ง</label>
                <input
                  type="text"
                  value={approvedBy}
                  onChange={(e) => setApprovedBy(e.target.value)}
                  placeholder="เช่น ผู้มีอำนาจลงนาม / AUTHORIZED SIGNATURE"
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">วันที่อนุมัติ (พ.ศ.)</label>
                <ThaiDateInput value={approvedDate} onChange={setApprovedDate} allowEmpty />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">รูปลายเซ็น + ตราประทับ</label>
                {approvedSignatureUrl ? (
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex flex-col gap-2">
                    <div className="flex items-center justify-center bg-slate-50/60 rounded p-1.5 min-h-[50px]">
                      <img src={approvedSignatureUrl} alt="ลายเซ็น" className="h-10 max-w-[140px] object-contain" />
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSignModalConfig({
                              isOpen: true,
                              title: 'เซ็นลายเซ็นผู้มีอำนาจลงนาม',
                              onSave: (url) => setApprovedSignatureUrl(url),
                            })
                          }
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1"
                        >
                          <PenTool className="w-3 h-3 text-slate-600" />
                          <span>เซ็นใหม่</span>
                        </button>
                        <label className="cursor-pointer px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium inline-flex items-center gap-1">
                          <Upload className="w-3 h-3 text-slate-600" />
                          <span>แนบไฟล์ใหม่</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadSignature(f, setApprovedSignatureUrl);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => setApprovedSignatureUrl('')}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        title="ลบลายเซ็น"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSignModalConfig({
                          isOpen: true,
                          title: 'เซ็นลายเซ็นผู้มีอำนาจลงนาม',
                          onSave: (url) => setApprovedSignatureUrl(url),
                        })
                      }
                      className="flex items-center justify-center gap-1.5 p-2 rounded-lg border border-purple-300 bg-white hover:bg-purple-50 text-purple-800 text-[11px] font-semibold transition shadow-2xs"
                    >
                      <PenTool className="w-3.5 h-3.5 text-purple-600" />
                      <span>เซ็นสด</span>
                    </button>
                    <label className="cursor-pointer flex items-center justify-center gap-1.5 p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      <span>แนบไฟล์</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadSignature(f, setApprovedSignatureUrl);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Grouped Site Photos Section with per-page control, page placement, inline captions & drawing */}
          <SitePhotoSectionsEditor config={photoConfig} onChange={setPhotoConfig} />
        </div>

        <ReferenceAttachmentsCard
          attachments={attachments}
          canEdit={true}
          uploading={uploadingAttachment}
          onUploadFiles={handleUploadAttachments}
          onRemove={handleRemoveAttachment}
          onSetPrimary={handleSetPrimaryAttachment}
        />
        </>
        )}

        {/* Bottom Actions Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                เลือกปลายทางของการบันทึกเอกสาร
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                เลือกส่งเข้ากระบวนการรออนุมัติ (ไปแท็บรอ Approve) หรือบันทึกเก็บเป็นเอกสารที่อนุมัติแล้วทันที
              </p>
            </div>
            {attachments.length > 0 && (
              <div className="text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                <span>📎 แนบไฟล์อ้างอิงแล้ว {attachments.length} ไฟล์</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Link
              href="/documents"
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              ยกเลิก
            </Link>

            <button
              type="button"
              onClick={() => handleSubmit(undefined, 'DRAFT')}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs md:text-sm font-bold shadow-2xs disabled:opacity-50 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกร่าง'}
            </button>

            <button
              type="button"
              onClick={() => handleSubmit(undefined, 'PENDING_REVIEW')}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs md:text-sm font-bold shadow-md disabled:opacity-50 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'ส่งรออนุมัติ'}
            </button>

            <button
              type="button"
              onClick={() => handleSubmit(undefined, 'APPROVED')}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs md:text-sm font-bold shadow-md disabled:opacity-50 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'อนุมัติทันที'}
            </button>
          </div>
        </div>
      </div>

      {/* Quick Add Location Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-blue-600" />
                เพิ่มสถานที่ใหม่
              </h3>
              <button
                onClick={() => setShowLocationModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLocation} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อสถานที่ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  placeholder="เช่น บ้านพักอาศัย ชั้น 2 ห้องน้ำ"
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ที่อยู่สถานที่</label>
                <input
                  type="text"
                  value={newLocationAddress}
                  onChange={(e) => setNewLocationAddress(e.target.value)}
                  placeholder="ที่อยู่หรือจุดสังเกต..."
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">หมายเหตุสถานที่</label>
                <input
                  type="text"
                  value={newLocationNotes}
                  onChange={(e) => setNewLocationNotes(e.target.value)}
                  placeholder="เช่น ทางเข้าขนวัสดุด้านหลังบ้าน"
                  className="w-full border border-slate-300 rounded p-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowLocationModal(false)}
                  className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  บันทึกสถานที่
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Load Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                เลือกโหลดรายการจาก Template มาตรฐาน
              </h3>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3">
              {templates.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  ยังไม่มี Template ในระบบ
                </div>
              ) : (
                templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-4 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">{tpl.name}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100 text-indigo-800">
                          {tpl.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{tpl.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
                    >
                      เลือกใช้เทมเพลตนี้
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* Quick Add Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-indigo-600" />
                สร้างโครงการใหม่สำหรับลูกค้านี้
              </h3>
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อโครงการ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="เช่น โครงการรีโนเวทบ้านพักอาศัย"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัสโครงการ (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={newProjectCode}
                  onChange={(e) => setNewProjectCode(e.target.value)}
                  placeholder="เช่น PJ-69-005"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {customerName && (
                <div className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  ลูกค้า: <strong className="text-slate-800">{customerName}</strong>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingProject}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
                >
                  {savingProject ? 'กำลังสร้าง...' : 'สร้างและเลือกโครงการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Signature Pad Modal */}
      <SignaturePadModal
        isOpen={signModalConfig.isOpen}
        title={signModalConfig.title}
        onClose={() => setSignModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onSave={signModalConfig.onSave}
      />

      {/* Quick Add Customer Modal */}
      {showNewCustomerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Building className="w-4 h-4 text-blue-600" />
                เพิ่มรายชื่อลูกค้าใหม่ (บันทึกลงระบบทันที)
              </h3>
              <button
                type="button"
                onClick={() => setShowNewCustomerModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อลูกค้า / บริษัท <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="เช่น บริษัท โรงพยาบาลพญาไท 2 จำกัด"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">เลขประจำตัวผู้เสียภาษี</label>
                  <input
                    type="text"
                    value={newCustomerTaxId}
                    onChange={(e) => setNewCustomerTaxId(e.target.value)}
                    placeholder="13 หลัก (ถ้ามี)"
                    className="w-full border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                  <input
                    type="text"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    placeholder="02-xxx-xxxx"
                    className="w-full border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ที่อยู่</label>
                <textarea
                  rows={2}
                  value={newCustomerAddress}
                  onChange={(e) => setNewCustomerAddress(e.target.value)}
                  placeholder="เลขที่ ถนน แขวง เขต จังหวัด รหัสไปรษณีย์"
                  className="w-full border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewCustomerModal(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 font-semibold text-white shadow-xs disabled:opacity-50"
                >
                  {savingCustomer ? 'กำลังบันทึก...' : 'บันทึกและเลือกลูกค้านี้'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clone from Existing Document Modal */}
      {showCloneDocModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 max-h-[85vh] flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <History className="w-4 h-4 text-sky-600" />
                ดึงรายการ BOQ จากเอกสารเดิมในระบบ
              </h3>
              <button
                type="button"
                onClick={() => setShowCloneDocModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={cloneDocSearch}
              onChange={(e) => setCloneDocSearch(e.target.value)}
              placeholder="ค้นหาเลขที่เอกสาร, ชื่องาน หรือชื่อลูกค้า..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-sky-500 focus:outline-none"
            />
            <div className="flex-1 overflow-y-auto space-y-2">
              {loadingExistingDocs ? (
                <div className="text-center py-8 text-xs text-slate-400">กำลังโหลดรายการเอกสาร...</div>
              ) : existingDocs.filter((d) => {
                  const q = cloneDocSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (d.documentNumber || '').toLowerCase().includes(q) ||
                    (d.title || '').toLowerCase().includes(q) ||
                    (d.customerName || d.customer?.name || '').toLowerCase().includes(q)
                  );
                }).length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">ไม่พบเอกสารที่ตรงกับคำค้นหา</div>
              ) : (
                existingDocs
                  .filter((d) => {
                    const q = cloneDocSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (d.documentNumber || '').toLowerCase().includes(q) ||
                      (d.title || '').toLowerCase().includes(q) ||
                      (d.customerName || d.customer?.name || '').toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 30)
                  .map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-lg border border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 transition flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-blue-900">{doc.documentNumber}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            {doc.documentType}
                          </span>
                        </div>
                        <div className="font-semibold text-xs text-slate-900 truncate mt-0.5">{doc.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {doc.customerName || doc.customer?.name || '-'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyExistingDoc(doc.id)}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shrink-0"
                      >
                        ดึงรายการนี้
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Current Items as Template Modal */}
      {showSaveTemplateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <BookmarkPlus className="w-4 h-4 text-amber-600" />
                บันทึกรายการปัจจุบันเป็น Template ใช้งานซ้ำ
              </h3>
              <button
                type="button"
                onClick={() => setShowSaveTemplateModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAsTemplate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อ Template <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="เช่น ชุดงานทาสีภายนอกอาคารมาตรฐาน"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  autoFocus
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">หมวดหมู่ Template</label>
                <input
                  type="text"
                  value={newTemplateCategory}
                  onChange={(e) => setNewTemplateCategory(e.target.value)}
                  placeholder="เช่น งานสี / งานประตู / งานประปา"
                  className="w-full border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSaveTemplateModal(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingTemplate}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 font-semibold text-white shadow-xs disabled:opacity-50"
                >
                  {savingTemplate ? 'กำลังบันทึก...' : 'บันทึก Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default function NewDocumentPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">กำลังโหลด...</div>}>
      <NewDocumentForm />
    </Suspense>
  );
}
