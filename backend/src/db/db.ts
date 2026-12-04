import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { localDb } from "./localdb.js";

const g = globalThis as unknown as { prisma?: PrismaClient };

/**
 * PostgreSQL when DATABASE_URL is set. Without it, outside production, a file-backed store (.data/db.json) keeps the
 * site and the admin in sync for local dev. In production with no DATABASE_URL it is null (read-only seed preview).
 */
const useLocal = !process.env.DATABASE_URL && process.env.NODE_ENV !== "production";
export const prisma: PrismaClient | null = process.env.DATABASE_URL
  ? (g.prisma ??
    new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    }))
  : useLocal
    ? (localDb as unknown as PrismaClient)
    : null;
if (process.env.NODE_ENV !== "production" && prisma && process.env.DATABASE_URL) g.prisma = prisma;
