import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { normalizeAttachmentFields } from '@/lib/attachmentUtils';
import { isAdminRole } from '@/lib/roles';

export const dynamic = 'force-dynamic';

function optStr(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function optDate(val: unknown): Date | null {
  if (!val) return null;
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || !isAdminRole(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถสำรองข้อมูลได้' }, { status: 403 });
    }

    const [
      users,
      customers,
      locations,
      projects,
      projectMembers,
      documents,
      revisions,
      categories,
      items,
      templates,
      companySettings,
      sequences,
      auditLogs,
    ] = await Promise.all([
      prisma.user.findMany({
        select: { id: true, username: true, email: true, name: true, role: true, customerId: true, isActive: true, createdAt: true, updatedAt: true },
      }),
      prisma.customer.findMany(),
      prisma.location.findMany(),
      prisma.project.findMany(),
      prisma.projectMember.findMany(),
      prisma.document.findMany(),
      prisma.documentRevision.findMany(),
      prisma.boqCategory.findMany(),
      prisma.boqItem.findMany(),
      prisma.documentTemplate.findMany(),
      prisma.companySettings.findMany({ select: {
        id: true, companyNameTh: true, companyNameEn: true, taxId: true, address: true, phone: true,
        email: true, website: true, logoUrl: true, signatureUrl: true, approverName: true, quotationPrefix: true, boqPrefix: true,
        defaultVatRate: true, defaultPaymentTerms: true, defaultWarrantyDuration: true, updatedAt: true,
      } }),
      prisma.documentSequence.findMany(),
      prisma.auditLog.findMany({ take: 200 }),
    ]);

    const backupPayload = {
      backupTimestamp: new Date().toISOString(),
      version: '1.0',
      exportedBy: currentUser.username,
      data: {
        users,
        customers,
        locations,
        projects,
        projectMembers,
        documents,
        revisions,
        categories,
        items,
        templates,
        companySettings,
        sequences,
        auditLogs,
      },
    };

    return new NextResponse(JSON.stringify(backupPayload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="boq_system_backup_${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (error) {
    console.error('Backup error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการสำรองข้อมูล' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || !isAdminRole(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถกู้คืนข้อมูลได้' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const data = body?.data;
    if (!data || typeof data !== 'object') {
      return NextResponse.json({ error: 'รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง (ไม่พบ object data)' }, { status: 400 });
    }

    const arr = (key: string): any[] => (Array.isArray(data[key]) ? data[key] : []);
    const restored = {
      customers: 0,
      projects: 0,
      locations: 0,
      projectMembers: 0,
      documents: 0,
      revisions: 0,
      categories: 0,
      items: 0,
      templates: 0,
      sequences: 0,
      companySettings: 0,
    };

    await prisma.$transaction(async (tx) => {
      const existingUsers = await tx.user.findMany({ select: { id: true } });
      const validUserIds = new Set(existingUsers.map((u) => u.id));
      const resolveUserId = (id: unknown) =>
        typeof id === 'string' && validUserIds.has(id) ? id : currentUser.userId;

      for (const s of arr('companySettings')) {
        if (!s || typeof s.companyNameTh !== 'string') continue;
        await tx.companySettings.upsert({
          where: { id: 'default' },
          update: {
            companyNameTh: s.companyNameTh,
            ...(typeof s.companyNameEn === 'string' ? { companyNameEn: s.companyNameEn } : {}),
            ...(typeof s.taxId === 'string' ? { taxId: s.taxId } : {}),
            ...(typeof s.address === 'string' ? { address: s.address } : {}),
            ...(typeof s.phone === 'string' ? { phone: s.phone } : {}),
            ...(typeof s.email === 'string' ? { email: s.email } : {}),
            ...(typeof s.website === 'string' ? { website: s.website } : {}),
            logoUrl: optStr(s.logoUrl),
            signatureUrl: optStr(s.signatureUrl),
            approverName: optStr(s.approverName),
            ...(typeof s.quotationPrefix === 'string' ? { quotationPrefix: s.quotationPrefix } : {}),
            ...(typeof s.boqPrefix === 'string' ? { boqPrefix: s.boqPrefix } : {}),
            defaultVatRate: toNum(s.defaultVatRate, 7.0),
            ...(typeof s.defaultPaymentTerms === 'string' ? { defaultPaymentTerms: s.defaultPaymentTerms } : {}),
            ...(typeof s.defaultWarrantyDuration === 'string' ? { defaultWarrantyDuration: s.defaultWarrantyDuration } : {}),
          },
          create: {
            id: 'default',
            companyNameTh: s.companyNameTh,
            companyNameEn: typeof s.companyNameEn === 'string' ? s.companyNameEn : 'PERMPOON CONSTRUCTION CO.,LTD.',
            taxId: typeof s.taxId === 'string' ? s.taxId : '0105569095178',
            address: typeof s.address === 'string' ? s.address : '',
            phone: typeof s.phone === 'string' ? s.phone : '',
            email: typeof s.email === 'string' ? s.email : '',
            website: typeof s.website === 'string' ? s.website : '',
            logoUrl: optStr(s.logoUrl),
            signatureUrl: optStr(s.signatureUrl),
            approverName: optStr(s.approverName),
            quotationPrefix: typeof s.quotationPrefix === 'string' ? s.quotationPrefix : 'PP',
            boqPrefix: typeof s.boqPrefix === 'string' ? s.boqPrefix : 'PP',
            defaultVatRate: toNum(s.defaultVatRate, 7.0),
          },
        });
        restored.companySettings += 1;
      }

      const customerIdMap = new Map<string, string>();
      for (const c of arr('customers')) {
        if (!c?.id || !c?.name || !c?.code) continue;
        const byCode = await tx.customer.findUnique({ where: { code: String(c.code) }, select: { id: true } });
        const targetId = byCode ? byCode.id : String(c.id);
        await tx.customer.upsert({
          where: { id: targetId },
          update: {
            name: String(c.name),
            taxId: optStr(c.taxId),
            address: optStr(c.address),
            contactPerson: optStr(c.contactPerson),
            phone: optStr(c.phone),
            email: optStr(c.email),
            notes: optStr(c.notes),
          },
          create: {
            id: targetId,
            code: String(c.code),
            name: String(c.name),
            taxId: optStr(c.taxId),
            address: optStr(c.address),
            contactPerson: optStr(c.contactPerson),
            phone: optStr(c.phone),
            email: optStr(c.email),
            notes: optStr(c.notes),
          },
        });
        customerIdMap.set(String(c.id), targetId);
        restored.customers += 1;
      }

      const projectIdMap = new Map<string, string>();
      for (const p of arr('projects')) {
        if (!p?.id || !p?.name || !p?.projectCode) continue;
        const byCode = await tx.project.findUnique({ where: { projectCode: String(p.projectCode) }, select: { id: true } });
        const targetId = byCode ? byCode.id : String(p.id);
        const mappedCustId = p.customerId ? (customerIdMap.get(String(p.customerId)) ?? null) : null;
        await tx.project.upsert({
          where: { id: targetId },
          update: {
            name: String(p.name),
            customerId: mappedCustId,
            workingLocation: optStr(p.workingLocation),
            projectAddress: optStr(p.projectAddress),
            coordinatorName: optStr(p.coordinatorName),
            coordinatorPhone: optStr(p.coordinatorPhone),
            notes: optStr(p.notes),
            projectYear: typeof p.projectYear === 'number' ? p.projectYear : null,
            status: typeof p.status === 'string' ? p.status : 'Active',
          },
          create: {
            id: targetId,
            projectCode: String(p.projectCode),
            name: String(p.name),
            customerId: mappedCustId,
            workingLocation: optStr(p.workingLocation),
            projectAddress: optStr(p.projectAddress),
            coordinatorName: optStr(p.coordinatorName),
            coordinatorPhone: optStr(p.coordinatorPhone),
            notes: optStr(p.notes),
            projectYear: typeof p.projectYear === 'number' ? p.projectYear : null,
            status: typeof p.status === 'string' ? p.status : 'Active',
          },
        });
        projectIdMap.set(String(p.id), targetId);
        restored.projects += 1;
      }

      const locationIdMap = new Map<string, string>();
      for (const l of arr('locations')) {
        if (!l?.id || !l?.name) continue;
        const mappedProjId = l.projectId ? (projectIdMap.get(String(l.projectId)) ?? null) : null;
        await tx.location.upsert({
          where: { id: String(l.id) },
          update: {
            name: String(l.name),
            address: optStr(l.address),
            notes: optStr(l.notes),
            projectId: mappedProjId,
          },
          create: {
            id: String(l.id),
            name: String(l.name),
            address: optStr(l.address),
            notes: optStr(l.notes),
            projectId: mappedProjId,
          },
        });
        locationIdMap.set(String(l.id), String(l.id));
        restored.locations += 1;
      }

      for (const m of arr('projectMembers')) {
        if (!m?.userId || !m?.projectId) continue;
        const mappedProjId = projectIdMap.get(String(m.projectId));
        if (!mappedProjId || !validUserIds.has(String(m.userId))) continue;
        await tx.projectMember.upsert({
          where: { userId_projectId: { userId: String(m.userId), projectId: mappedProjId } },
          update: {},
          create: { userId: String(m.userId), projectId: mappedProjId },
        });
        restored.projectMembers += 1;
      }

      for (const tpl of arr('templates')) {
        if (!tpl?.id || !tpl?.name || typeof tpl.defaultItemsJson !== 'string') continue;
        await tx.documentTemplate.upsert({
          where: { id: String(tpl.id) },
          update: {
            name: String(tpl.name),
            description: optStr(tpl.description),
            category: typeof tpl.category === 'string' ? tpl.category : 'General',
            defaultItemsJson: tpl.defaultItemsJson,
            isSystem: Boolean(tpl.isSystem),
          },
          create: {
            id: String(tpl.id),
            name: String(tpl.name),
            description: optStr(tpl.description),
            category: typeof tpl.category === 'string' ? tpl.category : 'General',
            defaultItemsJson: tpl.defaultItemsJson,
            createdById: resolveUserId(tpl.createdById),
            isSystem: Boolean(tpl.isSystem),
          },
        });
        restored.templates += 1;
      }

      for (const seq of arr('sequences')) {
        if (!seq?.docType || typeof seq.year !== 'number' || typeof seq.prefix !== 'string') continue;
        await tx.documentSequence.upsert({
          where: { docType_year: { docType: String(seq.docType), year: seq.year } },
          update: {
            currentSequence: Math.max(0, Math.floor(toNum(seq.currentSequence, 0))),
            prefix: seq.prefix,
          },
          create: {
            docType: String(seq.docType),
            year: seq.year,
            currentSequence: Math.max(0, Math.floor(toNum(seq.currentSequence, 0))),
            prefix: seq.prefix,
          },
        });
        restored.sequences += 1;
      }

      const docIdMap = new Map<string, string>();
      for (const d of arr('documents')) {
        if (!d?.id || !d?.documentNumber || !d?.documentType || !d?.title) continue;
        const byNum = await tx.document.findUnique({ where: { documentNumber: String(d.documentNumber) }, select: { id: true } });
        const targetId = byNum ? byNum.id : String(d.id);
        const mappedProjId = d.projectId ? (projectIdMap.get(String(d.projectId)) ?? null) : null;
        const mappedCustId = d.customerId ? (customerIdMap.get(String(d.customerId)) ?? null) : null;
        const mappedLocId = d.locationId ? (locationIdMap.get(String(d.locationId)) ?? null) : null;
        await tx.document.upsert({
          where: { id: targetId },
          update: {
            documentType: String(d.documentType),
            title: String(d.title),
            status: typeof d.status === 'string' ? d.status : 'DRAFT',
            projectId: mappedProjId,
            customerId: mappedCustId,
            locationId: mappedLocId,
            customerName: optStr(d.customerName),
            customerAddress: optStr(d.customerAddress),
            customerTaxId: optStr(d.customerTaxId),
            workingLocation: optStr(d.workingLocation),
            attnName: optStr(d.attnName),
            contactPerson: optStr(d.contactPerson),
            contactPhone: optStr(d.contactPhone),
            currentRevisionNumber: Math.max(0, Math.floor(toNum(d.currentRevisionNumber, 0))),
            latestRevisionCode: typeof d.latestRevisionCode === 'string' ? d.latestRevisionCode : 'Rev.00',
            version: Math.max(1, Math.floor(toNum(d.version, 1))),
            updatedById: resolveUserId(d.updatedById),
          },
          create: {
            id: targetId,
            documentNumber: String(d.documentNumber),
            documentType: String(d.documentType),
            title: String(d.title),
            status: typeof d.status === 'string' ? d.status : 'DRAFT',
            projectId: mappedProjId,
            customerId: mappedCustId,
            locationId: mappedLocId,
            customerName: optStr(d.customerName),
            customerAddress: optStr(d.customerAddress),
            customerTaxId: optStr(d.customerTaxId),
            workingLocation: optStr(d.workingLocation),
            attnName: optStr(d.attnName),
            contactPerson: optStr(d.contactPerson),
            contactPhone: optStr(d.contactPhone),
            currentRevisionNumber: Math.max(0, Math.floor(toNum(d.currentRevisionNumber, 0))),
            latestRevisionCode: typeof d.latestRevisionCode === 'string' ? d.latestRevisionCode : 'Rev.00',
            version: Math.max(1, Math.floor(toNum(d.version, 1))),
            createdById: resolveUserId(d.createdById),
            updatedById: resolveUserId(d.updatedById),
          },
        });
        docIdMap.set(String(d.id), targetId);
        restored.documents += 1;
      }

      const revIdMap = new Map<string, string>();
      for (const r of arr('revisions')) {
        if (!r?.id || !r?.documentId) continue;
        const mappedDocId = docIdMap.get(String(r.documentId));
        if (!mappedDocId) continue;
        const normAtt = normalizeAttachmentFields(r);
        await tx.documentRevision.upsert({
          where: { id: String(r.id) },
          update: {
            documentId: mappedDocId,
            revisionNumber: Math.floor(toNum(r.revisionNumber, 0)),
            revisionCode: typeof r.revisionCode === 'string' ? r.revisionCode : 'Rev.00',
            revisionReason: typeof r.revisionReason === 'string' ? r.revisionReason : 'Initial Document',
            isLatest: Boolean(r.isLatest),
            documentDate: optDate(r.documentDate) ?? new Date(),
            expiryDate: optDate(r.expiryDate),
            preparedBy: optStr(r.preparedBy),
            preparedSignatureUrl: optStr(r.preparedSignatureUrl),
            preparedDate: optDate(r.preparedDate),
            checkedBy: optStr(r.checkedBy),
            checkedSignatureUrl: optStr(r.checkedSignatureUrl),
            checkedDate: optDate(r.checkedDate),
            approvedBy: optStr(r.approvedBy),
            approvedSignatureUrl: optStr(r.approvedSignatureUrl),
            approvedDate: optDate(r.approvedDate),
            clientSignerName: optStr(r.clientSignerName),
            clientSignatureUrl: optStr(r.clientSignatureUrl),
            clientSignedDate: optDate(r.clientSignedDate),
            notes: optStr(r.notes),
            paymentTerms: optStr(r.paymentTerms),
            executionDuration: optStr(r.executionDuration),
            warrantyDuration: optStr(r.warrantyDuration),
            vatRate: toNum(r.vatRate, 7.0),
            isVatIncluded: Boolean(r.isVatIncluded),
            discountType: typeof r.discountType === 'string' ? r.discountType : 'PERCENT',
            discountValue: toNum(r.discountValue, 0),
            overheadRate: toNum(r.overheadRate, 10.0),
            overheadAmount: toNum(r.overheadAmount, 0),
            contractYears: Math.max(1, Math.min(99, Math.floor(toNum(r.contractYears, 1)))),
            attnName: optStr(r.attnName),
            contactPerson: optStr(r.contactPerson),
            contactPhone: optStr(r.contactPhone),
            sitePhotoUrl: optStr(r.sitePhotoUrl),
            attachmentUrl: normAtt.attachmentUrl,
            attachmentName: normAtt.attachmentName,
            attachmentSize: normAtt.attachmentSize,
            attachmentsJson: normAtt.attachmentsJson,
            subtotal: toNum(r.subtotal, 0),
            discountAmount: toNum(r.discountAmount, 0),
            totalBeforeVat: toNum(r.totalBeforeVat, 0),
            vatAmount: toNum(r.vatAmount, 0),
            grandTotal: toNum(r.grandTotal, 0),
            thaiBahtText: optStr(r.thaiBahtText),
            snapshotData: optStr(r.snapshotData),
            tableStyleJson: optStr(r.tableStyleJson),
          },
          create: {
            id: String(r.id),
            documentId: mappedDocId,
            revisionNumber: Math.floor(toNum(r.revisionNumber, 0)),
            revisionCode: typeof r.revisionCode === 'string' ? r.revisionCode : 'Rev.00',
            revisionReason: typeof r.revisionReason === 'string' ? r.revisionReason : 'Initial Document',
            isLatest: Boolean(r.isLatest),
            documentDate: optDate(r.documentDate) ?? new Date(),
            expiryDate: optDate(r.expiryDate),
            preparedBy: optStr(r.preparedBy),
            preparedSignatureUrl: optStr(r.preparedSignatureUrl),
            preparedDate: optDate(r.preparedDate),
            checkedBy: optStr(r.checkedBy),
            checkedSignatureUrl: optStr(r.checkedSignatureUrl),
            checkedDate: optDate(r.checkedDate),
            approvedBy: optStr(r.approvedBy),
            approvedSignatureUrl: optStr(r.approvedSignatureUrl),
            approvedDate: optDate(r.approvedDate),
            clientSignerName: optStr(r.clientSignerName),
            clientSignatureUrl: optStr(r.clientSignatureUrl),
            clientSignedDate: optDate(r.clientSignedDate),
            notes: optStr(r.notes),
            paymentTerms: optStr(r.paymentTerms),
            executionDuration: optStr(r.executionDuration),
            warrantyDuration: optStr(r.warrantyDuration),
            vatRate: toNum(r.vatRate, 7.0),
            isVatIncluded: Boolean(r.isVatIncluded),
            discountType: typeof r.discountType === 'string' ? r.discountType : 'PERCENT',
            discountValue: toNum(r.discountValue, 0),
            overheadRate: toNum(r.overheadRate, 10.0),
            overheadAmount: toNum(r.overheadAmount, 0),
            contractYears: Math.max(1, Math.min(99, Math.floor(toNum(r.contractYears, 1)))),
            attnName: optStr(r.attnName),
            contactPerson: optStr(r.contactPerson),
            contactPhone: optStr(r.contactPhone),
            sitePhotoUrl: optStr(r.sitePhotoUrl),
            attachmentUrl: normAtt.attachmentUrl,
            attachmentName: normAtt.attachmentName,
            attachmentSize: normAtt.attachmentSize,
            attachmentsJson: normAtt.attachmentsJson,
            subtotal: toNum(r.subtotal, 0),
            discountAmount: toNum(r.discountAmount, 0),
            totalBeforeVat: toNum(r.totalBeforeVat, 0),
            vatAmount: toNum(r.vatAmount, 0),
            grandTotal: toNum(r.grandTotal, 0),
            thaiBahtText: optStr(r.thaiBahtText),
            snapshotData: optStr(r.snapshotData),
            tableStyleJson: optStr(r.tableStyleJson),
            createdById: resolveUserId(r.createdById),
          },
        });
        revIdMap.set(String(r.id), String(r.id));
        restored.revisions += 1;
      }

      const catIdMap = new Map<string, string>();
      for (const cat of arr('categories')) {
        if (!cat?.id || !cat?.revisionId || !cat?.name) continue;
        const mappedRevId = revIdMap.get(String(cat.revisionId));
        if (!mappedRevId) continue;
        await tx.boqCategory.upsert({
          where: { id: String(cat.id) },
          update: {
            revisionId: mappedRevId,
            name: String(cat.name),
            orderIndex: Math.floor(toNum(cat.orderIndex, 0)),
            subtotal: toNum(cat.subtotal, 0),
            styleJson: optStr(cat.styleJson),
          },
          create: {
            id: String(cat.id),
            revisionId: mappedRevId,
            name: String(cat.name),
            orderIndex: Math.floor(toNum(cat.orderIndex, 0)),
            subtotal: toNum(cat.subtotal, 0),
            styleJson: optStr(cat.styleJson),
          },
        });
        catIdMap.set(String(cat.id), String(cat.id));
        restored.categories += 1;
      }

      for (const it of arr('items')) {
        if (!it?.id || !it?.revisionId || !it?.description) continue;
        const mappedRevId = revIdMap.get(String(it.revisionId));
        if (!mappedRevId) continue;
        const mappedCatId = it.categoryId ? (catIdMap.get(String(it.categoryId)) ?? null) : null;
        await tx.boqItem.upsert({
          where: { id: String(it.id) },
          update: {
            revisionId: mappedRevId,
            categoryId: mappedCatId,
            itemNo: Math.floor(toNum(it.itemNo, 1)),
            description: String(it.description),
            specification: optStr(it.specification),
            unit: typeof it.unit === 'string' ? it.unit : 'งาน',
            quantity: toNum(it.quantity, 1),
            materialPrice: toNum(it.materialPrice, 0),
            materialAmount: toNum(it.materialAmount, 0),
            laborPrice: toNum(it.laborPrice, 0),
            laborAmount: toNum(it.laborAmount, 0),
            unitPrice: toNum(it.unitPrice, 0),
            amount: toNum(it.amount, 0),
            notes: optStr(it.notes),
            styleJson: optStr(it.styleJson),
            orderIndex: Math.floor(toNum(it.orderIndex, 0)),
          },
          create: {
            id: String(it.id),
            revisionId: mappedRevId,
            categoryId: mappedCatId,
            itemNo: Math.floor(toNum(it.itemNo, 1)),
            description: String(it.description),
            specification: optStr(it.specification),
            unit: typeof it.unit === 'string' ? it.unit : 'งาน',
            quantity: toNum(it.quantity, 1),
            materialPrice: toNum(it.materialPrice, 0),
            materialAmount: toNum(it.materialAmount, 0),
            laborPrice: toNum(it.laborPrice, 0),
            laborAmount: toNum(it.laborAmount, 0),
            unitPrice: toNum(it.unitPrice, 0),
            amount: toNum(it.amount, 0),
            notes: optStr(it.notes),
            styleJson: optStr(it.styleJson),
            orderIndex: Math.floor(toNum(it.orderIndex, 0)),
          },
        });
        restored.items += 1;
      }
    });

    return NextResponse.json({ success: true, restored });
  } catch (error) {
    console.error('Restore backup error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการกู้คืนข้อมูลจากไฟล์ Backup' }, { status: 500 });
  }
}
