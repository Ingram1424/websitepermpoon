import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hashPassword, comparePassword, encryptStoredPassword } from '@/lib/auth';
import { validatePassword } from '@/lib/security';
import { canManageCompanySettings, canManageUsers, isRole } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }

    if (!canManageUsers(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ PM เท่านั้นที่จัดการผู้ใช้ได้' }, { status: 403 });
    }

    const isAdmin = canManageCompanySettings(currentUser.role);
    const rawUsers = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        customerId: true,
        customer: { select: { id: true, name: true } },
        isActive: true,
        encryptedPassword: true,
        createdAt: true,
        _count: { select: { createdDocuments: true } },
      },
    });

    const users = rawUsers.map(({ encryptedPassword, ...rest }) => ({
      ...rest,
      hasStoredPassword: isAdmin && Boolean(encryptedPassword),
    }));

    return NextResponse.json({ users });
  } catch (error) {
    console.error('Fetch users error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการโหลดผู้ใช้งาน' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || !canManageUsers(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ PM เท่านั้นที่สามารถเพิ่มผู้ใช้ได้' }, { status: 403 });
    }

    const body = await request.json();
    const { username, password, email, name, role = 'pe', customerId } = body;

    if (typeof username !== 'string' || !username.trim() ||
        typeof password !== 'string' || !password ||
        typeof name !== 'string' || !name.trim() ||
        typeof email !== 'string' || !email.trim()) {
      return NextResponse.json({ error: 'กรุณากรอกข้อมูลผู้ใช้ให้ครบถ้วน' }, { status: 400 });
    }
    if (!isRole(role)) {
      return NextResponse.json({ error: 'กรุณาเลือกบทบาทผู้ใช้ที่ถูกต้อง' }, { status: 400 });
    }
    if (role === 'admin' && !canManageCompanySettings(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถสร้างบัญชี Admin ได้' }, { status: 403 });
    }
    const cleanCustomerId = role === 'customer' && typeof customerId === 'string' && customerId.trim()
      ? customerId.trim()
      : null;
    if (cleanCustomerId) {
      const cust = await prisma.customer.findUnique({ where: { id: cleanCustomerId }, select: { id: true } });
      if (!cust) {
        return NextResponse.json({ error: 'ไม่พบข้อมูลลูกค้าที่เลือก' }, { status: 400 });
      }
    }
    const pwError = validatePassword(password);
    if (pwError) {
      return NextResponse.json({ error: pwError }, { status: 400 });
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ username: username.trim() }, { email: email.trim() }],
      },
    });

    if (existing) {
      return NextResponse.json({ error: 'ชื่อผู้ใช้หรืออีเมลนี้มีอยู่ในระบบแล้ว' }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);
    const encryptedPassword = encryptStoredPassword(password);
    const user = await prisma.user.create({
      data: {
        username: username.trim(),
        email: email.trim(),
        passwordHash,
        encryptedPassword,
        name: name.trim(),
        role,
        customerId: cleanCustomerId,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        customerId: true,
        customer: { select: { id: true, name: true } },
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการสร้างผู้ใช้' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' }, { status: 401 });
    }

    const body = await request.json();
    const { id, isActive, role, name, username, email, password, customerId } = body;

    if (!id) {
      return NextResponse.json({ error: 'ระบุ ID ผู้ใช้' }, { status: 400 });
    }

    const isSelf = currentUser.userId === id;
    const isManager = canManageUsers(currentUser.role);
    const isAdmin = canManageCompanySettings(currentUser.role);
    if (isSelf && (isActive !== undefined || role !== undefined || customerId !== undefined)) {
      return NextResponse.json({ error: 'ไม่สามารถระงับหรือเปลี่ยนสิทธิ์บัญชีของตนเองได้' }, { status: 400 });
    }

    // Reject unauthorized attempts before looking up the target account or its admin status.
    if (!isManager && !isSelf) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์แก้ไขบัญชีของผู้ใช้อื่น' }, { status: 403 });
    }

    // Target user check
    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      return NextResponse.json({ error: 'ไม่พบผู้ใช้งานนี้ในระบบ' }, { status: 404 });
    }
    if (!isSelf && !isAdmin && (targetUser.role === 'admin' || role === 'admin')) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถแก้ไขบัญชีหรือสิทธิ์ระดับ Admin ได้' }, { status: 403 });
    }
    const removingActiveAdmin = targetUser.role === 'admin' && targetUser.isActive &&
      ((role !== undefined && role !== 'admin') || isActive === false);
    if (removingActiveAdmin &&
        await prisma.user.count({ where: { role: 'admin', isActive: true } }) <= 1) {
      return NextResponse.json({ error: 'ไม่สามารถเปลี่ยนสิทธิ์หรือระงับ Admin คนสุดท้ายที่ยังใช้งานได้' }, { status: 400 });
    }

    const data: any = {};
    if (typeof isActive === 'boolean' && isManager && !isSelf) data.isActive = isActive;
    if (role !== undefined && isManager) {
      if (!isRole(role)) {
        return NextResponse.json({ error: 'กรุณาเลือกบทบาทผู้ใช้ที่ถูกต้อง' }, { status: 400 });
      }
      data.role = role;
      if (role !== 'customer') {
        data.customerId = null;
      }
    }
    const effectiveRole = (data.role ?? targetUser.role) as string;
    if (customerId !== undefined && isManager) {
      if (effectiveRole !== 'customer') {
        data.customerId = null;
      } else {
        const cleanCustomerId = typeof customerId === 'string' && customerId.trim() ? customerId.trim() : null;
        if (cleanCustomerId) {
          const cust = await prisma.customer.findUnique({ where: { id: cleanCustomerId }, select: { id: true } });
          if (!cust) {
            return NextResponse.json({ error: 'ไม่พบข้อมูลลูกค้าที่เลือก' }, { status: 400 });
          }
        }
        data.customerId = cleanCustomerId;
      }
    }

    if (name !== undefined) {
      if (!name.trim()) {
        return NextResponse.json({ error: 'กรุณาระบุชื่อ-นามสกุล' }, { status: 400 });
      }
      data.name = name.trim();
    }

    if (username !== undefined) {
      const cleanUsername = username.trim().replace(/^@/, '');
      if (!cleanUsername) {
        return NextResponse.json({ error: 'กรุณาระบุชื่อผู้ใช้งาน (Username)' }, { status: 400 });
      }
      const existingUser = await prisma.user.findFirst({
        where: {
          username: cleanUsername,
          NOT: { id },
        },
      });
      if (existingUser) {
        return NextResponse.json({ error: 'ชื่อผู้ใช้งาน (Username) นี้มีอยู่ในระบบแล้ว' }, { status: 400 });
      }
      data.username = cleanUsername;
    }

    if (email !== undefined && email.trim()) {
      const cleanEmail = email.trim();
      const existingEmail = await prisma.user.findFirst({
        where: {
          email: cleanEmail,
          NOT: { id },
        },
      });
      if (existingEmail) {
        return NextResponse.json({ error: 'อีเมลนี้มีอยู่ในระบบแล้ว' }, { status: 400 });
      }
      data.email = cleanEmail;
    }

    if (password && password.trim()) {
      const pwError = validatePassword(password.trim());
      if (pwError) {
        return NextResponse.json({ error: pwError }, { status: 400 });
      }
      // If user is changing their own password, verify current password first
      if (isSelf) {
        const currentPassword = body.currentPassword ? String(body.currentPassword).trim() : '';
        if (!currentPassword) {
          return NextResponse.json({ error: 'กรุณาระบุรหัสผ่านเดิมเพื่อยืนยันการเปลี่ยนรหัสผ่าน' }, { status: 400 });
        }
        const isCurrentValid = await comparePassword(currentPassword, targetUser.passwordHash);
        if (!isCurrentValid) {
          return NextResponse.json({ error: 'รหัสผ่านเดิมไม่ถูกต้อง' }, { status: 400 });
        }
      }
      data.passwordHash = await hashPassword(password.trim());
      data.encryptedPassword = encryptStoredPassword(password.trim());
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        customerId: true,
        isActive: true,
      },
    });

    if (isSelf) {
      const { createSessionToken, COOKIE_NAME } = await import('@/lib/auth');
      const { cookies } = await import('next/headers');
      const token = await createSessionToken({
        userId: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        email: user.email,
        customerId: user.customerId,
      });
      cookies().set(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      });
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการแก้ไขผู้ใช้' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || !canManageUsers(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่ลบบัญชีผู้ใช้ได้' }, { status: 403 });
    }

    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) {
      return NextResponse.json({ error: 'ระบุ ID ผู้ใช้' }, { status: 400 });
    }
    if (id === currentUser.userId) {
      return NextResponse.json({ error: 'ไม่สามารถลบบัญชีของตนเองได้' }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      return NextResponse.json({ error: 'ไม่พบผู้ใช้งานนี้ในระบบ' }, { status: 404 });
    }
    if (targetUser.role === 'admin' && !canManageCompanySettings(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin เท่านั้นที่สามารถลบบัญชี Admin ได้' }, { status: 403 });
    }
    if (targetUser.role === 'admin' && targetUser.isActive &&
        await prisma.user.count({ where: { role: 'admin', isActive: true } }) <= 1) {
      return NextResponse.json({ error: 'ไม่สามารถลบ Admin คนสุดท้ายที่ยังใช้งานได้' }, { status: 400 });
    }

    const [createdDocuments, updatedDocuments, createdRevisions, auditLogs] = await Promise.all([
      prisma.document.count({ where: { createdById: id } }),
      prisma.document.count({ where: { updatedById: id } }),
      prisma.documentRevision.count({ where: { createdById: id } }),
      prisma.auditLog.count({ where: { userId: id } }),
    ]);
    if (createdDocuments + updatedDocuments + createdRevisions + auditLogs > 0) {
      return NextResponse.json(
        { error: 'บัญชีนี้มีประวัติเอกสารหรือกิจกรรมในระบบ จึงลบไม่ได้ กรุณาระงับบัญชีแทน' },
        { status: 409 }
      );
    }

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการลบบัญชีผู้ใช้' }, { status: 500 });
  }
}
