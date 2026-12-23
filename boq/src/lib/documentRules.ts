export const APPROVED_LOCKED_STATUSES = ['APPROVED', 'SENT', 'ACCEPTED'] as const;

export const DELETABLE_DOCUMENT_STATUSES = ['DRAFT', 'IN_PROGRESS'] as const;

export const DELETE_LOCKED_STATUSES = [
  'PENDING_REVIEW',
  'APPROVED',
  'SENT',
  'ACCEPTED',
  'REJECTED',
  'CANCELLED',
] as const;

export function isDocumentApprovedLocked(status?: string | null): boolean {
  if (!status) return false;
  return (APPROVED_LOCKED_STATUSES as readonly string[]).includes(status.trim().toUpperCase());
}

/**
 * Only DRAFT and IN_PROGRESS documents (never submitted for approval / approved) may be deleted.
 */
export function canDeleteDocumentStatus(status?: string | null): boolean {
  if (!status) return false;
  return (DELETABLE_DOCUMENT_STATUSES as readonly string[]).includes(status.trim().toUpperCase());
}

export interface ParsedDocumentSequence {
  prefix: string;
  thaiYear2: string;
  ceYear: number;
  seq: number;
}

/**
 * Parses document numbers shaped like "<prefix>-<YY>-<NNN>" (e.g. "PP-69-001").
 */
export function parseDocumentSequenceNumber(documentNumber: string): ParsedDocumentSequence | null {
  if (!documentNumber) return null;
  const match = documentNumber.trim().match(/^(.+?)-(\d{2})-(\d+)$/);
  if (!match) return null;
  const prefix = match[1].trim();
  const thaiYear2 = match[2];
  const seq = parseInt(match[3], 10);
  if (!prefix || isNaN(seq) || seq <= 0) return null;
  const ceYear = 2500 + parseInt(thaiYear2, 10) - 543;
  return { prefix, thaiYear2, ceYear, seq };
}

/**
 * Formats a safe PDF/print filename as "<documentNumber> <title>".
 * Replaces filesystem-illegal characters and collapses repeated whitespace.
 */
export function formatPrintFilename(documentNumber?: string | null, title?: string | null): string {
  const parts = [String(documentNumber ?? '').trim(), String(title ?? '').trim()].filter(Boolean);
  const combined = parts
    .join(' ')
    .replace(/[/\\:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return combined || 'quotation';
}
