// Break-glass recovery for the admin login (forgotten / leaked password). Run on the server by someone who already has shell + DB access:
//   npx tsx scripts/reset-admin-password.ts --out /secure/path/new-admin-password.txt
// Sets a new random 24-character password, signs every admin session out, writes the password ONLY to the --out file (mode 600).
// It is never printed. Change it again from the admin page afterwards, then delete the file.
import "dotenv/config";
import { randomInt } from "node:crypto";
import { promises as fs } from "node:fs";
import { changePassword, revokeSessions } from "../src/auth/auth.js";

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_@#%+=";
async function main() {
  const i = process.argv.indexOf("--out");
  const out = i > 0 ? process.argv[i + 1] : "";
  if (!out) throw new Error("usage: reset-admin-password.ts --out <file>");
  const pw = Array.from({ length: 24 }, () => CHARS[randomInt(CHARS.length)]).join("");
  await fs.writeFile(out, pw + "\n", { mode: 0o600 });
  await fs.chmod(out, 0o600);
  await changePassword(pw);
  await revokeSessions(-1);
  console.log(`admin password reset; new password written to ${out} (mode 600), all sessions revoked`);
}
main().then(() => process.exit(0), (e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
