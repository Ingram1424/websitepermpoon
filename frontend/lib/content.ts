// Static page copy + the API contract types. The admin-editable content (site, hero, services) is served by the backend (GET /api/content).
export type Site = {
  companyName: string; tagline: string; phone: string; phone2: string; lineId: string; email: string;
  address: string; workDays: string;
  /** Optional, shown only when filled in: company registration no. and contractor/engineer licence no. */
  regNo: string; license: string;
  rateBuild: number; rateRenovate: number; rateInterior: number; rateExtension: number;
};

export type Hero = {
  eyebrow: string; lines: [string, string, string]; subtitle: string;
  stats: { label: string; value: string; caption: string }[];
};

/** `image`: key of a photo the admin uploaded for this service (served at /media/<key>); empty = built-in photo for the topic. */
/** How a photo is framed on the site: the point (x, y in %) to keep in view and the zoom (1 = whole photo). */
export type Focus = { x: number; y: number; zoom: number };
export const NO_FOCUS: Focus = { x: 50, y: 50, zoom: 1 };
export type Service = { title: string; desc: string; points: string[]; image?: string; focus?: Focus };

/** Page content the admin edits (backend: GET /api/content -> content). Nothing of it is kept in this code. */
export type PageContent = {
  about: { established: string; title: string; body: string[]; vision: string; mission: string };
  steps: { t: string; d: string }[];
  guarantees: { t: string; d: string }[];
  faqs: { q: string; a: string }[];
  areas: { title: string; tag: string; places: string[] }[];
  officeMap: { lat: number; lng: number };
  heroBullets: string[];
  topBar: string[];
};

export const categories = [
  { key: "all", label: "ทั้งหมด" },
  { key: "build", label: "สร้างบ้าน" },
  { key: "renovation", label: "รีโนเวท" },
  { key: "interior", label: "ตกแต่งภายใน" },
  { key: "extension", label: "งานต่อเติม" },
] as const;

export const estimator = {
  types: [
    { key: "build", label: "สร้างบ้านใหม่", rateKey: "rateBuild" },
    { key: "renovate", label: "รีโนเวททั้งหลัง", rateKey: "rateRenovate" },
    { key: "interior", label: "ตกแต่งภายใน", rateKey: "rateInterior" },
    { key: "extension", label: "ต่อเติมครัว/โรงรถ", rateKey: "rateExtension" },
  ] as const,
  tiers: [{ label: "Standard", mult: 1 }, { label: "Premium", mult: 1.25 }, { label: "Luxury", mult: 1.6 }],
  timeline: (a: number) => (a <= 50 ? "3 - 6 สัปดาห์" : a <= 150 ? "2 - 4 เดือน" : a <= 300 ? "5 - 7 เดือน" : "8 - 12 เดือน"),
};

export const serviceOptions = ["สร้างบ้านใหม่", "รีโนเวทบ้าน/คอนโด", "ตกแต่งภายใน บิวท์อิน", "งานต่อเติมครัว/โรงรถ", "อื่นๆ"];
