import type { Site } from "./content";

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
/** Official LINE add-friend URL matching the public QR code. */
export const LINE_QR_URL = "https://line.me/ti/p/LfMx5xVkK3";
export const lineHref = (_lineId?: string) => LINE_QR_URL;

/** Lets any CTA fill the inquiry form (service + note) before scrolling to #contact. */
export const PREFILL_EVENT = "pp:prefill-inquiry";
export type Prefill = { service?: string; details?: string };
export const PREFILL_KEY = "pp:prefill";
export const prefillInquiry = (p: Prefill) => { try { sessionStorage.setItem(PREFILL_KEY, JSON.stringify(p)); } catch { /* storage blocked */ } try { window.dispatchEvent(new CustomEvent<Prefill>(PREFILL_EVENT, { detail: p })); } catch { /* non-browser */ } };
export type { Site };
