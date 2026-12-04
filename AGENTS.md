# AI Agent Instructions — Poemphoon Corporate Website (`phoemphoon.com`)

## Project Overview
- **Production URL:** `https://phoemphoon.com` (Admin CMS: `https://phoemphoon.com/admin.html`)
- **Stack:** Node.js + Express (`server.js`), vanilla HTML/Tailwind CSS/JS (`index.html`, `admin.html`, `js/`, `css/`), API routes (`api/`), PostgreSQL database (with local JSON fallback in `api/_db.js`).
- **Separate System (Do Not Mix):** `project.phoemphoon.com` is a separate PMS application in another repository.

## How to Deploy (Auto-Deploy via Coolify + GitHub Webhook)
When the user asks to **deploy** (e.g., "deploy", "อัปขึ้นเว็บ", "เอาขึ้นเว็บจริง"):

1. **Sync with teammates first:**
   ```bash
   git pull --rebase origin main
   ```
2. **Bump JS cache-busting version (Important!):**
   - If you modified `js/main.js` or `js/firebase-config.js`, update the `?v=YYYYMMDD_XX` query parameter on the `<script src="...">` tags in `index.html` and/or `admin.html` so Cloudflare serves the new JS immediately.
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
   - Pushing to `main` triggers the GitHub Webhook connected to Coolify, which automatically builds the Docker image and deploys to `https://phoemphoon.com` (usually takes 1–2 minutes).
   - No Coolify login or API key is needed.
6. **Verify live deployment (optional):**
   - After ~60–90 seconds, check `https://phoemphoon.com/health` or inspect the updated HTML/assets on `https://phoemphoon.com`.

## Security & Code Rules
- Never hardcode `ADMIN_PIN`, `DATABASE_URL`, or any API keys in source files.
- Keep all admin write/delete API routes protected with `requireAdmin` in `api/_auth.js`.
- Keep security headers (`CSP`, `HSTS`, `X-Frame-Options`, etc.) intact in `server.js`.
