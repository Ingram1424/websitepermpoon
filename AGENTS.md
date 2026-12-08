# AI Agent Instructions — Poemphoon Corporate Website (`phoemphoon.com`)

## Project Overview
- **Production URL:** `https://phoemphoon.com` (Admin CMS: `https://phoemphoon.com/admin`)
- **Architecture (2 apps in one repo):**
  - `frontend/` — Next.js 16 (public website + `/admin`, proxies `/api/*` and `/media/*` to backend; Dockerfile at `frontend/Dockerfile`, port `3000`). See also `frontend/AGENTS.md`.
  - `backend/` — NestJS 12 + Prisma 7 + PostgreSQL + S3 (API only; Dockerfile at `backend/Dockerfile`, port `3001`).
- **API Contract:** Shared DTOs (`Site / Hero / Service / ProjectDTO / ReviewDTO`) exist in both `backend/src/content/` and `frontend/lib/content.ts` + `frontend/lib/data.ts` — keep both sides in sync when changing fields.
- **Separate System (Do Not Mix):** `project.phoemphoon.com` is a separate PMS application in another repository.

## How to Deploy (Auto-Deploy via Coolify + GitHub Webhook)
When the user asks to **deploy** (e.g., "deploy", "อัปขึ้นเว็บ", "เอาขึ้นเว็บจริง"):

1. **Sync with teammates first:**
   ```bash
   git pull --rebase origin main
   ```
2. **Run quick checks (if relevant files changed):**
   - `cd backend && npm test`
   - `cd frontend && npm test`
3. **Review changes before committing:**
   ```bash
   git status
   git diff
   ```
   - Never commit `.env*`, API tokens, passwords, or temporary/report files (e.g., `*.xlsx`).
4. **Commit & push to `main`:**
   ```bash
   git add <changed-files>
   git commit -m "<clear description of changes>"
   git push origin main
   ```
5. **Auto-Deploy runs automatically:**
   - Pushing to `main` triggers the GitHub Webhook connected to Coolify, which automatically rebuilds and deploys to `https://phoemphoon.com` (takes ~1–3 minutes).
   - No Coolify login or API key is needed.
6. **Verify live deployment (optional):**
   - After ~2 minutes, check `https://phoemphoon.com/health` or inspect the updated page on `https://phoemphoon.com`.

## Security & Code Rules
- Never hardcode `ADMIN_PASSWORD`, `SESSION_SECRET`, `DATABASE_URL`, `S3_*`, or any API keys in source files.
- Do not run destructive API tests (`test:api`) against production or shared dev servers (use an isolated `DATA_DIR` per `README.md`).
