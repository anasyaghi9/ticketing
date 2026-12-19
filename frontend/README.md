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
The backend now supports CORS through `CORS_ALLOWED_ORIGINS`, but for local work the simplest option is `VITE_API_BASE_URL=/api`: the dev and preview servers proxy `/api` to `http://localhost:8000`, so the browser sees one origin.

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
- Prerequisites on the backend: an HTTPS API hostname and the Pages origin in `CORS_ALLOWED_ORIGINS`. Pushes to `main` do not deploy automatically in the current setup; trigger a deployment from Cloudflare.
- Via CLI, once you are logged in to the right account: `npx wrangler pages deploy dist --project-name <your-project>`.

## Event photos

Cover photos for the demo events are in `public/images/events/` and are matched to events by title in `src/features/events/photos.ts` (the API has no image field). Events without a match keep the illustrated cover. Photos are from [Unsplash](https://unsplash.com) (free licence).
