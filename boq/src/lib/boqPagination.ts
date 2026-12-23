/**
 * Pure A4 BOQ pagination helper (no Prisma/DB imports so it runs in unit tests).
 * Strips Thai combining vowels/tone marks when measuring visual line length
 * and packs rows tightly into uniform A4 sheets without orphan category headers.
 */

export interface BoqPrintRow {
  key: string;
  kind: 'category' | 'item';
  itemNo: string;
  description: string;
  specification?: string | null;
  unit: string;
  quantity: string;
  materialPrice: string;
  materialAmount: string;
  laborPrice: string;
  laborAmount: string;
  total: string;
  bold: boolean;
  styleJson?: string | null;
}

export interface BoqPrintPage {
  pageNumber: number;
  rows: BoqPrintRow[];
  isLastPage: boolean;
  usedHeightMm: number;
}

export interface BoqPaginationOptions {
  contractYears?: number;
  showProfit?: boolean;
  hasRevisionNote?: boolean;
}

// Thai combining marks (above/below vowels & tone marks) occupy zero horizontal advance width
const THAI_COMBINING_MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;

// Calibrated to the 38.5%-wide Description column inside an A4 Permpoon print table
export const CHARS_PER_LINE = 46;
export const FULL_PAGE_BODY_MM = 202;
export const LAST_PAGE_BODY_MM = 120;
export const LAST_PAGE_MULTI_YEAR_BODY_MM = 110;

export function getVisualLength(str?: string | null): number {
  if (!str) return 0;
  return String(str).replace(THAI_COMBINING_MARKS, '').length;
}

export function estimateVisualLines(text?: string | null, charsPerLine = CHARS_PER_LINE): number {
  if (!text) return 0;
  const parts = String(text).split('\n');
  let lines = 0;
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) {
      lines += 1;
      continue;
    }
    const visLen = getVisualLength(trimmed);
    lines += Math.max(1, Math.ceil(visLen / Math.max(10, charsPerLine)));
  }
  return Math.max(1, lines);
}

function formatDescriptionTitle(text: string): string {
  if (!text) return '';
  return text.replace(/^\s*\d+[\.\)\-\:\s]+\s*/, '').trim() || text.trim();
}

function formatMoneyCell(n: number): string {
  return n > 0 ? n.toLocaleString('th-TH') : '-';
}

function isSubitemRowStyle(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw);
    return Boolean(parsed && typeof parsed === 'object' && parsed.rowKind === 'subitem');
  } catch {
    return false;
  }
}

export function flattenCategoriesForPrint(categories: any[]): BoqPrintRow[] {
  const rows: BoqPrintRow[] = [];

  (categories || []).forEach((cat: any, cIdx: number) => {
    const items = cat.items || [];
    const catName = String(cat.name || '');
    const firstDesc = String(items[0]?.description || '');
    let subIdx = 0;

    const isSingleItemCategory =
      items.length === 1 &&
      (catName.trim() === firstDesc.trim() ||
        firstDesc.trim().includes(catName.trim()) ||
        catName.trim().includes(firstDesc.trim()) ||
        formatDescriptionTitle(catName) === formatDescriptionTitle(firstDesc) ||
        !firstDesc.trim());

    const firstIsSelfHeader =
      !isSingleItemCategory &&
      items.length > 1 &&
      (catName.trim() === firstDesc.trim() ||
        formatDescriptionTitle(catName) === formatDescriptionTitle(firstDesc));

    const pushNumberedMainRow = (it: any, subBullets: any[]) => {
      const q = Number(it.quantity) || 0;
      const mPrice = Number(it.materialPrice) || 0;
      const lPrice = Number(it.laborPrice) || 0;
      const mAmt =
        it.materialAmount !== undefined && it.materialAmount !== null
          ? Number(it.materialAmount)
          : q * mPrice;
      const lAmt =
        it.laborAmount !== undefined && it.laborAmount !== null
          ? Number(it.laborAmount)
          : q * lPrice;
      const rowTotal = mAmt + lAmt > 0 ? mAmt + lAmt : Number(it.amount) || 0;

      rows.push({
        key: `cat-main-${cat.id || cIdx}`,
        kind: 'category',
        itemNo: String(cIdx + 1),
        description: formatDescriptionTitle(catName || firstDesc),
        specification: it.specification || null,
        unit: it.unit || 'JOB',
        quantity: (q || 1).toLocaleString('th-TH'),
        materialPrice: formatMoneyCell(mPrice),
        materialAmount: formatMoneyCell(mAmt),
        laborPrice: formatMoneyCell(lPrice),
        laborAmount: formatMoneyCell(lAmt),
        total: formatMoneyCell(rowTotal),
        bold: true,
        styleJson: cat.styleJson || it.styleJson || null,
      });

      subBullets.forEach((sub: any, sIdx: number) => {
        pushSubRow(sub, `sub-${cat.id || cIdx}-${sub.id || sIdx}`);
      });
    };

    const pushSubRow = (sub: any, key: string) => {
      const isNumberedSub = isSubitemRowStyle(sub.styleJson);
      const sq = Number(sub.quantity) || 0;
      const smp = Number(sub.materialPrice) || 0;
      const slp = Number(sub.laborPrice) || 0;
      const sma =
        sub.materialAmount !== undefined && sub.materialAmount !== null
          ? Number(sub.materialAmount)
          : sq * smp;
      const sla =
        sub.laborAmount !== undefined && sub.laborAmount !== null
          ? Number(sub.laborAmount)
          : sq * slp;
      const srt = sma + sla > 0 ? sma + sla : Number(sub.amount) || 0;
      const hasPrice = smp > 0 || slp > 0 || srt > 0;
      const rawDesc = String(sub.description || '').trim();
      const displayDesc = isNumberedSub
        ? rawDesc.replace(/^\s*[-•]\s*/, '').trim()
        : !rawDesc || rawDesc.startsWith('-') || rawDesc.startsWith('•')
        ? rawDesc
        : `- ${rawDesc}`;

      rows.push({
        key,
        kind: 'item',
        itemNo: isNumberedSub ? `${cIdx + 1}.${++subIdx}` : '',
        description: displayDesc,
        specification: sub.specification || null,
        unit: hasPrice ? sub.unit || 'JOB' : '',
        quantity: hasPrice ? (sq || 1).toLocaleString('th-TH') : '',
        materialPrice: hasPrice ? formatMoneyCell(smp) : '',
        materialAmount: hasPrice ? formatMoneyCell(sma) : '',
        laborPrice: hasPrice ? formatMoneyCell(slp) : '',
        laborAmount: hasPrice ? formatMoneyCell(sla) : '',
        total: hasPrice ? formatMoneyCell(srt) : '',
        bold: isNumberedSub,
        styleJson: sub.styleJson || null,
      });
    };

    if (isSingleItemCategory) {
      pushNumberedMainRow(items[0], []);
      return;
    }
    if (firstIsSelfHeader) {
      pushNumberedMainRow(items[0], items.slice(1));
      return;
    }

    rows.push({
      key: `cat-hdr-${cat.id || cIdx}`,
      kind: 'category',
      itemNo: String(cIdx + 1),
      description: formatDescriptionTitle(catName),
      specification: null,
      unit: '',
      quantity: '',
      materialPrice: '',
      materialAmount: '',
      laborPrice: '',
      laborAmount: '',
      total: '',
      bold: true,
      styleJson: cat.styleJson || null,
    });

    items.forEach((it: any, iIdx: number) => {
      pushSubRow(it, `item-${cat.id || cIdx}-${it.id || iIdx}`);
    });
  });

  return rows;
}

