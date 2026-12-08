import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const prismaBin = path.join(process.cwd(), "node_modules", ".bin", "prisma");

function runPrisma(args) {
  const res = spawnSync(prismaBin, args, { encoding: "utf8" });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return res;
}

async function migrate() {
  if (!process.env.DATABASE_URL) {
    console.log("DATABASE_URL not set, skipping migrations.");
    return;
  }

  let res = runPrisma(["migrate", "deploy"]);
  if (res.status === 0) return;

  const combined = `${res.stdout || ""}\n${res.stderr || ""}`;
  if (combined.includes("P3005")) {
    console.log("Detected non-empty legacy database (P3005). Initializing Prisma tables alongside existing schema...");
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const check = await client.query(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Setting'`
      );
      if (check.rowCount === 0) {
        const sql = readFileSync(
          path.join(process.cwd(), "prisma", "migrations", "20261203000000_init", "migration.sql"),
          "utf8"
        );
        await client.query(sql);
        console.log("Applied initial Prisma migration SQL.");
      }
    } finally {
      await client.end();
    }

    const resolve = runPrisma(["migrate", "resolve", "--applied", "20261203000000_init"]);
    if (resolve.status !== 0) {
      throw new Error(`prisma migrate resolve failed with code ${resolve.status}`);
    }

    res = runPrisma(["migrate", "deploy"]);
    if (res.status !== 0) {
      throw new Error(`prisma migrate deploy failed after baseline with code ${res.status}`);
    }
    return;
  }

  throw new Error(`prisma migrate deploy failed with code ${res.status}`);
}

try {
  await migrate();
} catch (err) {
  console.error("Startup migration error:", err);
  process.exit(1);
}

await import("../dist/main.js");
