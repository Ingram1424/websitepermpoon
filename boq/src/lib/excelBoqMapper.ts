import { ExcelBoqRow, createEmptyExcelRow } from '@/components/ExcelBoqGrid';
import {
  parseBoqRowStyle,
  serializeBoqRowStyle,
  type BoqRowStyle,
} from '@/lib/boqStyleUtils';

export interface MappedBoqItem {
  id?: string;
  itemNo: number;
  description: string;
  specification: string;
  unit: string;
  quantity: number;
  materialPrice: number;
  materialAmount: number;
  laborPrice: number;
  laborAmount: number;
  unitPrice: number;
  amount: number;
  notes: string;
  styleJson?: string | null;
}

export interface MappedCategory {
  name: string;
  styleJson?: string | null;
  items: MappedBoqItem[];
}

function parseNum(val: unknown): number {
  const cleaned = String(val ?? '').replace(/,/g, '').trim();
  const n = Number(cleaned);
  return isNaN(n) ? 0 : n;
}

function stripNumberPrefix(text: string): string {
  return (text || '').replace(/^\d+(\.\d+)?[\s.\-:]*/, '').trim();
}

export function formatSubItemWithDash(text: string): string {
  const trimmed = (text || '').trim();
  if (!trimmed || trimmed === '-') return '';
  if (trimmed.startsWith('-')) {
    // Normalize "-foo" -> "- foo" while preserving existing "- foo" or multiline text
    const rest = trimmed.slice(1).replace(/^[ \t]+/, '');
    return rest ? `- ${rest}` : '';
  }
  if (trimmed.startsWith('•')) return trimmed;
  return `- ${trimmed}`;
}

export function stripSubItemDash(text: string): string {
  return (text || '').replace(/^\s*[-•]\s*/, '').trim();
}

function serializeRowStyleFromExcelRow(row: ExcelBoqRow): string | null {
  return serializeBoqRowStyle({
    rowBg: row.rowBg,
    rowText: row.rowText,
    rowKind: row.rowType === 'subitem' ? 'subitem' : undefined,
    cellStyles: row.cellStyles,
  });
}

function rowStyleFieldsFromJson(raw?: string | null): Pick<ExcelBoqRow, 'rowBg' | 'rowText' | 'cellStyles'> {
  const parsed: BoqRowStyle = parseBoqRowStyle(raw);
  const out: Pick<ExcelBoqRow, 'rowBg' | 'rowText' | 'cellStyles'> = {};
  if (parsed.rowBg) out.rowBg = parsed.rowBg;
  if (parsed.rowText) out.rowText = parsed.rowText;
  if (parsed.cellStyles && Object.keys(parsed.cellStyles).length > 0) {
    out.cellStyles = parsed.cellStyles;
  }
  return out;
}

function buildBoqItem(
  itemNo: number,
  description: string,
  row: ExcelBoqRow,
  defaultQty = 1
): MappedBoqItem {
  const q = row.quantity.trim() !== '' ? parseNum(row.quantity) : defaultQty;
  const m = parseNum(row.materialPrice);
  const l = parseNum(row.laborPrice);
  const mAmt = Math.round(q * m * 100) / 100;
  const lAmt = Math.round(q * l * 100) / 100;
  const unitPrice = Math.round((m + l) * 100) / 100;
  const amount = Math.round((mAmt + lAmt) * 100) / 100;

  return {
    itemNo,
    description,
    specification: '',
    unit: row.unit.trim() || 'JOB',
    quantity: q,
    materialPrice: m,
    materialAmount: mAmt,
    laborPrice: l,
    laborAmount: lAmt,
    unitPrice,
    amount,
    notes: (row.notes || '').trim(),
    styleJson: serializeRowStyleFromExcelRow(row),
  };
}

/**
 * Converts spreadsheet rows from ExcelBoqGrid into structured categories/items
 * compatible with the document API and PDF print renderer.
 */
