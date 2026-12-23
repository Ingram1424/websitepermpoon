/**
 * Utility functions for managing multiple site photos, grouped photo sections,
 * visual A4 Photo Page Board (v3), per-page photo count, explicit page placement,
 * inline captions, and annotated images.
 * Fully backwards compatible with legacy single URL strings, flat JSON arrays, v1 sections, and v2 configs.
 */

export const ALLOWED_PHOTOS_PER_PAGE = [1, 2, 3, 4, 6, 8] as const;
export const BOARD_PHOTOS_PER_PAGE = [1, 2, 3, 4, 6] as const;

export interface SitePhotoItem {
  url: string;
  caption?: string;
  pageNumber?: number; // 1-indexed explicit page assignment; undefined = auto
  originalUrl?: string; // clean original URL before drawing/annotations
}

export interface SitePhotoSection {
  title: string;
  photos: SitePhotoItem[];
}

export interface SitePhotoBoardPage {
  id: string;
  title: string;
  perPage: number; // allowed: 1, 2, 3, 4, 6, 8
  photos: SitePhotoItem[];
}

export interface SitePhotoConfig {
  photosPerPage: number; // default fallback for auto pagination (default 4)
  sections: SitePhotoSection[];
  pages?: SitePhotoBoardPage[]; // v3 per-page A4 board layout
}

export interface PhotoPrintPage {
  pageNumber: number;
  perPage: number;
  sections: SitePhotoSection[];
  totalPhotos: number;
}

export function normalizePhotosPerPage(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 4;
  const rounded = Math.round(num);
  if ((ALLOWED_PHOTOS_PER_PAGE as readonly number[]).includes(rounded)) {
    return rounded;
  }
  let best = 4;
  let bestDiff = Infinity;
  for (const allowed of ALLOWED_PHOTOS_PER_PAGE) {
    const diff = Math.abs(allowed - rounded);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = allowed;
    }
  }
  return best;
}

