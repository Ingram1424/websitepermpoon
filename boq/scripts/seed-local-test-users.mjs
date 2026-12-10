import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const expectedDatabaseUrl = `file:${path.join(root, '.data', 'boq-local.db')}`;

if (
  process.env.NODE_ENV === 'production' ||
  process.env.DB_PROVIDER !== 'sqlite' ||
  process.env.DATABASE_URL !== expectedDatabaseUrl
) {
  throw new Error('Test users may only be created in the local SQLite database.');
}

const password = process.env.LOCAL_TEST_PASSWORD;
if (!password) throw new Error('LOCAL_TEST_PASSWORD is required.');
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
if (!adminPassword) throw new Error('SEED_ADMIN_PASSWORD is required.');

const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(password, 12);
const encryptStoredPassword = (plain) => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16 || !plain) return null;
  const key = createHash('sha256').update(`${secret}:boq-pw-vault`).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
};
const encryptedPassword = encryptStoredPassword(password);
const users = [
  {
    username: 'test_admin',
    email: 'test_admin@localhost.invalid',
    name: 'บัญชีทดสอบ Admin',
    role: 'admin',
  },
  {
    username: 'test_staff',
    email: 'test_staff@localhost.invalid',
    name: 'บัญชีทดสอบ Staff',
    role: 'staff',
  },
  {
    username: 'test_pm',
    email: 'test_pm@localhost.invalid',
    name: 'PM ตัวอย่าง (สิทธิ์ Staff)',
    role: 'staff',
  },
  {
    username: 'test_accounting',
    email: 'test_accounting@localhost.invalid',
    name: 'Accounting ตัวอย่าง (สิทธิ์ Staff)',
    role: 'staff',
  },
  {
    username: 'test_pe',
    email: 'test_pe@localhost.invalid',
    name: 'PE ตัวอย่าง (สิทธิ์ Staff)',
    role: 'staff',
  },
  {
    username: 'test_tech',
    email: 'test_tech@localhost.invalid',
    name: 'Tech ตัวอย่าง (สิทธิ์ Staff)',
    role: 'staff',
  },
  {
    username: 'test_customer',
    email: 'test_customer@localhost.invalid',
    name: 'Customer ตัวอย่าง (สิทธิ์ Staff)',
    role: 'staff',
  },
];

try {
  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash,
        encryptedPassword,
        isActive: true,
      },
      create: {
        ...user,
        passwordHash,
        encryptedPassword,
        isActive: true,
      },
    });
    console.log(`Created local test account: ${user.username} (${user.role})`);
  }
  const credentials = [
    `admin=${adminPassword}`,
    ...users.map((user) => `${user.username}=${password}`),
  ];
  fs.writeFileSync(path.join(root, '.data', 'admin-password.txt'), `${credentials.join('\n')}\n`, {
    mode: 0o600,
  });
} finally {
  await prisma.$disconnect();
}
