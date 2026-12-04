import nodemailer from "nodemailer";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export type Mail = { to: string; subject: string; text: string };

/** smtp when SMTP_HOST is set; otherwise a file outbox (.data/outbox) outside production so the flow can be tested with nothing leaving the machine; "off" in production without SMTP. */
export const mailMode = (): "smtp" | "file" | "off" => (process.env.SMTP_HOST ? "smtp" : process.env.NODE_ENV === "production" ? "off" : "file");

export const OUTBOX_DIR = path.join(process.env.DATA_DIR || path.join(process.cwd(), ".data"), "outbox");

/** Returns whether the message was handed to the mail system. Never throws (a mail problem must not break the request). */
export async function sendMail(m: Mail): Promise<boolean> {
  try {
    const mode = mailMode();
    if (mode === "off") return false;
    if (mode === "file") {
      await fs.mkdir(OUTBOX_DIR, { recursive: true, mode: 0o700 });
      const file = path.join(OUTBOX_DIR, `${Date.now()}-${randomBytes(4).toString("hex")}.txt`);
      await fs.writeFile(file, `To: ${m.to}\nSubject: ${m.subject}\n\n${m.text}\n`, { mode: 0o600 });
      return true;
    }
    const port = Number(process.env.SMTP_PORT ?? 587);
    const tx = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    });
    await tx.sendMail({ from: process.env.SMTP_FROM ?? process.env.SMTP_USER, to: m.to, subject: m.subject, text: m.text });
    return true;
  } catch (e) {
    console.warn("mail not sent:", e instanceof Error ? e.message : e);
    return false;
  }
}
