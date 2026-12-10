import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prismaCli = path.join(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');

function runNode(scriptPath, args = []) {
  const res = spawnSync(process.execPath, [scriptPath, ...args], {
    stdio: 'inherit',
    env: process.env,
  });
  if (res.status !== 0) {
    throw new Error(`${path.basename(scriptPath)} ${args.join(' ')} exited with code ${res.status}`);
  }
}

async function prepareDatabase() {
  if (!process.env.DATABASE_URL) {
    console.log('[boq] DATABASE_URL not set, skipping migrations.');
    return;
  }

  console.log('[boq] Running Prisma migrations...');
  runNode(prismaCli, ['migrate', 'deploy']);

  const prisma = new PrismaClient();
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('[boq] Empty database detected; running initial seed...');
      runNode(path.join(process.cwd(), 'scripts', 'seed.mjs'));
    }
  } finally {
    await prisma.$disconnect();
  }
}

try {
  await prepareDatabase();
} catch (err) {
  console.error('[boq] Startup error:', err);
  process.exit(1);
}

await import('../server.js');
