import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, decryptStoredPassword } from '@/lib/auth';
import { canManageCompanySettings } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }
    if (!canManageCompanySettings(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถดูรหัสผ่านพนักงานได้' }, { status: 403 });
    }

    const user = await prisma.user.findUnique({
      where: { id: params.id },
      select: { id: true, username: true, encryptedPassword: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'ไม่พบผู้ใช้งานนี้ในระบบ' }, { status: 404 });
    }

    const password = decryptStoredPassword(user.encryptedPassword);
    return NextResponse.json(
      { password },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Reveal user password error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการดึงข้อมูลรหัสผ่าน' }, { status: 500 });
  }
}
