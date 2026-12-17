/**
 * Zero-dependency .xlsx reader & smart Thai BOQ/Quotation parser.
 * Parses ZIP entries using browser DecompressionStream('deflate-raw') (or Node zlib fallback)
 * and reads xl/sharedStrings.xml + first worksheet XML without external npm packages.
 */

import type { ImportedBoqItem } from '@/components/ExcelImportModal';

export interface ParsedXlsxCategory {
  name: string;
  items: ImportedBoqItem[];
}

export interface ParsedXlsxMetadata {
  title?: string;
  customerName?: string;
  customerAddress?: string;
  workingLocation?: string;
  attnName?: string;
  preparedBy?: string;
  contactPhone?: string;
  notes?: string;
  paymentTerms?: string;
  contractYears?: number;
}

export interface ParsedXlsxResult {
  sheetName: string;
  rawRowCount: number;
  items: ImportedBoqItem[];
  categories: ParsedXlsxCategory[];
  metadata: ParsedXlsxMetadata;
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Za-z]/g, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  // Node.js fallback for unit testing without DOM DecompressionStream
  const nodeZlib = await import('zlib');
  return new Uint8Array(nodeZlib.inflateRawSync(Buffer.from(compressed)));
}

async function unzipXlsxEntries(buffer: ArrayBuffer): Promise<Record<string, string>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  const files: Record<string, string> = {};

  // Locate End of Central Directory (PK\x05\x06) from the tail
  let eocdOffset = -1;
  const minStart = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minStart; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('ไม่ใช่ไฟล์ .xlsx ที่ถูกต้อง (ไม่พบโครงสร้าง ZIP)');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOff = view.getUint32(ptr + 42, true);
    const entryName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const isXmlEntry = entryName.endsWith('.xml') || entryName.endsWith('.rels');
    if (!isXmlEntry || localHeaderOff + 30 > bytes.length) continue;

    const lNameLen = view.getUint16(localHeaderOff + 26, true);
    const lExtraLen = view.getUint16(localHeaderOff + 28, true);
    const dataStart = localHeaderOff + 30 + lNameLen + lExtraLen;
    const compSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      files[entryName] = decoder.decode(compSlice);
    } else if (method === 8) {
      const plain = await inflateRawBytes(compSlice);
      files[entryName] = decoder.decode(plain);
    }
  }

  return files;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siMatches = xml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) || [];
  for (const si of siMatches) {
    // Strip phonetic runs <rPh>...</rPh> so Japanese/Thai metadata never pollutes display text
    const cleaned = si.replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, '');
    const tMatches = cleaned.match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) || [];
    const combined = tMatches
      .map((t) => decodeXmlEntities(t.replace(/^<t\b[^>]*>/, '').replace(/<\/t>$/, '')))
      .join('');
    strings.push(combined);
  }
  return strings;
}

function extractSheetGrid(sheetXml: string, sharedStrings: string[]): string[][] {
  const rowMap = new Map<number, string[]>();
  let maxRow = 0;

  const rowBlocks = sheetXml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) || [];
  for (const rowBlock of rowBlocks) {
    const rAttr = rowBlock.match(/\br="(\d+)"/);
    const rowIdx = rAttr ? Math.max(0, Number(rAttr[1]) - 1) : maxRow;
    maxRow = Math.max(maxRow, rowIdx);

    const rowCells = rowMap.get(rowIdx) || [];
    const cellBlocks = rowBlock.match(/<c\b[^>/]*(?:\/>|>[\s\S]*?<\/c>)/g) || [];

    for (const cell of cellBlocks) {
      const refMatch = cell.match(/\br="([A-Za-z]+\d+)"/);
      if (!refMatch) continue;
      const colIdx = colRefToIndex(refMatch[1]);
      if (colIdx > 30) continue; // Ignore far-right scratch columns beyond AD

      const typeMatch = cell.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : 'n';

      let val = '';
      if (cellType === 'inlineStr') {
        const tMatches = cell.match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) || [];
        val = tMatches
          .map((t) => decodeXmlEntities(t.replace(/^<t\b[^>]*>/, '').replace(/<\/t>$/, '')))
          .join('');
      } else {
        const vMatch = cell.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1].trim()) : '';
        if (cellType === 's') {
          const sIdx = Number(rawV);
          val = Number.isFinite(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : '';
        } else {
          val = rawV;
        }
      }

      if (val !== '') {
        rowCells[colIdx] = val;
      }
    }
    rowMap.set(rowIdx, rowCells);
  }

  const grid: string[][] = [];
  for (let r = 0; r <= maxRow; r++) {
    grid.push(rowMap.get(r) || []);
  }
  return grid;
}

