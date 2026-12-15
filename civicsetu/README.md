# CivicSetu — Full-Stack Web App (Your Prototype + Node.js + PostgreSQL)

This project wraps your exact `CIVIC_SETU (2).html` prototype with a working **Node.js + Express** backend and **PostgreSQL** database so all complaints, photos, officer updates, citizen verifications, and SHA-256 audit ledger entries persist across devices and refreshes.

## Folder Structure

```text
civicsetu/
├── frontend/
│   ├── index.html          # Your exact CivicSetu prototype UI
│   └── js/api-sync.js      # Live PostgreSQL sync bridge
├── backend/
│   ├── server.js           # Express REST API + serves frontend/
│   ├── db.js               # PostgreSQL connection pool (Supabase / Neon / local)
│   ├── initDb.js           # Auto-creates tables on startup
│   ├── package.json
│   └── .env.example
├── database/
│   └── schema.sql          # PostgreSQL tables (tickets, ledger_entries, review_queue, sla_rules)
├── render.yaml             # Render deployment blueprint
└── README.md
```

## Deploy a Free Public Shareable Link (Supabase + Render)

1. **Supabase (Database):**
   - Open your Supabase project → **SQL Editor** → paste `database/schema.sql` → click **Run**.
   - Click **Connect → Session pooler** and copy your `DATABASE_URL` (replace `[YOUR-PASSWORD]` with your DB password).
2. **GitHub:**
   - Upload the contents of `civicsetu/` (`frontend/`, `backend/`, `database/`, `render.yaml`, `README.md`) to your GitHub repository.
3. **Render (Public Link):**
   - **New + → Web Service** → select your GitHub repo.
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment Variables:** add `DATABASE_URL` = your Supabase Session Pooler URI.
   - Click **Create Web Service**. Once **Live**, share your `https://....onrender.com` link!

## Local Run

```bash
cd backend
cp .env.example .env
# Add DATABASE_URL inside backend/.env
npm install
npm start
# Open http://localhost:3000
```
