import { prisma } from './prisma';
import {
  parseDocumentSequenceNumber,
  type ParsedDocumentSequence,
} from './documentRules';

export { parseDocumentSequenceNumber, type ParsedDocumentSequence };

export interface NextNumberOptions {
  docType?: 'QUOTATION' | 'BOQ';
  date?: string | Date;
  year?: string | number;
}

/**
 * Advances the monotonic high-water mark in DocumentSequence so deleted documents
 * never cause numbers to roll back or get reused.
 */
export async function recordDocumentSequenceHighWaterMark(
  dbClient: Pick<typeof prisma, 'documentSequence'>,
  opts: { docType: 'QUOTATION' | 'BOQ'; documentNumber: string }
): Promise<void> {
  const parsed = parseDocumentSequenceNumber(opts.documentNumber);
  if (!parsed || parsed.seq <= 0) return;

  const existing = await dbClient.documentSequence.findUnique({
    where: {
      docType_year: {
        docType: opts.docType,
        year: parsed.ceYear,
      },
    },
  });

  const nextHighWater = Math.max(existing?.currentSequence ?? 0, parsed.seq);
  const prefix = existing?.prefix || `${parsed.prefix}-${parsed.thaiYear2}-`;

  await dbClient.documentSequence.upsert({
    where: {
      docType_year: {
        docType: opts.docType,
        year: parsed.ceYear,
      },
    },
    update: {
      currentSequence: nextHighWater,
      prefix,
    },
    create: {
      docType: opts.docType,
      year: parsed.ceYear,
      currentSequence: nextHighWater,
      prefix,
    },
  });
}

/**
 * Calculates the next document number monotonically in the format:
 * PP-[YY]-[NNN] (e.g. PP-69-001)
 *
 * Deleting a document in the middle or at the end NEVER rolls back or backfills
 * numbers — new documents always advance beyond max(sequenceFloor, maxUsed).
 */
export async function getNextAvailableDocumentNumber(
  optionsOrDocType?: 'QUOTATION' | 'BOQ' | NextNumberOptions,
  dateOrYear?: string | Date | number
): Promise<string> {
  let docType: 'QUOTATION' | 'BOQ' = 'BOQ';
  let date: string | Date | undefined;
  let year: string | number | undefined;

  if (typeof optionsOrDocType === 'string') {
    docType = optionsOrDocType;
    if (
      typeof dateOrYear === 'number' ||
      (typeof dateOrYear === 'string' && dateOrYear.length <= 4 && !dateOrYear.includes('-'))
    ) {
      year = dateOrYear;
    } else if (dateOrYear) {
      date = dateOrYear as string | Date;
    }
  } else if (optionsOrDocType && typeof optionsOrDocType === 'object') {
    if (optionsOrDocType.docType) docType = optionsOrDocType.docType;
    date = optionsOrDocType.date;
    year = optionsOrDocType.year;
  }

  // Calculate 2-digit Thai Buddhist Era year (e.g. 2567 -> 67, 2569 -> 69) and full CE year
  let thaiYear2Digits: string;
  let fullCeYear = new Date().getFullYear();
  if (year !== undefined && year !== null && String(year).trim() !== '') {
    const yStr = String(year).trim();
    const yNum = parseInt(yStr, 10);
    if (yStr.length === 2) {
      thaiYear2Digits = yStr;
      fullCeYear = 2500 + (isNaN(yNum) ? 69 : yNum) - 543;
    } else if (!isNaN(yNum)) {
      if (yNum > 2400) {
        thaiYear2Digits = String(yNum).slice(-2);
        fullCeYear = yNum - 543;
      } else {
        thaiYear2Digits = String(yNum + 543).slice(-2);
        fullCeYear = yNum;
      }
    } else {
      thaiYear2Digits = String(fullCeYear + 543).slice(-2);
    }
  } else if (date) {
    const d = new Date(date);
    fullCeYear = isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
    thaiYear2Digits = String(fullCeYear + 543).slice(-2);
  } else {
    thaiYear2Digits = String(fullCeYear + 543).slice(-2);
  }

  const [companySettings, sequenceRecord] = await Promise.all([
    prisma.companySettings.findUnique({
      where: { id: 'default' },
      select: { quotationPrefix: true, boqPrefix: true },
    }).catch(() => null),
    prisma.documentSequence.findUnique({
      where: { docType_year: { docType, year: fullCeYear } },
    }).catch(() => null),
  ]);

  const rawPrefix = docType === 'QUOTATION'
    ? companySettings?.quotationPrefix
    : companySettings?.boqPrefix;
  const prefix = (rawPrefix && rawPrefix.trim()) || 'PP';
  const prefixPattern = `${prefix}-${thaiYear2Digits}-`;

  // Query all existing documents matching this prefix pattern
  const existingDocs = await prisma.document.findMany({
    where: {
      documentNumber: {
        startsWith: prefixPattern,
      },
    },
    select: { documentNumber: true },
  });

  const usedNumbers = new Set<number>();
  for (const doc of existingDocs) {
    const suffix = doc.documentNumber.slice(prefixPattern.length);
    const parsed = parseInt(suffix, 10);
    if (!isNaN(parsed) && parsed > 0) {
      usedNumbers.add(parsed);
    }
  }

  const maxUsed = usedNumbers.size > 0 ? Math.max(...Array.from(usedNumbers)) : 0;
  const seqFloor = sequenceRecord && sequenceRecord.currentSequence > 0
    ? sequenceRecord.currentSequence
    : 0;

  let nextSeq = Math.max(seqFloor, maxUsed) + 1;
  while (usedNumbers.has(nextSeq)) {
    nextSeq++;
  }

  const formattedSeq = String(nextSeq).padStart(3, '0');
  return `${prefixPattern}${formattedSeq}`;
}

export async function generateDocumentNumber(
  optionsOrDocType?: 'QUOTATION' | 'BOQ' | NextNumberOptions,
  dateOrYear?: string | Date | number
): Promise<string> {
  return getNextAvailableDocumentNumber(optionsOrDocType, dateOrYear);
}
