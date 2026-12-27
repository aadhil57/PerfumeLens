# PerfumeLens Backend (Stage 2 — Active)

Python **FastAPI** backend with SQLite persistence, multi-currency offer modeling (`AED` default), robots-compliant **Swiss Arabian UAE** connector, and full `/api/v1` integration with the Stage 1 React frontend.

## Quick Start

```powershell
# Activate virtual environment
e:\perfumeLens\backend\.venv\Scripts\Activate.ps1

# Run FastAPI server
uvicorn app.main:app --app-dir e:\perfumeLens\backend --host localhost --port 8000 --reload
```

Interactive OpenAPI documentation: `http://localhost:8000/docs`

## Implemented Endpoints (`/api/v1`)

- `GET  /api/v1/health` — DB & currency health summary
- `GET  /api/v1/integrations/status` — live integration & permission status
- `POST /api/v1/auth/register` · `POST /api/v1/auth/login` · `GET /api/v1/auth/me`
- `GET  /api/v1/stores` · `PUT /api/v1/stores` · `DELETE /api/v1/stores/{slot}`
- `POST /api/v1/stores/validate-url` — SSRF-safe validation for future user-submitted store URLs
- `GET  /api/v1/perfumes` · `GET /api/v1/perfumes/{id}` · `GET /api/v1/compare`
- `GET  /api/v1/perfumes/{id}/history?range=90D`
- `GET  /api/v1/retailers/swiss-arabian/access-check`
- `POST /api/v1/retailers/swiss-arabian/sync-test` — single-product check (`layali-rubis`)
- `POST /api/v1/retailers/swiss-arabian/sync-catalogue` — perfume & perfume oil catalogue sync
- `GET  /api/v1/retailers/sync-logs`
- `POST /api/v1/identify` — Vision AI endpoint (honestly reports missing API key until configured)
- `GET/POST/DELETE /api/v1/alerts` · `GET /api/v1/notifications` · `POST /api/v1/notifications/{id}/read`

## Swiss Arabian UAE Data Access Note

- Slot 1 is configured to `https://uae.swissarabian.com` (`uae.swissarabian.com`).
- Slots 2 and 3 remain intentionally empty until you supply their URLs.
- Live `robots.txt` explicitly allows `/products/` and `/products.json` while disallowing `/admin`, `/cart/`, `/checkout`, `/orders`, `/account`, and specific sale collection paths (`/collections/50-off`, `/collections/flashsale`, etc.). The connector verifies `robots.txt` live before every sync and strictly skips disallowed paths.
- Discount start/end timings are stored only when published (e.g., JSON-LD `priceValidUntil`); otherwise they display **`Not announced`**.
- For high-frequency or commercial production monitoring, formal written API/partner consent from Swiss Arabian UAE is recommended.
