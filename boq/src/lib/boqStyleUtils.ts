export type BoqColKey =
  | 'items'
  | 'description'
  | 'unit'
  | 'quantity'
  | 'materialPrice'
  | 'materialAmount'
  | 'laborPrice'
  | 'laborAmount'
  | 'total';

export const BOQ_COL_KEYS: readonly BoqColKey[] = [
  'items',
  'description',
  'unit',
  'quantity',
  'materialPrice',
  'materialAmount',
  'laborPrice',
  'laborAmount',
  'total',
] as const;

export interface BoqCellStyle {
  bg?: string;
  text?: string;
}

export interface BoqRowStyle {
  rowBg?: string;
  rowText?: string;
  rowKind?: 'subitem';
  cellStyles?: Partial<Record<BoqColKey, BoqCellStyle>>;
}

export interface BoqTableStyle {
  headerBg?: string;
  headerText?: string;
}

export const EXCEL_FILL_SWATCHES = [
  '#FFF2CC',
  '#FFFF00',
  '#E2EFDA',
  '#C6E0B4',
  '#DDEBF7',
  '#BDD7EE',
  '#FCE4D6',
  '#F8CBAD',
  '#FCE4EC',
  '#EAD1DC',
  '#EDEDED',
  '#D9D9D9',
] as const;

export const EXCEL_TEXT_SWATCHES = [
  '#000000',
  '#C00000',
  '#FF0000',
  '#E36C09',
  '#008000',
  '#0070C0',
  '#002060',
  '#7030A0',
  '#595959',
  '#FFFFFF',
] as const;

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function sanitizeHexColor(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return undefined;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

function cleanRowStyle(input: unknown): BoqRowStyle {
  if (!input || typeof input !== 'object') return {};
  const obj = input as Record<string, unknown>;
  const result: BoqRowStyle = {};

  const rowBg = sanitizeHexColor(obj.rowBg);
  const rowText = sanitizeHexColor(obj.rowText);
  if (rowBg) result.rowBg = rowBg;
  if (rowText) result.rowText = rowText;
  if (obj.rowKind === 'subitem') result.rowKind = 'subitem';

  if (obj.cellStyles && typeof obj.cellStyles === 'object') {
    const rawCells = obj.cellStyles as Record<string, unknown>;
    const cleanedCells: Partial<Record<BoqColKey, BoqCellStyle>> = {};
    for (const colKey of BOQ_COL_KEYS) {
      const cell = rawCells[colKey];
      if (!cell || typeof cell !== 'object') continue;
      const cellObj = cell as Record<string, unknown>;
      const bg = sanitizeHexColor(cellObj.bg);
      const text = sanitizeHexColor(cellObj.text);
      if (bg || text) {
        cleanedCells[colKey] = {
          ...(bg ? { bg } : {}),
          ...(text ? { text } : {}),
        };
      }
    }
    if (Object.keys(cleanedCells).length > 0) {
      result.cellStyles = cleanedCells;
    }
  }

  return result;
}

export function parseBoqRowStyle(raw?: string | BoqRowStyle | null): BoqRowStyle {
  if (!raw) return {};
  if (typeof raw === 'object') return cleanRowStyle(raw);
  const trimmed = raw.trim();
  if (!trimmed) return {};
  try {
    return cleanRowStyle(JSON.parse(trimmed));
  } catch {
    return {};
  }
}

export function serializeBoqRowStyle(style?: BoqRowStyle | null): string | null {
  const cleaned = cleanRowStyle(style);
  const hasCellStyles = cleaned.cellStyles && Object.keys(cleaned.cellStyles).length > 0;
  if (!cleaned.rowBg && !cleaned.rowText && !cleaned.rowKind && !hasCellStyles) return null;
  return JSON.stringify(cleaned);
}

function cleanTableStyle(input: unknown): BoqTableStyle {
  if (!input || typeof input !== 'object') return {};
  const obj = input as Record<string, unknown>;
  const result: BoqTableStyle = {};
  const headerBg = sanitizeHexColor(obj.headerBg);
  const headerText = sanitizeHexColor(obj.headerText);
  if (headerBg) result.headerBg = headerBg;
  if (headerText) result.headerText = headerText;
  return result;
}

export function parseBoqTableStyle(raw?: string | BoqTableStyle | null): BoqTableStyle {
  if (!raw) return {};
  if (typeof raw === 'object') return cleanTableStyle(raw);
  const trimmed = raw.trim();
  if (!trimmed) return {};
  try {
    return cleanTableStyle(JSON.parse(trimmed));
  } catch {
    return {};
  }
}

export function serializeBoqTableStyle(style?: BoqTableStyle | null): string | null {
  const cleaned = cleanTableStyle(style);
  if (!cleaned.headerBg && !cleaned.headerText) return null;
  return JSON.stringify(cleaned);
}

export function resolveCellStyle(
  style: BoqRowStyle | undefined,
  colKey: BoqColKey
): { backgroundColor?: string; color?: string } {
  if (!style) return {};
  const cell = style.cellStyles?.[colKey];
  const backgroundColor = sanitizeHexColor(cell?.bg) || sanitizeHexColor(style.rowBg);
  const color = sanitizeHexColor(cell?.text) || sanitizeHexColor(style.rowText);
  const out: { backgroundColor?: string; color?: string } = {};
  if (backgroundColor) out.backgroundColor = backgroundColor;
  if (color) out.color = color;
  return out;
}
