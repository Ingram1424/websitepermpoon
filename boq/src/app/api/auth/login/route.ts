import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { comparePassword, createSessionToken, COOKIE_NAME, encryptStoredPassword } from '@/lib/auth';
import { clientIp, loginBlockedFor, recordLoginFailure, recordLoginSuccess } from '@/lib/security';

// Pre-computed hash so unknown users cost the same time as wrong passwords.
const DUMMY_HASH = '$2a$12$TKaFGkvhEzBing.rGKSTCePAK2d/1C.sEDQpVpJIQl/tP5B13ni9y';
const BAD_LOGIN = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับ';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password || username.length > 100 || password.length > 128) {
      return NextResponse.json({ error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' }, { status: 400 });
    }

    const key = `${clientIp(request)}|${username.toLowerCase()}`;
    const wait = loginBlockedFor(key);
    if (wait > 0) {
      return NextResponse.json(
        { error: `พยายามเข้าสู่ระบบผิดหลายครั้ง กรุณาลองใหม่ใน ${Math.ceil(wait / 60)} นาที` },
        { status: 429, headers: { 'Retry-After': String(wait) } }
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });
    const isValid = await comparePassword(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !user.isActive || !isValid) {
      recordLoginFailure(key);
      return NextResponse.json({ error: BAD_LOGIN }, { status: 401 });
    }
    recordLoginSuccess(key);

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
