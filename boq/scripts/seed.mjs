// Minimal, data-free seed: company settings + ONE admin account.
// No sample customers/projects/documents/templates — add real data through the app.
//   SEED_ADMIN_PASSWORD=...  (optional; otherwise a random password is generated and printed once)
//   SEED_RESET=1             (optional; wipe ALL existing data first — never use on production)
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createCipheriv, createHash, randomBytes } from 'crypto';

const prisma = new PrismaClient();

function encryptStoredPassword(plain) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16 || !plain) return null;
  const key = createHash('sha256').update(`${secret}:boq-pw-vault`).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

async function main() {
  if (process.env.SEED_RESET === '1') {
    console.log('--- SEED_RESET=1: clearing ALL data ---');
    await prisma.auditLog.deleteMany();
    await prisma.boqItem.deleteMany();
    await prisma.boqCategory.deleteMany();
    await prisma.documentRevision.deleteMany();
    await prisma.document.deleteMany();
    await prisma.documentTemplate.deleteMany();
    await prisma.documentSequence.deleteMany();
    await prisma.location.deleteMany();
    await prisma.project.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.companySettings.deleteMany();
    await prisma.user.deleteMany();
  }

  console.log('--- Company settings ---');
  const company = {
    companyNameTh: 'บริษัท เพิ่มพูน คอนทรัคชั่น จำกัด',
    companyNameEn: 'PERMPOON CONSTRUCTION CO.,LTD.',
    taxId: '0105569095178',
    address: 'สำนักงานใหญ่ เลขที่ 19/57 ซอยเลียบคลองสอง 27 แขวงสามวาตะวันตก เขตคลองสามวา กรุงเทพมหานคร 10510',
    phone: '062-989-5256',
    email: 'phoemphoon.pp@gmail.com',
    website: 'www.phoemphoon.com',
    quotationPrefix: 'PP',
    boqPrefix: 'PP',
    defaultVatRate: 7.0,
    defaultPaymentTerms: 'มัดจำ 30% เมื่อลงนามสัญญา, 40% เมื่องานคืบหน้า 50%, 30% เมื่องานส่งมอบเรียบร้อย',
    defaultWarrantyDuration: '1 ปี นับจากวันส่งมอบงาน',
  };
  await prisma.companySettings.upsert({ where: { id: 'default' }, update: {}, create: { id: 'default', ...company } });

  console.log('--- Admin user ---');
  const existing = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (existing) {
    console.log('admin already exists — left unchanged');
  } else {
    const password = process.env.SEED_ADMIN_PASSWORD || randomBytes(9).toString('base64url') + '9a';
    await prisma.user.create({
      data: {
        username: 'admin',
        email: 'phoemphoon.pp@gmail.com',
        passwordHash: await bcrypt.hash(password, 12),
        encryptedPassword: encryptStoredPassword(password),
        name: 'ผู้ดูแลระบบ (Admin)',
        role: 'admin',
        isActive: true,
      },
    });
    if (!process.env.SEED_ADMIN_PASSWORD) console.log('Generated admin password (shown once): ' + password);
  }

  console.log('✅ Seed completed (no sample data).');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