export function estimateRowHeightMm(row: BoqPrintRow): number {
  const descLines = estimateVisualLines(row.description, CHARS_PER_LINE);
  const specLines = row.specification ? estimateVisualLines(row.specification, CHARS_PER_LINE) : 0;
  const totalLines = Math.max(1, descLines + specLines);
  const base = row.kind === 'category' ? 1.8 : 1.0;
  const perLine = row.kind === 'category' ? 3.9 : 3.7;
  return base + totalLines * perLine;
}

/**
 * Splits flattened BOQ rows into explicit A4 pages.
 * Full continuation pages hold ~202mm of rows; the final page reserves room
 * for the summary row, remarks/totals block, and signature box.
 */
export function paginateBoqCategories(
  categories: any[],
  options: BoqPaginationOptions = {}
): BoqPrintPage[] {
  const rows = flattenCategoriesForPrint(categories);
  const contractYears = Math.max(1, Math.floor(Number(options.contractYears) || 1));
  const lastPageBaseCap =
    contractYears > 1 ? LAST_PAGE_MULTI_YEAR_BODY_MM : LAST_PAGE_BODY_MM;
  const revNotePenalty = options.hasRevisionNote ? 6 : 0;
  const profitBonus = options.showProfit === false ? 5 : 0;
  const lastPageCapMm = Math.max(70, lastPageBaseCap - revNotePenalty + profitBonus);

  if (rows.length === 0) {
    return [{ pageNumber: 1, rows: [], isLastPage: true, usedHeightMm: 0 }];
  }

  const heights = rows.map(estimateRowHeightMm);
  const totalHeightMm = heights.reduce((sum, h) => sum + h, 0);

  // Fast path: everything fits cleanly on a single A4 page with totals + signatures
  if (totalHeightMm <= lastPageCapMm) {
    return [
      {
        pageNumber: 1,
        rows,
        isLastPage: true,
        usedHeightMm: Math.round(totalHeightMm * 10) / 10,
      },
    ];
  }

  // Multi-page packing
  const pages: BoqPrintPage[] = [];
  let cursor = 0;

  while (cursor < rows.length) {
    const remainingHeight = heights.slice(cursor).reduce((sum, h) => sum + h, 0);

    // If remaining rows fit onto the final page (with totals + signatures), place them all there
    if (remainingHeight <= lastPageCapMm) {
      pages.push({
        pageNumber: pages.length + 1,
        rows: rows.slice(cursor),
        isLastPage: true,
        usedHeightMm: Math.round(remainingHeight * 10) / 10,
      });
      return pages;
    }

    // Fill a continuation page up to FULL_PAGE_BODY_MM
    let used = 0;
    let end = cursor;
    while (end < rows.length) {
      const h = heights[end];
      if (end > cursor && used + h > FULL_PAGE_BODY_MM) {
        break;
      }
      used += h;
      end += 1;
    }

    // Avoid orphaning a category header alone at the bottom of a continuation page
    if (
      end > cursor + 1 &&
      end < rows.length &&
      rows[end - 1].kind === 'category' &&
      rows[end].kind === 'item'
    ) {
      end -= 1;
      used -= heights[end];
    }

    // If this continuation page ended up consuming ALL remaining rows, we still need
    // a clean final page or split off the tail if the last page wouldn't fit totals+signatures.
    pages.push({
      pageNumber: pages.length + 1,
      rows: rows.slice(cursor, end),
      isLastPage: false,
      usedHeightMm: Math.round(used * 10) / 10,
    });
    cursor = end;
  }

  // Ensure totals + signatures get a final page even if all item rows just filled the last continuation page
  pages.push({
    pageNumber: pages.length + 1,
    rows: [],
    isLastPage: true,
    usedHeightMm: 0,
  });

  return pages;
}
