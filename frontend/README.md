# Ticketing frontend

React + TypeScript + Vite + Tailwind. Talks to the Django API in [anasyaghi9/ticketing](https://github.com/anasyaghi9/ticketing).
Tagline: **Discover. Book. Experience.**

## Features
Public: home, events (paginated, page-local filter), event detail with live seat map. Attendee: sign in/up, book one seat (10-minute hold), My bookings with countdown and cancel, demo payment, profile. Organizer: create/edit/delete own events, bulk-create seats.
Everything uses real endpoints only; see `BACKEND_GAPS.md` for what the API does not offer yet.

## Languages
English (default) and Arabic with full right-to-left layout. The switcher is in the navbar and the choice is remembered in the browser. Text lives in `src/i18n/ar.ts`, keyed by the English string, so a missing translation simply shows English. Messages that come from the API arrive in English; the common ones are translated, the rest are shown as the server sends them.

## Run locally
```bash
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:8000/api
npm ci
npm run dev                 # http://localhost:5173
```
The backend has no CORS yet. For local work set `VITE_API_BASE_URL=/api`; the dev and preview servers proxy `/api` to `http://localhost:8000`.

## Quality gates
```bash
npm run lint && npm run typecheck && npm run test && npm run build
```

## Auth model
Access token in memory; refresh token in `sessionStorage`. 401s trigger one shared refresh and each request is retried once. No tokens or card numbers are logged or persisted. Limitations: `BACKEND_GAPS.md` item 8.

## Payments
Demo only. A `202` means "accepted for processing", never "paid"; the UI never claims success and never calls the webhook.

## Deploy to Cloudflare Pages
- Build command: `npm ci && npm run build`, output directory: `dist`, SPA fallback: `public/_redirects`.
- Set `VITE_API_BASE_URL=https://<your-https-api-domain>/api` (public value, no secrets).
- Prerequisites on the backend: HTTPS API hostname + CORS allowlist for the Pages origin.
- Via CLI, once you are logged in to the right account: `npx wrangler pages deploy dist --project-name <your-project>`.
