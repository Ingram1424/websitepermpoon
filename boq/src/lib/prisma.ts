import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/**
 * Postgres needs `mode: 'insensitive'` for case-insensitive search; SQLite (local-only dev mode)
 * does not support the option (and is already case-insensitive for ASCII). Spread this instead.
 */
export const CI: { mode?: 'insensitive' } = process.env.DB_PROVIDER === 'sqlite' ? {} : { mode: 'insensitive' };
