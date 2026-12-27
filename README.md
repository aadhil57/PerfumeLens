# PerfumeLens

AI-powered perfume price comparison and monitoring web application designed with a minimal white, beige, and soft-brown editorial aesthetic.

## Project Structure

```text
perfumeLens/
├── frontend/              # Stage 1 (active): React + TypeScript + Vite + Tailwind CSS v4
│   ├── public/images/     # Minimal editorial bottle imagery
│   └── src/
│       ├── components/    # Shared layout, UI primitives, navigation, modals
│       ├── contexts/      # API connection status & client-side workspace state
│       ├── lib/           # Typed FastAPI client, validators, formatting helpers
│       └── pages/         # Home, Catalogue, Compare, Identify, Dashboard, Integrations, Auth
├── backend/               # Stage 2 (placeholder): Python FastAPI + SQLAlchemy + DB
├── .env.example           # Required environment variables & API integrations overview
└── README.md
```

## Development Stages

1. **Stage 1 — Project Structure & Frontend** *(Current)*
   - Responsive editorial homepage, catalogue, brand/variant/size comparison matrix, price history chart shell, AI image upload interface, 3-website URL manager, alert rule & notification views, auth screens, and live integration status page.
   - Zero fabricated live prices: every data slot clearly reflects real API availability and required integrations.
2. **Stage 2 — FastAPI Backend & Database** *(Pending Stage 1 confirmation)*
   - User registration/login (JWT + Argon2/bcrypt), SQLite/PostgreSQL schema, 3-store URL persistence, Vision AI endpoint integration, price-snapshot ingestion via authorized retailer sources, alert scheduling, and email/in-app notification delivery.

## Running the Frontend (Stage 1)

```powershell
cd frontend
npm install
npm run dev
```

Build for production:

```powershell
cd frontend
npm run build
```

## External Integrations Required (No Fake Live Prices)

| Integration | Purpose | Access / Setup Required |
| --- | --- | --- |
| FastAPI Backend | Auth, persistence, price storage, alerts | Stage 2 server running on `http://localhost:8000` |
| Vision AI API | Identify perfume from uploaded photo | Gemini Vision or OpenAI Vision API key in `backend/.env` |
| Shopping Website Sources (3 URLs) | Live prices & stock per bottle size | Official Retailer API, affiliate feed, or explicit authorized data access |
| Database | Users, products, price history, alert rules | SQLite (local dev) or PostgreSQL (production) |
| Email Service | Price-drop email notifications | SMTP credentials, Resend, SendGrid, or AWS SES |
