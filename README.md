# SocialVerse

A modern, privacy-first, multi-page mini social media web application built with **HTML5, CSS3, vanilla JavaScript, Node.js, Express.js, and Supabase** (Auth, PostgreSQL with Row Level Security, and Storage).

Created as a CodeAlpha internship project, supporting both **English and Telugu** (`Noto Sans Telugu`) content.

---

## Features

- **Real Supabase Authentication:** Email registration, email verification, login, and logout (`HttpOnly` cookie + `sessionStorage` JWT — passwords are never stored in browser storage).
- **Privacy-First Defaults:** New accounts default to `is_private = true` with follow requests and **consent-based private messaging** (`pending` → `accepted` / `declined`), plus block & report controls.
- **Populated Feed, Explore & Search:**
  - **30 unique sample posts** across 7 categories (`Technology`, `Travel`, `Food`, `Nature`, `Sports`, `Lifestyle`, `Photography`) using 30 locally bundled authentic Unsplash photographs and fictional Telugu creator profiles, clearly marked **`Sample Content`**.
  - Sample posts are stored separately from real Supabase user accounts; interactions on sample posts persist locally without polluting the database.
  - Real user-created posts appear first alongside sample content.
- **Core Interactions:** Create/edit/delete posts, image uploads to Supabase Storage (`socialverse-media` bucket), likes (with double-click heart animation), comments, follow/unfollow, saved posts, stories, notifications, and live search across captions, hashtags, and users.
- **Performance:** Selective page-scoped API fetching and short-lived user-scoped `sessionStorage` caching (45s TTL) cleared immediately on logout.
- **UI/UX:** Premium black, white, and violet palette with persistent **Dark** and **Light** themes, responsive desktop sidebar + mobile bottom navigation, and clean loading/empty/error states.

---

## Project Structure

```text
CodeAlpha_SocialVerse/
├── index.html, login.html, register.html, home.html, explore.html,
│   search.html, messages.html, notifications.html, create-post.html,
│   profile.html, edit-profile.html, saved.html, settings.html
├── css/                  # Design tokens, layout, components, page styles
├── js/                   # api.js, data.js, icons.js, ui.js + js/pages/*
├── assets/images/        # 30 unique post photos, 7 avatars, 1 cover photo
├── database/
│   ├── schema.sql        # 13 PostgreSQL tables, indexes, triggers, RLS, Storage
│   └── grants.sql        # Minimal authenticated-role grants (no anon private access)
├── backend/
│   ├── src/
│   │   ├── config/       # env.js, supabase.js
│   │   ├── controllers/  # auth, users, posts, messages, stories, notifications, search, uploads
│   │   ├── data/         # mockStore.js (optional memory-mode fallback)
│   │   ├── middleware/   # auth, validate (Zod), rateLimit, upload (multer), errorHandler
│   │   ├── routes/       # Express REST routes + GET /api/health
│   │   ├── services/     # supabaseService.js, serializers.js
│   │   └── server.js     # Entry point (port 5000)
│   ├── tests/api.test.js # Automated backend API tests
│   ├── .env.example      # Required env variable names (no real secrets)
│   └── package.json
├── netlify.toml          # Frontend deployment config & security headers
├── render.yaml           # Backend Render web service config
├── ATTRIBUTION.md        # Unsplash image credits
└── .gitignore
```

---

## Local Setup (Windows PowerShell)

### 1. Database (Supabase)
1. Create a project in [Supabase](https://supabase.com/).
2. In **SQL Editor**, run `database/schema.sql`.
3. Then run `database/grants.sql` (grants minimal privileges to `authenticated` while keeping RLS enabled and blocking anonymous private access).

### 2. Backend (`http://127.0.0.1:5000`)
```powershell
cd backend
copy .env.example .env
# Fill SUPABASE_URL, SUPABASE_ANON_KEY, JWT_SECRET, ALLOWED_ORIGINS in backend/.env
npm.cmd install
npm.cmd start
```
Health check: `http://127.0.0.1:5000/api/health`

### 3. Frontend (`http://127.0.0.1:4173`)
Serve **only** the frontend static files (never expose `backend/`, `database/`, or `.env`):
```powershell
npx.cmd serve -l 4173 .
```
Open `http://127.0.0.1:4173/index.html`.

---

## GitHub Upload Steps

```powershell
git init
git add .
git status   # Verify backend/.env and node_modules are NOT listed!
git commit -m "Finalize SocialVerse full-stack platform"
git branch -M main
git remote add origin https://github.com/<your-username>/CodeAlpha_SocialVerse.git
git push -u origin main
```

---

## Deployment Configuration

### Backend → Render
- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment Variable Names** (add real values in Render Dashboard only):
  - `NODE_ENV` (`production`)
  - `PORT` (`5000`)
  - `DATA_PROVIDER` (`supabase`)
  - `COOKIE_SECURE` (`true`)
  - `ALLOWED_ORIGINS` (`https://<your-netlify-site>.netlify.app`)
  - `JWT_SECRET`
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY` (publishable key or anon key)
  - `SUPABASE_STORAGE_BUCKET` (`socialverse-media`)
  - `SUPABASE_SERVICE_ROLE_KEY` (optional, only if needed for future admin tasks)

### Frontend → Netlify
- **Base Directory:** *(repo root)*
- **Publish Directory:** `.`
- **Build Command:** *(none — static HTML/CSS/JS)*
- **Security:** `netlify.toml` blocks `/backend/*`, `/database/*`, and `/.env*` and sets security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Production API URL:** Before deploying, add this `<meta>` tag inside `<head>` on your HTML pages (or set `window.SV_API_BASE` before loading `js/api.js`):
  ```html
  <meta name="sv-api-base" content="https://<your-render-service>.onrender.com/api" />
  ```

---

## Image Attribution
All photographs are locally stored from **Unsplash** under the free Unsplash License. See [ATTRIBUTION.md](ATTRIBUTION.md).
