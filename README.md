# เพิ่มพูน คอนทรัคชั่น — เว็บบริษัท + หลังบ้านแอดมิน

แยกเป็น 2 แอปใน repo เดียว คุยกันผ่าน HTTP เท่านั้น

```
phoemphoon/
├─ frontend/   Next.js 16 — หน้าเว็บ + หน้าแอดมิน (/admin) · ไม่ต่อ DB/S3 โดยตรง
└─ backend/    NestJS 12 + Prisma 7 + PostgreSQL + S3 — API ล้วน (ไม่มี UI)
```

```
เบราว์เซอร์ ──► frontend (Next.js)
                 ├─ หน้าเว็บ / หน้าแอดมิน  ──► backend  GET /api/content, /api/admin/session
                 └─ /api/*  และ  /media/*   ──► proxy ──► backend  (คุกกี้แอดมินยังเป็น first-party)
backend ──► PostgreSQL · S3 · LINE (แจ้งเตือน inquiry)
```

ผู้ใช้เห็นแค่โดเมนของ frontend — backend ไม่ต้องเปิดสู่สาธารณะ

## รันบนเครื่อง dev (tw-dev)

พอร์ตใช้ช่วงส่วนตัวของตัวเอง (`/opt/projects/0-tw-migrate/bin/tw ports`) และ bind `127.0.0.1`

```bash
# 1) backend  (ไม่มี DATABASE_URL → ใช้ไฟล์ .data/db.json อัตโนมัติ)
cd backend && cp .env.example .env     # หรือ: tw env dev phoemphoon > .env && chmod 600 .env
npm install && npm run dev             # PORT ใน .env, เช่น 30420

# 2) frontend
cd frontend && cp .env.example .env    # PORT=30410  BACKEND_URL=http://127.0.0.1:30420
npm install && npm run dev -- -H 127.0.0.1
```

## Environment variables

**backend/.env**

| ชื่อ | จำเป็น | ใช้ทำอะไร |
|---|---|---|
| `PORT`, `HOST` | | พอร์ต / ที่อยู่ที่ฟัง (container ตั้ง `HOST=0.0.0.0`) |
| `DATABASE_URL` | prod | PostgreSQL |
| `SESSION_SECRET` | ใช่ | เซ็นคุกกี้แอดมิน |
| `ADMIN_PASSWORD` | ครั้งแรก | รหัสเริ่มต้นแอดมิน (เปลี่ยนในหลังบ้านแล้วเก็บเป็น hash) |
| `S3_*` | ถ้าอัปโหลดรูป | endpoint / bucket / key |
| `LINE_CHANNEL_TOKEN`, `LINE_NOTIFY_TO` | ไม่บังคับ | ส่ง LINE เมื่อมี inquiry ใหม่ |

**frontend/.env**

| ชื่อ | จำเป็น | ใช้ทำอะไร |
|---|---|---|
| `BACKEND_URL` | ใช่ | ที่อยู่ backend (อ่านตอนรัน ไม่ฝังตอน build) |
| `SITE_URL` | แนะนำ | โดเมนจริง ใช้ใน sitemap / canonical / Open Graph |
| `PORT` | | พอร์ตของ frontend |

## สัญญาระหว่างสองฝั่ง (API contract)

- ประเภทข้อมูล `Site / Hero / Service` และ `ProjectDTO / ReviewDTO` ประกาศซ้ำ 2 ที่: `backend/src/content/` ↔ `frontend/lib/content.ts`, `frontend/lib/data.ts` — **แก้ฝั่งหนึ่งต้องแก้อีกฝั่งด้วย**
- ข้อความ error ทุกอันมีรูป `{ "success": false, "error": "..." }`
- ค่าเริ่มต้นของเนื้อหาที่แอดมินแก้ได้ (site / hero / services / content — เกี่ยวกับเรา ขั้นตอน การันตี FAQ พื้นที่บริการ พิกัดแผนที่ ข้อความเด่น แถบบนสุด) อยู่ที่ `backend/src/content/defaults.ts`

## ทดสอบ

