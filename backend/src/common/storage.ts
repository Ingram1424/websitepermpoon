import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { promises as fs } from "node:fs";
import path from "node:path";

const bucket = process.env.S3_BUCKET;
const s3 = process.env.S3_ENDPOINT && bucket
  ? new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || "us-east-1",
      forcePathStyle: true,
      credentials: {
        // the platform (`tw env`) provides S3_ACCESS_KEY / S3_SECRET_KEY (and AWS_*); the *_ID / *_ACCESS_KEY names stay as aliases
        accessKeyId: process.env.S3_ACCESS_KEY ?? process.env.S3_ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_KEY ?? process.env.S3_SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY ?? "",
      },
    })
  : null;

const UPLOAD_DIR = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, "uploads") : path.join(process.cwd(), ".uploads"); // dev fallback only (no S3 configured)
const SEED_DIR = path.join(process.cwd(), "seed", "images");

export const storageMode = s3 ? "s3" : "local";

export const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
const extOf = (n: string) => n.split(".").pop()?.toLowerCase() ?? "";

export async function putImage(key: string, body: Buffer, contentType: string) {
  if (s3) {
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
  } else {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, key), body);
  }
}

export async function getImage(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  const contentType = MIME[extOf(key)] ?? "application/octet-stream";
  try {
    if (s3) {
      const r = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return { body: Buffer.from(await r.Body!.transformToByteArray()), contentType };
    }
    for (const dir of [UPLOAD_DIR, SEED_DIR]) {
      try { return { body: await fs.readFile(path.join(dir, key)), contentType }; } catch {}
    }
  } catch {}
  return null;
}

export async function deleteImage(key: string) {
  try {
    if (s3) await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    else await fs.unlink(path.join(UPLOAD_DIR, key));
  } catch {}
}