function makeBoardPageId(idx: number): string {
  return `page_${idx + 1}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizePhotoItem(raw: unknown): SitePhotoItem | null {
  if (typeof raw === 'string') {
    const url = raw.trim();
    return url ? { url } : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const url = typeof obj.url === 'string' ? obj.url.trim() : '';
  if (!url) return null;

  const item: SitePhotoItem = { url };
  if (typeof obj.caption === 'string') {
    const trimmedCaption = obj.caption.trim();
    if (trimmedCaption) item.caption = trimmedCaption;
  }
  if (obj.pageNumber !== undefined && obj.pageNumber !== null && obj.pageNumber !== '') {
    const pn = Math.floor(Number(obj.pageNumber));
    if (Number.isFinite(pn) && pn >= 1 && pn <= 99) {
      item.pageNumber = pn;
    }
  }
  if (typeof obj.originalUrl === 'string') {
    const trimmedOrig = obj.originalUrl.trim();
    if (trimmedOrig) item.originalUrl = trimmedOrig;
  }
  return item;
}

function normalizeSectionList(rawSections: unknown): SitePhotoSection[] {
  if (!Array.isArray(rawSections)) return [];
  return rawSections
    .map((sec) => {
      if (!sec || typeof sec !== 'object') return null;
      const obj = sec as Record<string, unknown>;
      const title = typeof obj.title === 'string' ? obj.title.trim() : '';
      const photos = Array.isArray(obj.photos)
        ? obj.photos
            .map(normalizePhotoItem)
            .filter((p): p is SitePhotoItem => p !== null)
        : [];
      return { title, photos };
    })
    .filter(
      (sec): sec is SitePhotoSection =>
        sec !== null && (sec.photos.length > 0 || sec.title.length > 0)
    );
}

function normalizeBoardPages(rawPages: unknown, fallbackPerPage: number): SitePhotoBoardPage[] {
  if (!Array.isArray(rawPages)) return [];
  return rawPages
    .map((pg, idx) => {
      if (!pg || typeof pg !== 'object') return null;
      const obj = pg as Record<string, unknown>;
      const id =
        typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `page_${idx + 1}`;
      const title = typeof obj.title === 'string' ? obj.title.trim() : '';
      const perPage = normalizePhotosPerPage(obj.perPage ?? fallbackPerPage);
      const photos = Array.isArray(obj.photos)
        ? obj.photos
            .map(normalizePhotoItem)
            .filter((p): p is SitePhotoItem => p !== null)
        : [];
      return { id, title, perPage, photos };
    })
    .filter((pg): pg is SitePhotoBoardPage => pg !== null);
}

export function boardPagesToConfig(
  pages: SitePhotoBoardPage[],
  defaultPerPage?: number
): SitePhotoConfig {
  const cleanedPages: SitePhotoBoardPage[] = pages.map((pg, idx) => ({
    id: pg.id || makeBoardPageId(idx),
    title: (pg.title || '').trim(),
    perPage: normalizePhotosPerPage(pg.perPage),
    photos: (pg.photos || [])
      .map(normalizePhotoItem)
      .filter((p): p is SitePhotoItem => p !== null)
      .map((p) => ({ ...p, pageNumber: idx + 1 })),
  }));

  const sections: SitePhotoSection[] = cleanedPages
    .filter((pg) => pg.photos.length > 0 || pg.title.length > 0)
    .map((pg) => ({
      title: pg.title,
      photos: pg.photos,
    }));

  const fallback = normalizePhotosPerPage(
    defaultPerPage ?? cleanedPages[0]?.perPage ?? 4
  );

  return {
    photosPerPage: fallback,
    sections,
    pages: cleanedPages,
  };
}

export function configToBoardPages(config: SitePhotoConfig): SitePhotoBoardPage[] {
  if (Array.isArray(config.pages) && config.pages.length > 0) {
    return config.pages.map((pg, idx) => ({
      id: pg.id || `page_${idx + 1}`,
      title: pg.title || '',
      perPage: normalizePhotosPerPage(pg.perPage),
      photos: (pg.photos || []).map((p) => ({ ...p })),
    }));
  }

  const fallbackPerPage = normalizePhotosPerPage(config.photosPerPage);
  const printPages = paginatePhotoSections(config.sections || [], fallbackPerPage);
  if (printPages.length === 0) {
    return [{ id: 'page_1', title: '', perPage: fallbackPerPage, photos: [] }];
  }

  return printPages.map((pp, idx) => {
    const titles = pp.sections.map((s) => s.title.trim()).filter(Boolean);
    const title = titles.length === 1 ? titles[0] : titles.join(' / ');
    const photos = pp.sections.flatMap((s) =>
      s.photos.map((p) => ({ ...p, pageNumber: idx + 1 }))
    );
    return {
      id: `page_${idx + 1}`,
      title,
      perPage: fallbackPerPage,
      photos,
    };
  });
}

export function autoDistributeBoardPages(
  pages: SitePhotoBoardPage[],
  perPage: number
): SitePhotoBoardPage[] {
  const limit = normalizePhotosPerPage(perPage);
  const allPhotos: SitePhotoItem[] = pages.flatMap((pg) =>
    (pg.photos || []).map((p) => ({ ...p }))
  );

  if (allPhotos.length === 0) {
    return [{ id: pages[0]?.id || 'page_1', title: pages[0]?.title || '', perPage: limit, photos: [] }];
  }

  const result: SitePhotoBoardPage[] = [];
  for (let i = 0; i < allPhotos.length; i += limit) {
    const pageIdx = result.length;
    const slice = allPhotos
      .slice(i, i + limit)
      .map((p) => ({ ...p, pageNumber: pageIdx + 1 }));
    result.push({
      id: `page_${pageIdx + 1}`,
      title: '',
      perPage: limit,
      photos: slice,
    });
  }
  return result;
}

export function parseSitePhotoConfig(raw?: string | null): SitePhotoConfig {
  const empty: SitePhotoConfig = { photosPerPage: 4, sections: [] };
  if (!raw) return empty;
  const trimmed = raw.trim();
  if (!trimmed) return empty;

  if (
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('{') && trimmed.endsWith('}'))
  ) {
    try {
      const parsed = JSON.parse(trimmed);

      // v3 board format: { version: 3, photosPerPage, pages: [...], sections?: [...] }
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        Array.isArray((parsed as { pages?: unknown }).pages)
      ) {
        const obj = parsed as {
          photosPerPage?: unknown;
          pages: unknown;
          sections?: unknown;
        };
        const photosPerPage = normalizePhotosPerPage(obj.photosPerPage);
        const pages = normalizeBoardPages(obj.pages, photosPerPage);
        const sections =
          Array.isArray(obj.sections) && obj.sections.length > 0
            ? normalizeSectionList(obj.sections)
            : pages
                .filter((pg) => pg.photos.length > 0 || pg.title.length > 0)
                .map((pg) => ({ title: pg.title, photos: pg.photos }));
        return {
          photosPerPage,
          sections,
          pages,
        };
      }

      // v2 object format: { version: 2, photosPerPage, sections: [...] }
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        Array.isArray((parsed as { sections?: unknown }).sections)
      ) {
        const obj = parsed as { photosPerPage?: unknown; sections: unknown };
        return {
          photosPerPage: normalizePhotosPerPage(obj.photosPerPage),
          sections: normalizeSectionList(obj.sections),
        };
      }

      if (Array.isArray(parsed)) {
        // Legacy grouped section objects: [{ title, photos }]
        if (
          parsed.some(
            (item) =>
              item &&
              typeof item === 'object' &&
              Array.isArray((item as { photos?: unknown }).photos)
          )
        ) {
          return {
            photosPerPage: 4,
            sections: normalizeSectionList(parsed),
          };
        }

        // Legacy flat array of URLs or { url } objects
        const flat = parsed
          .map(normalizePhotoItem)
          .filter((p): p is SitePhotoItem => p !== null);
        return {
          photosPerPage: 4,
          sections: flat.length > 0 ? [{ title: '', photos: flat }] : [],
        };
      }

      // Single object { url }
      const single = normalizePhotoItem(parsed);
      if (single) {
        return {
          photosPerPage: 4,
          sections: [{ title: '', photos: [single] }],
        };
      }
    } catch {
      // fallback to comma/plain
    }
  }

  if (trimmed.includes(',')) {
    const flat = trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((url) => ({ url }));
    return {
      photosPerPage: 4,
      sections: flat.length > 0 ? [{ title: '', photos: flat }] : [],
    };
  }

  return {
    photosPerPage: 4,
    sections: [{ title: '', photos: [{ url: trimmed }] }],
  };
}

export function parseSitePhotoSections(raw?: string | null): SitePhotoSection[] {
  return parseSitePhotoConfig(raw).sections;
}

export function parseSitePhotos(raw?: string | null): string[] {
  const cfg = parseSitePhotoConfig(raw);
  if (Array.isArray(cfg.pages) && cfg.pages.length > 0) {
    return cfg.pages.flatMap((pg) => pg.photos.map((p) => p.url));
  }
  return cfg.sections.flatMap((sec) => sec.photos.map((p) => p.url));
}

export function serializeSitePhotoConfig(config: SitePhotoConfig): string | null {
  const photosPerPage = normalizePhotosPerPage(config.photosPerPage);

  // If v3 pages array is provided, serialize as version 3 (preserving independent per-page layouts)
  if (Array.isArray(config.pages)) {
    const cleanedPages = config.pages
      .map((pg, idx) => ({
        id: (pg.id || `page_${idx + 1}`).trim(),
        title: (pg.title || '').trim(),
        perPage: normalizePhotosPerPage(pg.perPage),
        photos: (pg.photos || [])
          .map(normalizePhotoItem)
          .filter((p): p is SitePhotoItem => p !== null)
          .map((p) => ({ ...p, pageNumber: idx + 1 })),
      }))
      .filter((pg) => pg.photos.length > 0 || pg.title.length > 0);

    if (cleanedPages.length === 0) return null;

    const syncedSections = cleanedPages.map((pg) => ({
      title: pg.title,
      photos: pg.photos,
    }));

    return JSON.stringify({
      version: 3,
      photosPerPage,
      pages: cleanedPages,
      sections: syncedSections,
    });
  }

  const cleaned = (config.sections || [])
    .map((sec) => ({
      title: (sec.title || '').trim(),
      photos: (sec.photos || [])
        .map(normalizePhotoItem)
        .filter((p): p is SitePhotoItem => p !== null),
    }))
    .filter((sec) => sec.photos.length > 0 || sec.title.length > 0);

  if (cleaned.length === 0) return null;

  return JSON.stringify({
    version: 2,
    photosPerPage,
    sections: cleaned,
  });
}

export function serializeSitePhotoSections(
  sections: SitePhotoSection[],
  photosPerPage = 4
): string | null {
  return serializeSitePhotoConfig({ photosPerPage, sections });
}

interface IndexedEntry {
  sectionTitle: string;
  photo: SitePhotoItem;
}

function groupEntriesIntoSections(entries: IndexedEntry[]): SitePhotoSection[] {
  const sections: SitePhotoSection[] = [];
  for (const entry of entries) {
    const prev = sections[sections.length - 1];
    if (prev && prev.title === entry.sectionTitle) {
      prev.photos.push(entry.photo);
    } else {
      sections.push({
        title: entry.sectionTitle,
        photos: [entry.photo],
      });
    }
  }
  return sections;
}

/**
 * Splits grouped photo sections into print pages respecting `perPage` (default 4)
 * and any explicit per-photo `pageNumber` assignments.
 */
export function paginatePhotoSections(
  sections: SitePhotoSection[],
  perPage = 4
): PhotoPrintPage[] {
  const limit = normalizePhotosPerPage(perPage);
  const nonEmpty = sections.filter((s) => s.photos.length > 0);
  if (nonEmpty.length === 0) return [];

  const hasExplicitPage = nonEmpty.some((sec) =>
    sec.photos.some((p) => typeof p.pageNumber === 'number' && p.pageNumber >= 1)
  );

  if (!hasExplicitPage) {
    const pages: PhotoPrintPage[] = [];
    let curSections: SitePhotoSection[] = [];
    let curCount = 0;

    const flushPage = () => {
      if (curCount > 0) {
        pages.push({
          pageNumber: pages.length + 1,
          perPage: limit,
          sections: curSections,
          totalPhotos: curCount,
        });
        curSections = [];
        curCount = 0;
      }
    };

    for (const sec of nonEmpty) {
      let offset = 0;
      let isContinuation = false;

      while (offset < sec.photos.length) {
        const spaceLeft = limit - curCount;
        if (limit >= 3 && spaceLeft < 2 && curCount > 0 && sec.photos.length >= 2) {
          flushPage();
        }
        const take = Math.min(limit - curCount, sec.photos.length - offset);
        const chunk = sec.photos.slice(offset, offset + take);
        const heading = sec.title
          ? isContinuation
            ? `${sec.title} (ต่อ)`
            : sec.title
          : '';
        curSections.push({ title: heading, photos: chunk });
        curCount += chunk.length;
        offset += take;
        isContinuation = true;

        if (curCount >= limit) {
          flushPage();
        }
      }
    }

    flushPage();
    return pages;
  }

  const pinnedByPage = new Map<number, IndexedEntry[]>();
  const autoQueue: IndexedEntry[] = [];
  let maxPinnedPage = 0;

  for (const sec of nonEmpty) {
    for (const photo of sec.photos) {
      const entry: IndexedEntry = { sectionTitle: sec.title || '', photo };
      if (typeof photo.pageNumber === 'number' && photo.pageNumber >= 1) {
        const pn = Math.floor(photo.pageNumber);
        if (pn > maxPinnedPage) maxPinnedPage = pn;
        const bucket = pinnedByPage.get(pn) || [];
        bucket.push(entry);
        pinnedByPage.set(pn, bucket);
      } else {
        autoQueue.push(entry);
      }
    }
  }

  const pages: PhotoPrintPage[] = [];
  let pageNum = 1;
  while (pageNum <= maxPinnedPage || autoQueue.length > 0) {
    const pinned = pinnedByPage.get(pageNum) || [];
    const fillCount = Math.max(0, limit - pinned.length);
    const autoFill = fillCount > 0 ? autoQueue.splice(0, fillCount) : [];
    const combined = [...pinned, ...autoFill];

    if (combined.length > 0) {
      pages.push({
        pageNumber: pageNum,
        perPage: limit,
        sections: groupEntriesIntoSections(combined),
        totalPhotos: combined.length,
      });
    }
    pageNum++;
    if (pageNum > 200) break;
  }

  return pages;
}

/**
 * Returns print pages respecting v3 per-page A4 board layouts when present,
 * otherwise falling back cleanly to `paginatePhotoSections`.
 */
export function paginatePhotoConfig(config: SitePhotoConfig): PhotoPrintPage[] {
  if (Array.isArray(config.pages) && config.pages.length > 0) {
    const result: PhotoPrintPage[] = [];
    config.pages.forEach((pg, idx) => {
      if (!pg.photos || pg.photos.length === 0) return;
      result.push({
        pageNumber: idx + 1,
        perPage: normalizePhotosPerPage(pg.perPage),
        sections: [{ title: (pg.title || '').trim(), photos: pg.photos }],
        totalPhotos: pg.photos.length,
      });
    });
    return result;
  }
  return paginatePhotoSections(config.sections || [], config.photosPerPage);
}

/**
 * Computes which printed page each photo lands on automatically,
 * keyed by `${secIdx}:${photoIdx}` so editors can display "อัตโนมัติ (หน้า X)".
 */
export function computeAutoPageMap(
  sections: SitePhotoSection[],
  perPage = 4
): Map<string, number> {
  const limit = normalizePhotosPerPage(perPage);
  const map = new Map<string, number>();

  const pinnedCountByPage = new Map<number, number>();
  let maxPinnedPage = 0;
  const autoKeys: string[] = [];

  sections.forEach((sec, secIdx) => {
    sec.photos.forEach((photo, photoIdx) => {
      const key = `${secIdx}:${photoIdx}`;
      if (typeof photo.pageNumber === 'number' && photo.pageNumber >= 1) {
        const pn = Math.floor(photo.pageNumber);
        map.set(key, pn);
        pinnedCountByPage.set(pn, (pinnedCountByPage.get(pn) || 0) + 1);
        if (pn > maxPinnedPage) maxPinnedPage = pn;
      } else {
        autoKeys.push(key);
      }
    });
  });

  if (maxPinnedPage === 0) {
    let curCount = 0;
    let curPage = 1;
    sections.forEach((sec, secIdx) => {
      if (sec.photos.length === 0) return;
      sec.photos.forEach((_, photoIdx) => {
        if (photoIdx === 0 && limit >= 3 && limit - curCount < 2 && curCount > 0 && sec.photos.length >= 2) {
          curPage++;
          curCount = 0;
        }
        if (curCount >= limit) {
          curPage++;
          curCount = 0;
        }
        map.set(`${secIdx}:${photoIdx}`, curPage);
        curCount++;
      });
    });
    return map;
  }

  let pageNum = 1;
  let queueIdx = 0;
  while (queueIdx < autoKeys.length) {
    const pinnedCount = pinnedCountByPage.get(pageNum) || 0;
    const fillCount = Math.max(0, limit - pinnedCount);
    for (let i = 0; i < fillCount && queueIdx < autoKeys.length; i++) {
      map.set(autoKeys[queueIdx++], pageNum);
    }
    pageNum++;
    if (pageNum > 200) break;
  }

  return map;
}
