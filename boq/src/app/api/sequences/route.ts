import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canManageCompanySettings } from '@/lib/roles';
import { getNextAvailableDocumentNumber } from '@/lib/sequence';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageCompanySettings(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถดูการตั้งค่าเลขรันเอกสารได้' }, { status: 403 });
    }

    const currentYear = new Date().getFullYear();
    const [sequences, nextBoq, nextQuotation] = await Promise.all([
      prisma.documentSequence.findMany({ orderBy: [{ year: 'desc' }, { docType: 'asc' }] }),
      getNextAvailableDocumentNumber({ docType: 'BOQ', year: currentYear }),
      getNextAvailableDocumentNumber({ docType: 'QUOTATION', year: currentYear }),
    ]);

    return NextResponse.json({
      sequences,
      currentYear,
      previews: {
        BOQ: nextBoq,
        QUOTATION: nextQuotation,
      },
    });
  } catch (error) {
    console.error('Fetch sequences error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการโหลดเลขรันเอกสาร' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageCompanySettings(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถแก้ไขเลขรันเอกสารได้' }, { status: 403 });
    }

    const body = await request.json();
    const docType = body.docType === 'QUOTATION' ? 'QUOTATION' : 'BOQ';
    let year = Number(body.year) || new Date().getFullYear();
    if (year > 2400) year -= 543;
    const currentSequence = Math.max(0, Math.floor(Number(body.currentSequence) || 0));

    const settings = await prisma.companySettings.findUnique({
      where: { id: 'default' },
      select: { boqPrefix: true, quotationPrefix: true },
    });
    const prefixBase = (docType === 'QUOTATION' ? settings?.quotationPrefix : settings?.boqPrefix)?.trim() || 'PP';
    const thaiYear2 = String(year + 543).slice(-2);
    const prefix = typeof body.prefix === 'string' && body.prefix.trim()
      ? body.prefix.trim()
      : `${prefixBase}-${thaiYear2}-`;

    const sequence = await prisma.documentSequence.upsert({
      where: { docType_year: { docType, year } },
      update: { currentSequence, prefix },
      create: { docType, year, currentSequence, prefix },
    });

    const nextNumber = await getNextAvailableDocumentNumber({ docType, year });

    return NextResponse.json({ success: true, sequence, nextNumber });
  } catch (error) {
    console.error('Update sequence error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการบันทึกเลขรันเอกสาร' }, { status: 500 });
  }
}