```bash
cd backend  && npm test            # รหัสผ่าน, seed, ไฟล์ DB สำหรับ dev
cd backend  && npm run test:api    # ต้องรัน backend อยู่ (BASE_URL, ADMIN_PASSWORD)
cd frontend && npm test            # UI + ข้อมูลหน้าเว็บ
cd frontend && npm run test:api    # ทดสอบทั้งระบบ: frontend → proxy → backend (ต้องรันทั้งสองตัว)
```

### ทดสอบโดยไม่แตะข้อมูลที่กำลังใช้งาน

เทสต์ `test:api` เพิ่ม/แก้/ลบข้อมูลจริง ห้ามรันกับ dev server ที่มีคนกำลังแก้ข้อมูลอยู่ — ให้รันชุดแยกที่ใช้โฟลเดอร์ข้อมูลของตัวเอง (`DATA_DIR`) และพอร์ตคนละชุด:

```bash
T=$(mktemp -d); PW="Test-$(openssl rand -hex 8)"
(cd backend  && DATA_DIR=$T PORT=30421 SESSION_SECRET=t$RANDOM ADMIN_PASSWORD=$PW RECOVERY_EMAIL=test@example.com PUBLIC_URL=http://127.0.0.1:30411 npm run dev) &
(cd frontend && BACKEND_URL=http://127.0.0.1:30421 npx next start -p 30411 -H 127.0.0.1) &     # ต้อง npm run build ก่อน
(cd backend  && DATA_DIR=$T BASE_URL=http://127.0.0.1:30421 ADMIN_PASSWORD=$PW npm run test:api)
(cd frontend && BASE_URL=http://127.0.0.1:30411 ADMIN_PASSWORD=$PW npm run test:api)
```

ชุดทดสอบทั้งหมด (รันกับชุดแยกข้างบนเท่านั้น):

| ชนิด | คำสั่ง |
|---|---|
| Unit / UI (React ใน jsdom) | `cd backend && npm test` · `cd frontend && npm test` |
| API (หลังบ้าน / ผ่านเว็บ) | `npm run test:api` (ทั้ง backend และ frontend) |
| E2E หน้าแอดมิน (คลิก พิมพ์ บันทึก กับระบบจริง) | `cd frontend && BASE_URL=… ADMIN_PASSWORD=… npm run test:admin` |
| Smoke / System / Integration / E2E journey | `ADMIN_PASSWORD=… DATA_DIR=$T python3 scripts/system-test.py` |
| Edge states (เนื้อหาแปลก ๆ ต้องไม่ทำหน้าพัง) | `ADMIN_PASSWORD=… python3 scripts/edge-states-test.py` |

หมายเหตุ: ขอลิงก์กู้รหัสได้สูงสุด 6 ฉบับ/ชั่วโมงทั้งเว็บ ถ้ารันชุดทดสอบถี่ ๆ ให้รีสตาร์ต backend ของชุดทดสอบก่อน (ตัวนับอยู่ในหน่วยความจำ)

## Deploy

ผ่าน admin เท่านั้น: `tw-admin deploy phoemphoon --ref <commit>` (ดู `/opt/projects/0-tw-migrate/RULES.md`)

แต่ละแอปมี `Dockerfile` ของตัวเอง:

| | build context | พอร์ตใน container | health |
|---|---|---|---|
| frontend | `frontend/` | 3000 | `GET /health` |
| backend | `backend/` | 3001 (ตั้ง `PORT`) | `GET /health` — รัน `prisma migrate deploy` ตอน start |

ต้องขอ service ที่ 2 ใน `requests/phoemphoon.yaml` (`prod.extra_ports: [api]`) และตั้ง `BACKEND_URL` ของ frontend ให้ชี้ backend — ให้ admin ยืนยันวิธีต่อ container ทั้งสองก่อน

### เช็กลิสต์ก่อนขึ้นระบบจริง

