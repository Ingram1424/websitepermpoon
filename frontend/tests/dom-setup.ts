// Must be imported BEFORE react-dom: gives the tests a browser-like DOM (jsdom).
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window as unknown as Record<string, unknown>;
const g = globalThis as Record<string, unknown>;
for (const k of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "HTMLFormElement", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "FormData", "Node", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "IntersectionObserver", "matchMedia", "PointerEvent"]) {
  if (k in w && w[k] !== undefined) Object.defineProperty(g, k, { value: w[k], configurable: true, writable: true });
}
if (!g.IntersectionObserver) g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
if (!g.matchMedia) g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
(w as { matchMedia: unknown }).matchMedia = g.matchMedia;
(w as { scrollTo: unknown }).scrollTo = () => {};
g.IS_REACT_ACT_ENVIRONMENT = true;
export const jsdom = dom;
