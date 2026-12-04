import type { Site } from "./content";

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const lineHref = (lineId: string) => `https://line.me/R/ti/p/${encodeURIComponent(lineId)}`;

/** Lets any CTA fill the inquiry form (service + note) before scrolling to #contact. */
export const PREFILL_EVENT = "pp:prefill-inquiry";
export type Prefill = { service?: string; details?: string };
export const PREFILL_KEY = "pp:prefill";
export const prefillInquiry = (p: Prefill) => { try { sessionStorage.setItem(PREFILL_KEY, JSON.stringify(p)); } catch { /* storage blocked */ } try { window.dispatchEvent(new CustomEvent<Prefill>(PREFILL_EVENT, { detail: p })); } catch { /* non-browser */ } };
export type { Site };
