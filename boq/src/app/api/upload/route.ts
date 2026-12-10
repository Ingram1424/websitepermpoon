import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { randomBytes } from 'crypto';
import { canManageDocuments } from '@/lib/roles';

export const dynamic = 'force-dynamic';
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.pdf': return 'application/pdf';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.webp': return 'image/webp';
    case '.svg': return 'image/svg+xml';
    case '.gif': return 'image/gif';
    case '.xlsx': return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case '.xls': return 'application/vnd.ms-excel';
    case '.csv': return 'text/csv; charset=utf-8';
    case '.docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.doc': return 'application/msword';
    case '.zip': return 'application/zip';
    case '.txt': return 'text/plain; charset=utf-8';
    default: return 'application/octet-stream';
  }
}

function matchesMagic(ext: string, b: Buffer): boolean {
  const starts = (...sig: number[]) => sig.every((v, i) => b[i] === v);
  switch (ext) {
    case '.png': return starts(0x89, 0x50, 0x4e, 0x47);
    case '.jpg':
    case '.jpeg': return starts(0xff, 0xd8, 0xff);
    case '.webp': return b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
    case '.pdf': return b.toString('ascii', 0, 5) === '%PDF-';
    case '.xlsx':
    case '.docx': return starts(0x50, 0x4b, 0x03, 0x04);
    case '.xls':
    case '.doc': return starts(0xd0, 0xcf, 0x11, 0xe0);
    case '.csv': return !b.subarray(0, 1024).includes(0); // text only, no NUL bytes
    default: return false;
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageDocuments(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ Staff เท่านั้นที่อัปโหลดไฟล์เอกสารได้' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'ไม่พบไฟล์ที่ต้องการอัปโหลด' }, { status: 400 });
    }
    if (file.size <= 0) {
      return NextResponse.json({ error: 'ไฟล์ว่างเปล่า ไม่สามารถอัปโหลดได้' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'ไฟล์มีขนาดใหญ่เกิน 4 MB กรุณาย่อขนาดไฟล์ก่อนอัปโหลด' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const rawExt = path.extname(file.name).toLowerCase();
    const allowedExts = [
      '.jpg',
      '.jpeg',
      '.png',
      '.webp',
      '.pdf',
      '.xlsx',
      '.xls',
      '.csv',
      '.doc',
      '.docx',
    ];
    if (!allowedExts.includes(rawExt)) {
      return NextResponse.json(
        { error: 'ชนิดไฟล์ไม่ถูกต้อง อนุญาตเฉพาะไฟล์ PDF, Excel, Word และรูปภาพ (JPG, PNG, WebP) เท่านั้น' },
        { status: 400 }
      );
    }
    const ext = rawExt;

    const timestamp = Date.now();
    const randomStr = randomBytes(12).toString('hex');
    const prefix = ext === '.pdf' ? 'doc' : ext.includes('xls') || ext === '.csv' ? 'sheet' : 'file';
    const filename = `${prefix}-${timestamp}-${randomStr}${ext}`;
    // Never trust the client-supplied MIME type; derive it from the extension
    // and make sure the file's real bytes match that extension.
    if (!matchesMagic(ext, buffer)) {
      return NextResponse.json({ error: 'เนื้อหาไฟล์ไม่ตรงกับนามสกุลไฟล์' }, { status: 400 });
    }
    const mimeType = getMimeType(filename);

    // Save to PostgreSQL (the source of truth for uploads)
    try {
      await prisma.uploadedFile.create({
        data: {
          filename,
          originalName: file.name,
          mimeType,
          size: file.size,
          data: buffer,
        },
      });
    } catch (dbErr) {
      console.error('Database file save error:', dbErr);
      throw dbErr;
    }

    // 3. Optional local filesystem write (for local dev cache)
    try {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      await fs.mkdir(uploadsDir, { recursive: true });
      await fs.writeFile(path.join(uploadsDir, filename), buffer);
    } catch {
      // Ignored on read-only filesystems
    }

    return NextResponse.json({
      success: true,
      url: `/uploads/${filename}`,
      name: file.name,
      size: file.size,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการอัปโหลดไฟล์' }, { status: 500 });
  }
}
