/**
 * Utility functions for managing multiple site photos & grouped photo sections attached to a revision.
 * Backwards compatible with single URL strings or flat JSON arrays of URLs.
 */

export interface SitePhotoSection {
  title: string;
  photos: string[];
}

export function parseSitePhotoSections(raw?: string | null): SitePhotoSection[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('{') && trimmed.endsWith('}'))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        // Grouped section objects: [{ title, photos }]
        if (
          parsed.some(
            (item) =>
              item &&
              typeof item === 'object' &&
              Array.isArray((item as { photos?: unknown }).photos)
          )
        ) {
          return parsed
            .map((sec) => {
              if (!sec || typeof sec !== 'object') return null;
              const obj = sec as { title?: unknown; photos?: unknown };
              const title = typeof obj.title === 'string' ? obj.title.trim() : '';
              const photos = Array.isArray(obj.photos)
                ? obj.photos
                    .map((p) => (typeof p === 'string' ? p.trim() : ''))
                    .filter(Boolean)
                : [];
              return { title, photos };
            })
            .filter((sec): sec is SitePhotoSection => sec !== null && (sec.photos.length > 0 || sec.title.length > 0));
        }

        // Flat array of URLs (legacy)
        const flat = parsed
          .map((item) => (typeof item === 'string' ? item : (item as { url?: string })?.url))
          .filter((url): url is string => Boolean(url && typeof url === 'string'))
          .map((u) => u.trim())
          .filter(Boolean);
        return flat.length > 0 ? [{ title: '', photos: flat }] : [];
      }

      if (parsed && typeof (parsed as { url?: unknown }).url === 'string') {
        const u = ((parsed as { url: string }).url || '').trim();
        return u ? [{ title: '', photos: [u] }] : [];
      }
    } catch {
      // fallback to comma/plain
    }
  }

  if (trimmed.includes(',')) {
    const flat = trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return flat.length > 0 ? [{ title: '', photos: flat }] : [];
  }

  return [{ title: '', photos: [trimmed] }];
}

export function parseSitePhotos(raw?: string | null): string[] {
  return parseSitePhotoSections(raw).flatMap((sec) => sec.photos);
}

export function serializeSitePhotoSections(sections: SitePhotoSection[]): string | null {
  const cleaned = sections
    .map((sec) => ({
      title: (sec.title || '').trim(),
      photos: (sec.photos || []).map((p) => p.trim()).filter(Boolean),
    }))
    .filter((sec) => sec.photos.length > 0 || sec.title.length > 0);

  if (cleaned.length === 0) return null;

  // Keep simple flat JSON array when there is only one untitled section (full backward compatibility)
  if (cleaned.length === 1 && !cleaned[0].title) {
    return cleaned[0].photos.length > 0 ? JSON.stringify(cleaned[0].photos) : null;
  }

  return JSON.stringify(cleaned);
}

export function serializeSitePhotos(photos: string[]): string | null {
  const clean = photos.map((p) => p.trim()).filter(Boolean);
  if (clean.length === 0) return null;
  return JSON.stringify(clean);
}

export interface PhotoPrintPage {
  sections: SitePhotoSection[];
  totalPhotos: number;
}

/**
 * Splits grouped photo sections into print pages of at most `perPage` photos (default 4 per A4 page = 2x2 pairs).
 */
export function paginatePhotoSections(
  sections: SitePhotoSection[],
  perPage = 4
): PhotoPrintPage[] {
  const nonEmpty = sections.filter((s) => s.photos.length > 0);
  if (nonEmpty.length === 0) return [];

  const pages: PhotoPrintPage[] = [];
  let curSections: SitePhotoSection[] = [];
  let curCount = 0;

  const flushPage = () => {
    if (curCount > 0) {
      pages.push({ sections: curSections, totalPhotos: curCount });
      curSections = [];
      curCount = 0;
    }
  };

  for (const sec of nonEmpty) {
    let offset = 0;
    let isContinuation = false;

    while (offset < sec.photos.length) {
      const spaceLeft = perPage - curCount;
      // Avoid stranding 1-photo slice if starting a new titled section fits better on next page
      if (spaceLeft < 2 && curCount > 0 && sec.photos.length >= 2) {
        flushPage();
      }
      const take = Math.min(perPage - curCount, sec.photos.length - offset);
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

      if (curCount >= perPage) {
        flushPage();
      }
    }
  }

  flushPage();
  return pages;
}