function cleanNum(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[,฿\s]/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}

export async function parseXlsxFile(buffer: ArrayBuffer): Promise<ParsedXlsxResult> {
  const files = await unzipXlsxEntries(buffer);
  const sharedStrings = parseSharedStrings(files['xl/sharedStrings.xml']);

  // Pick first visible worksheet name/path
  let sheetName = 'Sheet1';
  const wbXml = files['xl/workbook.xml'];
  if (wbXml) {
    const firstSheet = wbXml.match(/<sheet\b[^>]*name="([^"]+)"/);
    if (firstSheet) sheetName = decodeXmlEntities(firstSheet[1]);
  }
  const sheetPath =
    files['xl/worksheets/sheet1.xml']
      ? 'xl/worksheets/sheet1.xml'
      : Object.keys(files).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)) || '';

  if (!sheetPath || !files[sheetPath]) {
    throw new Error('ไม่พบข้อมูล Worksheet ในไฟล์ .xlsx นี้');
  }

  const grid = extractSheetGrid(files[sheetPath], sharedStrings);

  // Extract metadata from top rows if matching Permpoon quotation format
  const metadata: ParsedXlsxMetadata = {};
  for (let r = 0; r < Math.min(20, grid.length); r++) {
    const row = grid[r] || [];
    const colA = (row[0] || '').trim();
    const colB = (row[1] || '').trim();
    const colI = (row[8] || '').trim();
    const colJ = (row[9] || '').trim();
    const colK = (row[10] || '').trim();

    if (/^เรียน/.test(colA) && colB) metadata.attnName = colB;
    else if (/^ลูกค้า/.test(colA) && colB) metadata.customerName = colB;
    else if (/^ที่อยู่/.test(colA) && colB) metadata.customerAddress = colB;
    else if (/^ชื่องาน/.test(colA) && colB) metadata.title = colB;
    else if (/^สถานที่/.test(colA) && colB) metadata.workingLocation = colB;

    if (/ผู้เสนอราคา/.test(colI) && (colK || colJ)) {
      metadata.preparedBy = (colK || colJ).trim();
    } else if (/^โทร/.test(colI) && (colJ || colK)) {
      metadata.contactPhone = (colJ || colK).trim();
    }
  }

  // Locate BOQ table header row (looks for รายการ + หน่วย/จำนวน)
  let headerRowIdx = -1;
  let isPermpoonLayout = false;
  for (let r = 0; r < Math.min(30, grid.length); r++) {
    const joined = (grid[r] || []).join(' ').toLowerCase();
    if (joined.includes('รายการ') && (joined.includes('หน่วย') || joined.includes('จำนวน') || joined.includes('material'))) {
      headerRowIdx = r;
      isPermpoonLayout =
        joined.includes('material charge') ||
        joined.includes('labour charge') ||
        (grid[r]?.[6] || '').includes('หน่วย');
      break;
    }
  }

  const categories: ParsedXlsxCategory[] = [];
  const allItems: ImportedBoqItem[] = [];

  if (isPermpoonLayout && headerRowIdx !== -1) {
    // Permpoon Excel layout:
    // Col 0 (A): Item No, Col 1 (B): Description, Col 6 (G): Unit, Col 7 (H): Qty,
    // Col 8 (I): Mat Price, Col 10 (K): Lab Price
    // Skip R14 (Qty/Price sub-header) if present
    let startRow = headerRowIdx + 1;
    if ((grid[startRow] || []).join(' ').toLowerCase().includes('qty')) {
      startRow++;
    }

    let currentCategory: ParsedXlsxCategory | null = null;
    const noteLines: string[] = [];
    const termLines: string[] = [];
    let collectingTerms = false;

    for (let r = startRow; r < grid.length; r++) {
      const row = grid[r] || [];
      const colA = (row[0] || '').trim();
      const colB = (row[1] || '').trim();
      const colG = (row[6] || '').trim();
      const colH = (row[7] || '').trim();
      const colI = (row[8] || '').trim();
      const colJ = (row[9] || '').trim();
      const colK = (row[10] || '').trim();
      const colL = (row[11] || '').trim();
      const colM = (row[12] || '').trim();

      if (colA.includes('สรุปหมวดค่าแรงงานและอุปกรณ์')) {
        // Parse footer notes/terms + optional multi-year summary starting below summary row
        for (let f = r + 1; f < grid.length; f++) {
          const fa = (grid[f]?.[0] || '').trim();
          const fi = (grid[f]?.[8] || grid[f]?.[7] || grid[f]?.[9] || '').trim();
          const joinedFooter = (grid[f] || []).join(' ');
          const multiYearMatch = joinedFooter.match(/รวมเงิน\s*(\d+)\s*ปี/);
          if (multiYearMatch) {
            const yrs = Number(multiYearMatch[1]);
            if (yrs >= 1 && yrs <= 99) metadata.contractYears = yrs;
          }
          if (!fa) continue;
          if (fa.startsWith('ยืนยันการสั่งซื้อ')) break;
          if (/^(รวมราคา|รวมเงิน|รวมยอดเงินทั้งหมด|ภาษีมูลค่าเพิ่ม|ราคารวมทั้งหมด|ค่าใช้จ่ายทั้งหมด|ค่าดำเนินการ)/.test(fa)) continue;
          if (/^(รวมราคา|รวมเงิน)/.test(fi)) continue;
          if (fa.startsWith('หมายเหตุ')) {
            noteLines.push(fa.replace(/^หมายเหตุ\s*:?\s*/, '').trim());
            collectingTerms = false;
          } else if (fa.startsWith('เงื่อนไขในการชำระเงิน')) {
            collectingTerms = true;
          } else if (collectingTerms) {
            termLines.push(fa);
          }
        }
        break;
      }

      if (!colA && !colB && !colG && !colH) continue;

      const qtyVal = cleanNum(colH);
      const mpVal = cleanNum(colI);
      const lpVal = cleanNum(colK);
      const explicitMAmt = cleanNum(colJ);
      const explicitLAmt = cleanNum(colL);
      const explicitTotal = cleanNum(colM);
      const hasNumericRow = Boolean(colG || colH || mpVal > 0 || lpVal > 0 || explicitTotal > 0);
      const isNumberedCategory = /^\d+\.?$/.test(colA);

      if (isNumberedCategory && colB) {
        const q = qtyVal || (hasNumericRow ? 1 : 0);
        const mAmt = explicitMAmt || Math.round(q * mpVal * 100) / 100;
        const lAmt = explicitLAmt || Math.round(q * lpVal * 100) / 100;
        const amt = explicitTotal || Math.round((mAmt + lAmt) * 100) / 100;
        const item: ImportedBoqItem = {
          itemNo: categories.length + 1,
          description: colB,
          specification: '',
          unit: colG || 'JOB',
          quantity: q || 1,
          materialPrice: mpVal,
          materialAmount: mAmt,
          laborPrice: lpVal,
          laborAmount: lAmt,
          unitPrice: mpVal + lpVal,
          amount: amt,
          notes: '',
        };
        currentCategory = { name: colB, items: hasNumericRow ? [item] : [] };
        categories.push(currentCategory);
        if (hasNumericRow) allItems.push(item);
      } else if (colB && !colA && !hasNumericRow && !currentCategory) {
        // Optional document work title header line (e.g. R16 in PP260015) before item #1
        if (!metadata.title) metadata.title = colB;
      } else if (colB) {
        if (!currentCategory) {
          currentCategory = { name: metadata.title || sheetName || 'หมวดงานที่ 1', items: [] };
          categories.push(currentCategory);
        }
        const q = hasNumericRow ? qtyVal || 1 : 0;
        const mAmt = hasNumericRow ? explicitMAmt || Math.round(q * mpVal * 100) / 100 : 0;
        const lAmt = hasNumericRow ? explicitLAmt || Math.round(q * lpVal * 100) / 100 : 0;
        const amt = hasNumericRow ? explicitTotal || Math.round((mAmt + lAmt) * 100) / 100 : 0;
        const item: ImportedBoqItem = {
          itemNo: currentCategory.items.length + 1,
          description: colB,
          specification: '',
          unit: hasNumericRow ? colG || 'JOB' : 'JOB',
          quantity: q,
          materialPrice: mpVal,
          materialAmount: mAmt,
          laborPrice: lpVal,
          laborAmount: lAmt,
          unitPrice: mpVal + lpVal,
          amount: amt,
          notes: '',
        };
        currentCategory.items.push(item);
        allItems.push(item);
      }
    }

    if (noteLines.length > 0) metadata.notes = noteLines.join('\n');
    if (termLines.length > 0) metadata.paymentTerms = termLines.join('\n');
  } else {
    // Generic Excel BOQ table parser (auto-detect columns from header or positional fallback)
    let descCol = 0;
    let specCol = -1;
    let unitCol = -1;
    let qtyCol = -1;
    let matCol = -1;
    let labCol = -1;

    if (headerRowIdx !== -1) {
      const hdr = (grid[headerRowIdx] || []).map((c) => c.toLowerCase());
      hdr.forEach((h, idx) => {
        if (h.includes('รายการ') || h.includes('description')) descCol = idx;
        else if (h.includes('สเปค') || h.includes('spec') || h.includes('รายละเอียด')) specCol = idx;
        else if (h.includes('หน่วย') || h.includes('unit')) unitCol = idx;
        else if (h.includes('จำนวน') || h.includes('qty') || h.includes('ปริมาณ')) qtyCol = idx;
        else if (h.includes('วัสดุ') || h.includes('mat')) matCol = idx;
        else if (h.includes('แรง') || h.includes('lab') || h.includes('ราคา')) labCol = idx;
      });
    } else {
      descCol = 1;
      unitCol = 2;
      qtyCol = 3;
      matCol = 4;
      labCol = 5;
    }

    const startRow = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
    for (let r = startRow; r < grid.length; r++) {
      const row = grid[r] || [];
      const desc = (row[descCol] || row[0] || '').trim();
      if (!desc) continue;
      if (/^(สรุป|รวม|หมายเหตุ)/.test(desc)) {
        const yrMatch = (row || []).join(' ').match(/รวมเงิน\s*(\d+)\s*ปี/);
        if (yrMatch) {
          const yrs = Number(yrMatch[1]);
          if (yrs >= 1 && yrs <= 99) metadata.contractYears = yrs;
        }
        break;
      }

      const qty = qtyCol >= 0 ? cleanNum(row[qtyCol]) || 1 : 1;
      const unit = unitCol >= 0 ? (row[unitCol] || '').trim() || 'JOB' : 'JOB';
      const spec = specCol >= 0 ? (row[specCol] || '').trim() : '';
      const mp = matCol >= 0 ? cleanNum(row[matCol]) : 0;
      const lp = labCol >= 0 ? cleanNum(row[labCol]) : 0;
      const mAmt = Math.round(qty * mp * 100) / 100;
      const lAmt = Math.round(qty * lp * 100) / 100;

      allItems.push({
        itemNo: allItems.length + 1,
        description: desc,
        specification: spec,
        unit,
        quantity: qty,
        materialPrice: mp,
        materialAmount: mAmt,
        laborPrice: lp,
        laborAmount: lAmt,
        unitPrice: mp + lp,
        amount: Math.round((mAmt + lAmt) * 100) / 100,
        notes: '',
      });
    }

    if (allItems.length > 0) {
      categories.push({ name: metadata.title || sheetName || 'หมวดงานจาก Excel', items: allItems });
    }
  }

  return {
    sheetName,
    rawRowCount: grid.length,
    items: allItems,
    categories,
    metadata,
  };
}