export function excelRowsToCategories(rows: ExcelBoqRow[]): MappedCategory[] {
  const nonEmptyRows = rows.filter(
    (r) =>
      stripSubItemDash(r.description) !== '' ||
      parseNum(r.materialPrice) > 0 ||
      parseNum(r.laborPrice) > 0
  );

  if (nonEmptyRows.length === 0) {
    return [
      {
        name: 'หมวดงานที่ 1',
        items: [
          {
            itemNo: 1,
            description: '',
            specification: '',
            unit: 'JOB',
            quantity: 1,
            materialPrice: 0,
            materialAmount: 0,
            laborPrice: 0,
            laborAmount: 0,
            unitPrice: 0,
            amount: 0,
            notes: '',
          },
        ],
      },
    ];
  }

  const groups: { catRow: ExcelBoqRow | null; subItems: ExcelBoqRow[] }[] = [];

  for (const r of nonEmptyRows) {
    if (r.rowType === 'category') {
      groups.push({ catRow: r, subItems: [] });
    } else {
      if (groups.length === 0) {
        groups.push({ catRow: null, subItems: [r] });
      } else {
        groups[groups.length - 1].subItems.push(r);
      }
    }
  }

  return groups.map((g, gIdx) => {
    const catName = g.catRow
      ? stripSubItemDash(g.catRow.description) || `หมวดงานที่ ${gIdx + 1}`
      : 'รายการงานและอุปกรณ์';
    const catStyleJson = g.catRow ? serializeRowStyleFromExcelRow(g.catRow) : null;

    if (g.subItems.length === 0 && g.catRow) {
      return {
        name: catName,
        styleJson: catStyleJson,
        items: [buildBoqItem(1, catName, g.catRow, 1)],
      };
    }

    const items: MappedBoqItem[] = [];
    if (
      g.catRow &&
      (parseNum(g.catRow.materialPrice) > 0 || parseNum(g.catRow.laborPrice) > 0)
    ) {
      items.push(buildBoqItem(1, catName, g.catRow, 1));
    }

    g.subItems.forEach((sub) => {
      const descText =
        sub.rowType === 'subitem'
          ? stripSubItemDash(sub.description) || sub.description.trim()
          : formatSubItemWithDash(sub.description) || sub.description.trim();
      items.push(buildBoqItem(items.length + 1, descText, sub, 1));
    });

    return {
      name: catName,
      styleJson: catStyleJson,
      items,
    };
  });
}

/**
 * Converts structured categories/items (from DB or templates) into flat rows
 * for editing inside ExcelBoqGrid.
 */
export function categoriesToExcelRows(
  categories: { name: string; styleJson?: string | null; items: Partial<MappedBoqItem>[] }[]
): ExcelBoqRow[] {
  if (!categories || categories.length === 0) {
    return [createEmptyExcelRow('category'), createEmptyExcelRow('item')];
  }

  const rows: ExcelBoqRow[] = [];
  let uid = 0;
  const nextId = () => `mapped_${Date.now()}_${++uid}`;

  for (const cat of categories) {
    const items = cat.items || [];
    const catTitle = (cat.name || '').trim();

    const isSingleItemCategory =
      items.length === 1 &&
      (!items[0].description?.trim() ||
        items[0].description.trim() === catTitle ||
        stripNumberPrefix(catTitle) === stripNumberPrefix(items[0].description));

    if (isSingleItemCategory) {
      const it = items[0];
      const fullDesc = [catTitle || it.description || '', it.specification?.trim() || '']
        .filter(Boolean)
        .join('\n');

      rows.push({
        id: nextId(),
        rowType: 'category',
        description: fullDesc,
        unit: it.unit || '',
        quantity: it.quantity ? String(it.quantity) : '',
        materialPrice: it.materialPrice ? String(it.materialPrice) : '',
        laborPrice: it.laborPrice ? String(it.laborPrice) : '',
        notes: it.notes || '',
        ...rowStyleFieldsFromJson(cat.styleJson || it.styleJson),
      });
    } else {
      const firstIsSelfHeader =
        items.length > 0 &&
        Boolean(catTitle) &&
        items[0].description?.trim() === catTitle;

      const headerIt = firstIsSelfHeader ? items[0] : null;

      rows.push({
        id: nextId(),
        rowType: 'category',
        description: catTitle,
        unit: headerIt?.unit || '',
        quantity: headerIt?.quantity ? String(headerIt.quantity) : '',
        materialPrice: headerIt?.materialPrice ? String(headerIt.materialPrice) : '',
        laborPrice: headerIt?.laborPrice ? String(headerIt.laborPrice) : '',
        notes: headerIt?.notes || '',
        ...rowStyleFieldsFromJson(cat.styleJson || headerIt?.styleJson),
      });

      const subItemsList = firstIsSelfHeader ? items.slice(1) : items;
      for (const it of subItemsList) {
        const fullDesc = [it.description?.trim() || '', it.specification?.trim() || '']
          .filter(Boolean)
          .join('\n');
        const isSubItem = parseBoqRowStyle(it.styleJson).rowKind === 'subitem';

        rows.push({
          id: nextId(),
          rowType: isSubItem ? 'subitem' : 'item',
          description: isSubItem
            ? stripSubItemDash(fullDesc)
            : formatSubItemWithDash(fullDesc) || '- ',
          unit: it.unit || 'JOB',
          quantity: it.quantity ? String(it.quantity) : '1',
          materialPrice: it.materialPrice ? String(it.materialPrice) : '',
          laborPrice: it.laborPrice ? String(it.laborPrice) : '',
          notes: it.notes || '',
          ...rowStyleFieldsFromJson(it.styleJson),
        });
      }
    }
  }

  return rows.length > 0
    ? rows
    : [createEmptyExcelRow('category'), createEmptyExcelRow('item')];
}
