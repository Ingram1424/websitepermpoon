import { prisma } from "../db/db.js";
import { fail } from "./http.js";

/** The database client for a write; 503 with a Thai message in preview mode (no DATABASE_URL in production). */
export const db = () => prisma ?? fail("โหมดพรีวิว: ยังไม่ได้ต่อฐานข้อมูล จึงบันทึกหรือแก้ไขข้อมูลไม่ได้", 503);
