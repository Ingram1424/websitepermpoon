import type { CSSProperties } from "react";
import type { Focus } from "./content";

// Photos are matched to topics by the topic's TITLE (read from the data), so reordering or renaming
// services in the admin keeps each photo on the right card. File names follow the supplied sheet.
const SERVICE_PHOTOS: { keys: string[]; file: string }[] = [
  { keys: ["รับเหมา"], file: "service1_construction" },
  { keys: ["รีโนเวท"], file: "service2_renovation" },
  { keys: ["ตกแต่ง", "บิวท์อิน"], file: "service3_interior_builtin" },
  { keys: ["ต่อเติม", "โรงรถ"], file: "service4_kitchen_roof_carport" },
  { keys: ["ไฟฟ้า", "ประปา", "สุขาภิบาล"], file: "service5_electrical_plumbing" },
  { keys: ["สำรวจ", "BOQ"], file: "service6_survey_design_boq" },
];
const STEP_PHOTOS: { keys: string[]; file: string }[] = [
  { keys: ["ปรึกษา"], file: "step1_consult" },
  { keys: ["สำรวจ"], file: "step2_site_survey" },
  { keys: ["BOQ", "สัญญา"], file: "step3_boq_contract" },
  { keys: ["เริ่มงาน", "ก่อสร้าง"], file: "step4_start_construction" },
  { keys: ["ตรวจรับ", "รับประกัน"], file: "step5_handover_warranty" },
];
const url = (f: string) => `/photos/${f}.jpg`;
const find = (list: { keys: string[]; file: string }[], title: string, fallback: number) =>
  url((list.find((p) => p.keys.some((k) => title.includes(k))) ?? list[fallback % list.length]).file);

export const serviceImage = (title: string, index: number) => find(SERVICE_PHOTOS, title, index);
export const stepImage = (title: string, index: number) => find(STEP_PHOTOS, title, index);

/** Portfolio category (build | renovation | interior | extension) -> cover photo. */
const CATEGORY: Record<string, string> = { build: "service1_construction", renovation: "service2_renovation", interior: "service3_interior_builtin", extension: "service4_kitchen_roof_carport" };
export const categoryImage = (key: string) => (CATEGORY[key] ? url(CATEGORY[key]) : null);

/** Smaller copy (800px wide) of the four category photos, for portfolio cards; the detail window keeps the full-size file. */
const CARD_THUMBS = new Set(Object.values(CATEGORY).map(url));
export const cardThumb = (src: string) => (CARD_THUMBS.has(src) ? src.replace("/photos/", "/photos/card/") : src);

/** Photo of a service: the one the admin uploaded, else the built-in photo that matches its title. */
export const photoOfService = (s: { title: string; image?: string }, index: number) => (s.image ? `/media/${s.image}` : serviceImage(s.title, index));

/** CSS that frames a photo the way the admin set it (object-position + zoom around that point). Needs an overflow-hidden parent. */
export const focusStyle = (f?: Focus | null): CSSProperties => {
  if (!f || (f.x === 50 && f.y === 50 && f.zoom === 1)) return {};
  return { objectPosition: `${f.x}% ${f.y}%`, transformOrigin: `${f.x}% ${f.y}%`, transform: f.zoom > 1 ? `scale(${f.zoom})` : undefined };
};
