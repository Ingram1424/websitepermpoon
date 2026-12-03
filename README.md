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
- ค่าเริ่มต้นของเนื้อหาที่แอดมินแก้ได้ (site / hero / services) อยู่ที่ `backend/src/content/defaults.ts`

## ทดสอบ

```bash
cd backend  && npm test            # รหัสผ่าน, seed, ไฟล์ DB สำหรับ dev
cd backend  && npm run test:api    # ต้องรัน backend อยู่ (BASE_URL, ADMIN_PASSWORD)
cd frontend && npm test            # UI + ข้อมูลหน้าเว็บ
cd frontend && npm run test:api    # ทดสอบทั้งระบบ: frontend → proxy → backend (ต้องรันทั้งสองตัว)
```

## Deploy

ผ่าน admin เท่านั้น: `tw-admin deploy phoemphoon --ref <commit>` (ดู `/opt/projects/0-tw-migrate/RULES.md`)

แต่ละแอปมี `Dockerfile` ของตัวเอง:

| | build context | พอร์ตใน container | health |
|---|---|---|---|
| frontend | `frontend/` | 3000 | `GET /health` |
| backend | `backend/` | 3001 (ตั้ง `PORT`) | `GET /health` — รัน `prisma migrate deploy` ตอน start |

ต้องขอ service ที่ 2 ใน `requests/phoemphoon.yaml` (`prod.extra_ports: [api]`) และตั้ง `BACKEND_URL` ของ frontend ให้ชี้ backend — ให้ admin ยืนยันวิธีต่อ container ทั้งสองก่อน