- ต้องมี dev/prod service ที่ admin จัดให้ (`tw provision`) — ตอนทดสอบในเครื่องหลังบ้านใช้ไฟล์ `.data/db.json` และ `.uploads/` แทน PostgreSQL/S3 ซึ่งไม่ใช่ที่เก็บข้อมูลจริง
- backend ต้องได้ env: `DATABASE_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `SESSION_SECRET`, `ADMIN_PASSWORD`, `HOST=0.0.0.0`, `PORT=3001`
- frontend ต้องได้ env: `BACKEND_URL` (ที่อยู่ backend ภายใน), `SITE_URL` (โดเมนจริง), `PORT=3000`
- `ADMIN_PASSWORD` บนระบบจริงต้องยาวอย่างน้อย 8 ตัวอักษร ไม่งั้น backend ไม่ยอมรับ (กันรหัสง่ายจาก dev หลุดขึ้นไป) — ควรเปลี่ยนรหัสในหลังบ้านหลังเข้าครั้งแรก
- ข้อมูลเริ่มต้น (ผลงาน รีวิว ข้อมูลติดต่อ) มาจาก `backend/seed/` — ตรวจเนื้อหาให้เป็นของจริงก่อนเปิดเว็บ

### ความปลอดภัย / กันบอต / กู้รหัสแอดมิน

- **กันบอต AI และสแกนเนอร์:** `frontend/proxy.ts` ตอบ 403 ให้ crawler ของ AI (รายชื่อใน `frontend/lib/bots.ts`, ประกาศใน `robots.txt` ด้วย) และตอบ 404 ให้ path ที่มีแต่สแกนเนอร์ขอ (`/.env`, `/wp-login.php`, `/.git` ฯลฯ) · `robots.txt` กับ `/health` เปิดให้ทุกคนเสมอ
- **จำกัดคำขอ:** หลังบ้านจำกัด API ต่อที่อยู่ 240 ครั้ง/นาที (`/api/admin` 90 ครั้ง/นาที) + ล็อกอินผิด 5 ครั้งล็อก 15 นาที + ฟอร์มสาธารณะจำกัดต่อที่อยู่
- **แจ้งเตือน LINE ของบริษัท** (ถ้าตั้ง `LINE_CHANNEL_TOKEN` + `LINE_NOTIFY_TO`): แจ้งเมื่อมีคนลองรหัสแอดมินผิดจนถูกล็อก และเมื่อมีการเข้าสู่ระบบหลังบ้านสำเร็จ
- **กู้รหัสแอดมิน (break-glass):** คนที่เข้า server/DB ได้รัน `npm run admin:reset -- --out <ไฟล์>` ในโฟลเดอร์ `backend` → ตั้งรหัสสุ่มใหม่ 24 ตัว เขียนลงไฟล์เท่านั้น (สิทธิ์ 600, ไม่พิมพ์ออกหน้าจอ) และล้างทุก session — เปลี่ยนรหัสอีกครั้งในหลังบ้านแล้วลบไฟล์ทิ้ง
- **ลืมรหัสผ่านทางอีเมล:** หน้า `/admin` มีปุ่ม "ลืมรหัสผ่าน?" → ส่งลิงก์ตั้งรหัสใหม่ (ใช้ได้ครั้งเดียว 15 นาที, เก็บเป็นแฮช, ผิดเกิน 5 ครั้งลิงก์ถูกทำลาย) ไปที่ `RECOVERY_EMAIL` **เท่านั้น** (ผู้ใช้กรอกอีเมลเองไม่ได้ และตอบข้อความเดียวกันเสมอ) จำกัด 3 ครั้ง/ชม. ต่อที่อยู่ และ 6 ฉบับ/ชม. ทั้งเว็บ
  - env: `RECOVERY_EMAIL`, `PUBLIC_URL` (โดเมน https ของหน้าเว็บ ใช้สร้างลิงก์ — บน production ต้องตั้ง ไม่งั้นไม่ส่ง), `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `SMTP_FROM`
  - ไม่ตั้ง `SMTP_HOST` บน dev → เขียนอีเมลลงไฟล์ `backend/.data/outbox/` แทนการส่งจริง · บน production ไม่มี SMTP → ไม่ส่งอะไร
  - ช่วงทดสอบตั้ง `RECOVERY_EMAIL` เป็นอีเมลทดสอบก่อน แล้วค่อยเปลี่ยนเป็นอีเมลบริษัท

