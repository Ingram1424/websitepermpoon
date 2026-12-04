import { HttpException } from "@nestjs/common";
import sharp from "sharp";

/** Real image type from the file's first bytes (the client-declared MIME type is not trusted). */
export function sniffImage(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

/**
 * Re-encodes an uploaded image for the web: auto-rotates, caps the size at 1600px on the longest side and drops metadata (EXIF/GPS),
 * so a 6 MB camera photo does not slow the site down and nothing hidden in the file is served back to visitors.
 */
export async function webReady(b: Buffer, ext: "jpg" | "png" | "webp"): Promise<Buffer> {
  const img = sharp(b, { failOn: "error" }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true });
  try {
    if (ext === "png") return await img.png({ compressionLevel: 9 }).toBuffer();
    if (ext === "webp") return await img.webp({ quality: 82 }).toBuffer();
    return await img.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  } catch { throw new HttpException("ไฟล์ไม่ใช่รูปภาพที่ถูกต้อง", 400); }
}
