import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdminRole } from '@/lib/roles';

export const dynamic = 'force-dynamic';

// ประวัติการเข้าสู่ระบบของบัญชีหนึ่ง: Admin ดูได้ทุกบัญชี, พนักงานดูได้เฉพาะของตัวเอง
export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId') || me.userId;
  const isAll = userId === 'all';
  if ((isAll || userId !== me.userId) && !isAdminRole(me.role)) {
    return NextResponse.json({ error: 'คุณไม่มีสิทธิ์ดูประวัติของผู้ใช้อื่น' }, { status: 403 });
  }
  const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 50, 1), 200);

  const logs = await prisma.loginLog.findMany({
    where: isAll ? {} : { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true, success: true, reason: true, ip: true, userAgent: true, createdAt: true, identifier: true,
      user: { select: { name: true, username: true, email: true } },
    },
  });
  return NextResponse.json({ success: true, logs });
}
