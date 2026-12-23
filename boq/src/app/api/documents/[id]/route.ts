import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { calculateDocumentTotals } from '@/lib/calculations';
import { thaiBahtText } from '@/lib/bahttext';
import { recordAuditLog } from '@/lib/audit';
import { parseOptionalDate } from '@/lib/dateUtils';
import { canManageDocuments } from '@/lib/roles';
import { documentAccessWhere, redactFinancialData } from '@/lib/permissions';
import { canViewCosts, canViewProfit } from '@/lib/roles';
import { normalizeAttachmentFields } from '@/lib/attachmentUtils';
import { parseBoqRowStyle, parseBoqTableStyle, serializeBoqRowStyle, serializeBoqTableStyle } from '@/lib/boqStyleUtils';
import { canDeleteDocumentStatus } from '@/lib/documentRules';
import { recordDocumentSequenceHighWaterMark } from '@/lib/sequence';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    const document = await prisma.document.findFirst({
      where: { id, ...documentAccessWhere(currentUser) },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            projectCode: true,
            workingLocation: true,
            projectAddress: true,
            coordinatorName: true,
            coordinatorPhone: true,
          },
        },
        customer: true,
        location: true,
        createdBy: { select: { id: true, name: true, username: true } },
        updatedBy: { select: { id: true, name: true, username: true } },
        copiedFrom: { select: { id: true, documentNumber: true, title: true } },
        revisions: {
          orderBy: { revisionNumber: 'desc' },
          include: {
            createdBy: { select: { id: true, name: true, username: true } },
            categories: {
              orderBy: { orderIndex: 'asc' },
              include: {
                items: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
            },
          },
        },
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            user: { select: { id: true, name: true, username: true } },
          },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: 'ไม่พบเอกสารนี้ในระบบ' }, { status: 404 });
    }

    return NextResponse.json({
      document: {
        ...redactFinancialData(document, currentUser.role),
        financialsHidden: !canViewCosts(currentUser.role),
        profitHidden: !canViewProfit(currentUser.role),
      },
    });
  } catch (error) {
    console.error('Get document detail error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการโหลดข้อมูลเอกสาร' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageDocuments(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ Staff เท่านั้นที่สามารถแก้ไขเอกสารได้' }, { status: 403 });
    }

    const { id } = params;
    const body = await request.json();
    const {
      expectedVersion,
      status,
      documentNumber,
      title,
      projectId,
      customerId,
      locationId,
      customerName,
      customerAddress,
      customerTaxId,
      workingLocation,
      attnName,
      contactPerson,
      contactPhone,
      sitePhotoUrl,
      attachmentUrl,
      attachmentName,
      attachmentSize,
      revisionId,
      documentDate,
      expiryDate,
      preparedBy,
      preparedSignatureUrl,
      preparedDate,
      checkedBy,
      checkedSignatureUrl,
      checkedDate,
      approvedBy,
      approvedSignatureUrl,
      approvedDate,
      clientSignerName,
      clientSignatureUrl,
      clientSignedDate,
      notes,
      paymentTerms,
      executionDuration,
      warrantyDuration,
      overheadRate,
      vatRate,
      isVatIncluded,
      discountType,
      discountValue,
      contractYears,
      categories,
    } = body;

    const existingDoc = await prisma.document.findUnique({
      where: { id },
      include: {
        updatedBy: { select: { name: true, username: true } },
      },
    });

    if (!existingDoc) {
      return NextResponse.json({ error: 'ไม่พบเอกสาร' }, { status: 404 });
    }

    // Optimistic Concurrency Control check
    if (typeof expectedVersion === 'number' && existingDoc.version !== expectedVersion) {
      return NextResponse.json(
        {
          error: 'CONFLICT',
          message: `ข้อมูลถูกแก้ไขโดย ${existingDoc.updatedBy.name} เมื่อ ${new Date(
            existingDoc.updatedAt
          ).toLocaleString('th-TH')} แล้ว กรุณารีเฟรชเพื่อโหลดข้อมูลล่าสุดก่อนทำการบันทึกเพื่อป้องกันการบันทึกทับ`,
          currentVersion: existingDoc.version,
        },
        { status: 409 }
      );
    }

    const categoriesProvided = categories !== undefined;
    if (categoriesProvided && !Array.isArray(categories)) {
      return NextResponse.json({ error: 'รายการ BOQ ต้องอยู่ในรูปแบบที่ถูกต้อง' }, { status: 400 });
    }

    const targetRevision = await prisma.documentRevision.findFirst({
      where: { documentId: id, ...(revisionId ? { id: revisionId } : {}) },
      orderBy: { revisionNumber: 'desc' },
      include: {
        categories: {
          orderBy: { orderIndex: 'asc' },
          include: { items: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });
    if (revisionId && !targetRevision) {
      return NextResponse.json({ error: 'ไม่พบ Revision ที่ต้องการแก้ไข' }, { status: 404 });
    }

    const calculationCategories = categoriesProvided ? categories : targetRevision?.categories ?? [];
    const hasFinancialChanges =
      categoriesProvided ||
      ['grandTotal', 'vatRate', 'isVatIncluded', 'discountType', 'discountValue', 'overheadRate', 'contractYears']
        .some((key) => body[key] !== undefined);
    const effectiveVatRate = vatRate !== undefined ? Number(vatRate) : targetRevision?.vatRate ?? 7;
    const effectiveIsVatIncluded = isVatIncluded !== undefined ? Boolean(isVatIncluded) : targetRevision?.isVatIncluded ?? false;
    const effectiveDiscountType = discountType ?? targetRevision?.discountType ?? 'PERCENT';
    const numDiscountValue = discountValue !== undefined
      ? Number(discountValue)
      : targetRevision?.discountValue ?? 0;
    const effectiveOverheadRate = overheadRate !== undefined ? Number(overheadRate) : targetRevision?.overheadRate ?? 10;
    const effectiveContractYears = Math.min(
      99,
      Math.max(1, Math.floor(Number(contractYears !== undefined ? contractYears : (targetRevision?.contractYears ?? 1)) || 1))
    );

    // Validate discounts and items
    if (!Number.isFinite(numDiscountValue) || numDiscountValue < 0) {
      return NextResponse.json({ error: 'ส่วนลดต้องไม่เป็นค่าติดลบ' }, { status: 400 });
    }
    if (effectiveDiscountType === 'PERCENT' && numDiscountValue > 100) {
      return NextResponse.json({ error: 'ส่วนลดเปอร์เซ็นต์ต้องไม่เกิน 100%' }, { status: 400 });
    }

    // Check negative quantities and prices
    for (const cat of calculationCategories) {
      for (const item of (cat.items || [])) {
        if (
          Number(item.quantity) < 0 ||
          Number(item.materialPrice) < 0 ||
          Number(item.laborPrice) < 0 ||
          Number(item.unitPrice) < 0
        ) {
          return NextResponse.json({ error: 'จำนวนและราคาในรายการ BOQ ต้องไม่เป็นค่าติดลบ' }, { status: 400 });
        }
      }
    }

    // Calculate totals
    const allFlatItems: any[] = [];
    calculationCategories.forEach((cat: any) => {
      (cat.items || []).forEach((item: any) => {
        allFlatItems.push({
          quantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unitPrice) || 0,
          materialPrice: Number(item.materialPrice) || 0,
          laborPrice: Number(item.laborPrice) || 0,
        });
      });
    });

    let totals: any;
    if (!hasFinancialChanges) {
      totals = undefined;
    } else if (body.grandTotal !== undefined && body.grandTotal !== null && allFlatItems.length === 0) {
      const g = Number(body.grandTotal) || 0;
      totals = {
        materialTotal: 0,
        laborTotal: 0,
        subtotal: g,
        discountAmount: 0,
        afterDiscount: g,
        overheadRate: 0,
        overheadAmount: 0,
        totalBeforeVat: g,
        vatAmount: 0,
        grandTotal: g,
        thaiBahtText: thaiBahtText(g),
      };
    } else {
      totals = calculateDocumentTotals({
        items: allFlatItems,
        vatRate: effectiveVatRate,
        isVatIncluded: effectiveIsVatIncluded,
        discountType: effectiveDiscountType === 'AMOUNT' ? 'AMOUNT' : 'PERCENT',
        discountValue: numDiscountValue,
        overheadRate: effectiveOverheadRate,
        contractYears: effectiveContractYears,
      });
    }

    // Validate optional dates before writing
    const parsedDocDate = parseOptionalDate(documentDate, 'วันที่เอกสาร');
    const parsedExpiryDate = parseOptionalDate(expiryDate, 'วันหมดอายุ');
    const parsedPreparedDate = parseOptionalDate(preparedDate, 'วันที่จัดทำ');
    const parsedCheckedDate = parseOptionalDate(checkedDate, 'วันที่ตรวจสอบ');
    const parsedApprovedDate = parseOptionalDate(approvedDate, 'วันที่อนุมัติ');
    const parsedClientSignedDate = parseOptionalDate(clientSignedDate, 'วันที่ลูกค้าลงนาม');
    const dateError =
      parsedDocDate.error ||
      parsedExpiryDate.error ||
      parsedPreparedDate.error ||
      parsedCheckedDate.error ||
      parsedApprovedDate.error ||
      parsedClientSignedDate.error;
    if (dateError) {
      return NextResponse.json({ error: dateError }, { status: 400 });
    }

    // Check if new documentNumber is unique if changed
    let newDocNumber = existingDoc.documentNumber;
    if (documentNumber && documentNumber.trim() !== existingDoc.documentNumber) {
      const duplicate = await prisma.document.findUnique({
        where: { documentNumber: documentNumber.trim() },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `เลขที่เอกสาร "${documentNumber.trim()}" มีอยู่ในระบบแล้ว` },
          { status: 400 }
        );
      }
      newDocNumber = documentNumber.trim();
    }

    // Execute atomic update
    const updated = await prisma.$transaction(async (tx) => {
      // Update parent document
      const doc = await tx.document.update({
        where: { id },
        data: {
          documentNumber: newDocNumber,
          title: title ? title.trim() : existingDoc.title,
          status: status || existingDoc.status,
          projectId: projectId !== undefined ? projectId : existingDoc.projectId,
          customerId: customerId !== undefined ? customerId : existingDoc.customerId,
          locationId: locationId !== undefined ? locationId : existingDoc.locationId,
          customerName: customerName !== undefined ? customerName : existingDoc.customerName,
          customerAddress: customerAddress !== undefined ? customerAddress : existingDoc.customerAddress,
          customerTaxId: customerTaxId !== undefined ? customerTaxId : existingDoc.customerTaxId,
          workingLocation: workingLocation !== undefined ? workingLocation : existingDoc.workingLocation,
          attnName: attnName !== undefined ? attnName : existingDoc.attnName,
          contactPerson: contactPerson !== undefined ? contactPerson : existingDoc.contactPerson,
          contactPhone: contactPhone !== undefined ? contactPhone : existingDoc.contactPhone,
          version: { increment: 1 },
          updatedById: currentUser.userId,
        },
      });

      // Target revision to update (default to the latest revision or given revisionId)
      const targetRevId = targetRevision?.id;
      const hasAttachmentPayload =
        body.attachments !== undefined ||
        body.attachmentsJson !== undefined ||
        attachmentUrl !== undefined ||
        attachmentName !== undefined ||
        attachmentSize !== undefined;
      const normalizedAtt = hasAttachmentPayload
        ? normalizeAttachmentFields(body, targetRevision ?? undefined)
        : null;

      if (targetRevId) {
        await tx.documentRevision.update({
          where: { id: targetRevId },
          data: {
            ...(documentDate !== undefined ? { documentDate: parsedDocDate.date ?? undefined } : {}),
            ...(expiryDate !== undefined ? { expiryDate: parsedExpiryDate.date } : {}),
            ...(preparedBy !== undefined ? { preparedBy } : {}),
            ...(preparedSignatureUrl !== undefined ? { preparedSignatureUrl } : {}),
            ...(preparedDate !== undefined ? { preparedDate: parsedPreparedDate.date } : {}),
            ...(checkedBy !== undefined ? { checkedBy } : {}),
            ...(checkedSignatureUrl !== undefined ? { checkedSignatureUrl } : {}),
            ...(checkedDate !== undefined ? { checkedDate: parsedCheckedDate.date } : {}),
            ...(approvedBy !== undefined ? { approvedBy } : {}),
            ...(approvedSignatureUrl !== undefined ? { approvedSignatureUrl } : {}),
            ...(approvedDate !== undefined ? { approvedDate: parsedApprovedDate.date } : {}),
            ...(clientSignerName !== undefined ? { clientSignerName } : {}),
            ...(clientSignatureUrl !== undefined ? { clientSignatureUrl } : {}),
            ...(clientSignedDate !== undefined ? { clientSignedDate: parsedClientSignedDate.date } : {}),
            ...(attnName !== undefined ? { attnName } : {}),
            ...(contactPerson !== undefined ? { contactPerson } : {}),
            ...(contactPhone !== undefined ? { contactPhone } : {}),
            ...(sitePhotoUrl !== undefined ? { sitePhotoUrl } : {}),
            ...(normalizedAtt
              ? {
                  attachmentUrl: normalizedAtt.attachmentUrl,
                  attachmentName: normalizedAtt.attachmentName,
                  attachmentSize: normalizedAtt.attachmentSize,
                  attachmentsJson: normalizedAtt.attachmentsJson,
                }
              : {}),
            ...(notes !== undefined ? { notes } : {}),
            ...(paymentTerms !== undefined ? { paymentTerms } : {}),
            ...(executionDuration !== undefined ? { executionDuration } : {}),
            ...(warrantyDuration !== undefined ? { warrantyDuration } : {}),
            ...(body.tableStyleJson !== undefined
              ? { tableStyleJson: serializeBoqTableStyle(parseBoqTableStyle(body.tableStyleJson)) }
              : {}),
            ...(totals ? {
              vatRate: effectiveVatRate,
              isVatIncluded: effectiveIsVatIncluded,
              discountType: effectiveDiscountType === 'AMOUNT' ? 'AMOUNT' : 'PERCENT',
              discountValue: numDiscountValue,
              overheadRate: effectiveOverheadRate,
              contractYears: effectiveContractYears,
              overheadAmount: totals.overheadAmount,
              subtotal: totals.subtotal,
              discountAmount: totals.discountAmount,
              totalBeforeVat: totals.totalBeforeVat,
              vatAmount: totals.vatAmount,
              grandTotal: totals.grandTotal,
              thaiBahtText: totals.thaiBahtText,
            } : {}),
          },
        });

        if (categoriesProvided) {
          // Replace categories and items cleanly for this revision
          await tx.boqCategory.deleteMany({
            where: { revisionId: targetRevId },
          });

          for (let cIdx = 0; cIdx < categories.length; cIdx++) {
            const catData = categories[cIdx];
            const catItems = catData.items || [];
            let catSubtotal = 0;

            const catStyleJson = serializeBoqRowStyle(parseBoqRowStyle(catData.styleJson));

            const category = await tx.boqCategory.create({
              data: {
                revisionId: targetRevId,
                name: catData.name || `หมวดงานที่ ${cIdx + 1}`,
                orderIndex: cIdx,
                subtotal: 0,
                styleJson: catStyleJson,
              },
            });

            for (let iIdx = 0; iIdx < catItems.length; iIdx++) {
              const item = catItems[iIdx];
              const qty = Number(item.quantity) || 0;
              const matPrice = Number(item.materialPrice) || 0;
              const labPrice = Number(item.laborPrice) || 0;
              const matAmt = Math.round(qty * matPrice * 100) / 100;
              const labAmt = Math.round(qty * labPrice * 100) / 100;

              let unitPrice = matPrice + labPrice;
              let amt = matAmt + labAmt;
              if (amt === 0 && item.unitPrice) {
                unitPrice = Number(item.unitPrice) || 0;
                amt = Math.round(qty * unitPrice * 100) / 100;
              }

              catSubtotal += amt;
              const itemStyleJson = serializeBoqRowStyle(parseBoqRowStyle(item.styleJson));

              await tx.boqItem.create({
                data: {
                  revisionId: targetRevId,
                  categoryId: category.id,
                  itemNo: item.itemNo || iIdx + 1,
                  description: item.description || '',
                  specification: item.specification || null,
                  unit: item.unit || 'งาน',
                  quantity: qty,
                  materialPrice: matPrice,
                  materialAmount: matAmt,
                  laborPrice: labPrice,
                  laborAmount: labAmt,
                  unitPrice: unitPrice,
                  amount: amt,
                  notes: item.notes || null,
                  styleJson: itemStyleJson,
                  orderIndex: iIdx,
                },
              });
            }

            await tx.boqCategory.update({
              where: { id: category.id },
              data: { subtotal: Math.round(catSubtotal * 100) / 100 },
            });
          }
        }
      }

      return doc;
    });

    await recordAuditLog({
      documentId: id,
      userId: currentUser.userId,
      action: 'EDIT_DOCUMENT',
      details: `แก้ไขเอกสาร ${updated.documentNumber}${totals ? ` (ยอดรวมสุทธิ ${totals.grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })} บาท)` : ''}`,
    });

    return NextResponse.json({ success: true, document: updated });
  } catch (error) {
    console.error('Update document error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการบันทึกเอกสาร' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageDocuments(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ Staff เท่านั้นที่สามารถลบเอกสารได้' }, { status: 403 });
    }

    const { id } = params;
    const body = await request.json().catch(() => ({}));
    const document = await prisma.document.findUnique({
      where: { id },
      select: { id: true, documentNumber: true, documentType: true, status: true },
    });

    if (!document) {
      return NextResponse.json({ error: 'ไม่พบเอกสาร' }, { status: 404 });
    }

    if (!canDeleteDocumentStatus(document.status)) {
      return NextResponse.json(
        { error: 'ไม่สามารถลบเอกสารที่ส่งรออนุมัติ อนุมัติแล้ว หรือส่งกลับแก้ไขได้ (ลบได้เฉพาะเอกสารร่าง / กำลังจัดทำเท่านั้น)' },
        { status: 403 }
      );
    }

    const confirmDocNumber = typeof body?.confirmDocumentNumber === 'string'
      ? body.confirmDocumentNumber.trim()
      : '';
    if (confirmDocNumber !== document.documentNumber) {
      return NextResponse.json(
        { error: 'กรุณายืนยันการลบครบ 3 ขั้นตอนและระบุเลขที่เอกสารให้ตรงกัน' },
        { status: 400 }
      );
    }

    // Preserve monotonic high-water mark before deleting so deleted numbers are NEVER recycled
    await prisma.$transaction(async (tx) => {
      await recordDocumentSequenceHighWaterMark(tx, {
        docType: (document.documentType === 'QUOTATION' ? 'QUOTATION' : 'BOQ'),
        documentNumber: document.documentNumber,
      });

      await tx.document.delete({
        where: { id },
      });
    });

    return NextResponse.json({
      success: true,
      message: `ลบเอกสาร ${document.documentNumber} เรียบร้อยแล้ว (เลขที่เอกสารนี้จะไม่ถูกนำมารันซ้ำ และเลขที่ฉบับอื่นจะไม่เปลี่ยนแปลง)`,
    });
  } catch (error) {
    console.error('Delete document error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการยกเลิกเอกสาร' }, { status: 500 });
  }
}
