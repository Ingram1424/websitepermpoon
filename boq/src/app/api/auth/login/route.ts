import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { comparePassword, createSessionToken, COOKIE_NAME, encryptStoredPassword } from '@/lib/auth';
import { clientIp, loginBlockedFor, recordLoginFailure, recordLoginSuccess } from '@/lib/security';

// Pre-computed hash so unknown users cost the same time as wrong passwords.
const DUMMY_HASH = '$2a$12$TKaFGkvhEzBing.rGKSTCePAK2d/1C.sEDQpVpJIQl/tP5B13ni9y';
const BAD_LOGIN = 'อีเมล/ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับ';

async function logLogin(request: Request, identifier: string, success: boolean, userId: string | null, reason?: string) {
  try {
    await prisma.loginLog.create({
      data: {
        userId,
        identifier: identifier.slice(0, 150),
        success,
        reason: reason ?? null,
        ip: clientIp(request).slice(0, 64),
        userAgent: (request.headers.get('user-agent') || '').slice(0, 255) || null,
      },
    });
  } catch (err) {
    console.warn('loginLog failed:', err); // ห้ามให้การบันทึกประวัติทำให้ล็อกอินล้ม
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    // รับอีเมลเป็นหลัก (ฟิลด์ email) — ยังรับ username เดิมเพื่อไม่ให้บัญชีที่ยังไม่มีอีเมลถูกล็อกออก
    const rawId = typeof body?.email === 'string' ? body.email : typeof body?.username === 'string' ? body.username : '';
    const username = rawId.trim();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password || username.length > 100 || password.length > 128) {
      return NextResponse.json({ error: 'กรุณากรอกอีเมลหรือชื่อผู้ใช้ และรหัสผ่าน' }, { status: 400 });
    }

    const key = `${clientIp(request)}|${username.toLowerCase()}`;
    const wait = loginBlockedFor(key);
    if (wait > 0) {
      await logLogin(request, username, false, null, 'RATE_LIMITED');
      return NextResponse.json(
        { error: `พยายามเข้าสู่ระบบผิดหลายครั้ง กรุณาลองใหม่ใน ${Math.ceil(wait / 60)} นาที` },
        { status: 429, headers: { 'Retry-After': String(wait) } }
      );
    }

    // เข้าได้ทั้งอีเมลและชื่อผู้ใช้ของบัญชีเดียวกัน (อีเมลเก็บเป็นตัวพิมพ์เล็ก)
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: username.toLowerCase() }, { username }] },
    });
    const isValid = await comparePassword(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !user.isActive || !isValid) {
      recordLoginFailure(key);
      await logLogin(request, username, false, user?.id ?? null, !user ? 'UNKNOWN_USER' : !user.isActive ? 'SUSPENDED' : 'WRONG_PASSWORD');
      return NextResponse.json({ error: BAD_LOGIN }, { status: 401 });
    }
    recordLoginSuccess(key);
    await logLogin(request, username, true, user.id);

    // Backfill encrypted password for legacy accounts upon successful login
    if (!user.encryptedPassword) {
      try {
        await prisma.user.update({
          where: { id: user.id },
          data: { encryptedPassword: encryptStoredPassword(password) },
        });
      } catch (err) {
        console.warn('Backfill encryptedPassword failed:', err);
      }
    }

    const token = await createSessionToken({
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      email: user.email,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        email: user.email,
      },
    });

    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12, // 12 hours
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดภายในระบบ' }, { status: 500 });
  }
}
