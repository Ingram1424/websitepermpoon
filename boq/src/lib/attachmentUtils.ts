/**
 * Utilities for managing multiple reference attachments (up to 20 files per revision, max 4 MB each).
 * Backwards-compatible with legacy single-file attachmentUrl/attachmentName/attachmentSize columns.
 */

export const MAX_ATTACHMENTS = 20;
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB

export interface AttachmentItem {
  url: string;
  name: string;
  size?: number | null;
}

export type AttachmentKind = 'image' | 'pdf' | 'excel' | 'word' | 'csv' | 'other';

/**
 * Allows only relative app paths (e.g. /uploads/...) or http(s) URLs.
 * Rejects javascript:, data:, vbscript:, file:, protocol-relative //, and control characters.
 */
export function sanitizeAttachmentUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned) return null;

  if (cleaned.startsWith('/') && !cleaned.startsWith('//') && !cleaned.startsWith('/\\')) {
    return cleaned;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return cleaned;
    }
  } catch {
    return null;
  }
  return null;
}

export function inferAttachmentName(url: string, fallback = 'ไฟล์แนบ'): string {
  try {
    const base = url.split('?')[0].split('/').pop() || '';
    const decoded = decodeURIComponent(base).trim();
    return decoded || fallback;
  } catch {
    return fallback;
  }
}

function sanitizeAttachmentEntry(raw: unknown): AttachmentItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const safeUrl = sanitizeAttachmentUrl(obj.url);
  if (!safeUrl) return null;
  const rawName = typeof obj.name === 'string' ? obj.name.replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
  const name = rawName || inferAttachmentName(safeUrl);
  const rawSize = typeof obj.size === 'number' && Number.isFinite(obj.size) && obj.size >= 0
    ? Math.floor(obj.size)
    : null;
  return { url: safeUrl, name, size: rawSize };
}

/**
 * Parses attachments from a revision-like object or raw fields.
 * Legacy records with only attachmentUrl/attachmentName/attachmentSize appear as a 1-file list.
 */
export function parseAttachments(
  source?:
    | {
        attachmentsJson?: string | null;
        attachmentUrl?: string | null;
        attachmentName?: string | null;
        attachmentSize?: number | null;
      }
    | string
    | null,
  legacyUrl?: string | null,
  legacyName?: string | null,
  legacySize?: number | null
): AttachmentItem[] {
  let rawJson: string | null | undefined;
  let lUrl = legacyUrl;
  let lName = legacyName;
  let lSize = legacySize;

  if (source && typeof source === 'object') {
    rawJson = source.attachmentsJson;
    lUrl = source.attachmentUrl;
    lName = source.attachmentName;
    lSize = source.attachmentSize;
  } else {
    rawJson = source;
  }

  if (typeof rawJson === 'string' && rawJson.trim()) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        const list = parsed
          .map(sanitizeAttachmentEntry)
          .filter((item): item is AttachmentItem => item !== null)
          .slice(0, MAX_ATTACHMENTS);
        return list;
      }
    } catch {
      // fall through to legacy fallback
    }
  }

  const safeLegacy = sanitizeAttachmentUrl(lUrl);
  if (safeLegacy) {
    const cleanName =
      typeof lName === 'string' && lName.trim()
        ? lName.trim()
        : inferAttachmentName(safeLegacy);
    const cleanSize =
      typeof lSize === 'number' && Number.isFinite(lSize) && lSize >= 0
        ? Math.floor(lSize)
        : null;
    return [{ url: safeLegacy, name: cleanName, size: cleanSize }];
  }

  return [];
}

export function serializeAttachments(items: AttachmentItem[]): string | null {
  const clean = items
    .map(sanitizeAttachmentEntry)
    .filter((item): item is AttachmentItem => item !== null)
    .slice(0, MAX_ATTACHMENTS);
  if (clean.length === 0) return null;
  return JSON.stringify(clean);
}

/**
 * Resolves attachments payload for POST/PUT/Revision APIs while keeping legacy columns synced to index 0.
 */
export function normalizeAttachmentFields(
  body: Record<string, unknown>,
  fallback?: {
    attachmentsJson?: string | null;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    attachmentSize?: number | null;
  }
): {
  attachmentsJson: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentSize: number | null;
} {
  let list: AttachmentItem[] = [];

  if (Array.isArray(body.attachments)) {
    list = body.attachments
      .map(sanitizeAttachmentEntry)
      .filter((item): item is AttachmentItem => item !== null)
      .slice(0, MAX_ATTACHMENTS);
  } else if (body.attachmentsJson !== undefined) {
    if (typeof body.attachmentsJson === 'string' && body.attachmentsJson.trim()) {
      list = parseAttachments({ attachmentsJson: body.attachmentsJson });
    } else {
      list = [];
    }
  } else if (body.attachmentUrl !== undefined) {
    const safeUrl = sanitizeAttachmentUrl(body.attachmentUrl);
    if (safeUrl) {
      const name =
        typeof body.attachmentName === 'string' && body.attachmentName.trim()
          ? body.attachmentName.trim()
          : inferAttachmentName(safeUrl);
      const size =
        typeof body.attachmentSize === 'number' && Number.isFinite(body.attachmentSize) && body.attachmentSize >= 0
          ? Math.floor(body.attachmentSize)
          : body.attachmentSize
          ? Number(body.attachmentSize) || null
          : null;
      list = [{ url: safeUrl, name, size }];
    } else {
      list = [];
    }
  } else if (fallback) {
    list = parseAttachments(fallback);
  }

  const first = list[0] || null;
  return {
    attachmentsJson: serializeAttachments(list),
    attachmentUrl: first?.url ?? null,
    attachmentName: first?.name ?? null,
    attachmentSize: first?.size ?? null,
  };
}

export function getAttachmentKind(item: Pick<AttachmentItem, 'name' | 'url'>): AttachmentKind {
  const target = `${item.name || ''} ${(item.url || '').split('?')[0]}`.toLowerCase();
  if (/\.(png|jpe?g|webp|gif|svg)(\b|$)/i.test(target)) return 'image';
  if (/\.pdf(\b|$)/i.test(target)) return 'pdf';
  if (/\.xlsx?(\b|$)/i.test(target)) return 'excel';
  if (/\.docx?(\b|$)/i.test(target)) return 'word';
  if (/\.csv(\b|$)/i.test(target)) return 'csv';
  return 'other';
}

export function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
}
