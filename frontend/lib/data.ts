import { BACKEND_URL } from "./backend";
import type { Focus, Hero, PageContent, Service, Site } from "./content";

// The API contract with the backend (mirrors backend/src/content/data.ts).
export type ProjectDTO = { id: string; title: string; category: string; badge: string; location: string; desc: string; area: string; duration: string; status: string | null; images: string[]; cover?: Focus };
export type ReviewDTO = { id: string; name: string; role: string; rating: number; comment: string; approved: boolean };
export type Content = { site: Site; hero: Hero; services: Service[]; content: PageContent; projects: ProjectDTO[]; reviews: ReviewDTO[]; preview: boolean };

/** Everything the public page renders, from the backend (one request, never cached). */
export async function getContent(): Promise<Content> {
  const r = await fetch(`${BACKEND_URL}/api/content`, { cache: "no-store" });
  if (!r.ok) throw new Error(`backend /api/content responded ${r.status}`);
  return r.json();
}

/** Admin login state, asked with the visitor's own cookie. */
export async function getSession(cookie: string): Promise<{ authed: boolean; preview: boolean }> {
  try {
    const r = await fetch(`${BACKEND_URL}/api/admin/session`, { headers: { cookie }, cache: "no-store" });
    return r.ok ? await r.json() : { authed: false, preview: false };
  } catch {
    return { authed: false, preview: false };
  }
}
