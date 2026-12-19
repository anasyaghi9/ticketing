# Event Ticketing

[![CI](https://github.com/anasyaghi9/ticketing/actions/workflows/ci.yml/badge.svg)](https://github.com/anasyaghi9/ticketing/actions/workflows/ci.yml)

A full-stack event ticketing app: browse events, pick an exact seat on a live seat map, hold it for 10 minutes and pay. The backend is built around one hard problem: **many people trying to book the same seat at the same moment, with no double booking.**

![Home page](docs/screenshots/home.jpg)

| | |
|---|---|
| **Live site** | https://ticketing-frontend-7ak.pages.dev (Cloudflare Pages) |
| **API docs** | https://16-192-222-243.sslip.io/api/docs/ (Swagger UI, AWS EC2 behind Caddy HTTPS) |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, React Hook Form + Zod, Vitest |
| **Backend** | Django 5.2, Django REST Framework, PostgreSQL 16, Redis 7, Celery, Docker Compose, Gunicorn, Nginx |

> This is a portfolio project. **Payments are simulated** (test card `4242 4242 4242 4242` succeeds, any other card is declined) and no real money moves. The demo server may be taken offline without notice, so do not enter real passwords or card numbers.

## Screenshots

| Events | Event with seat map |
|---|---|
| ![Events](docs/screenshots/events.jpg) | ![Event detail](docs/screenshots/event-detail.jpg) |

| Organizer | Mobile |
|---|---|
| ![Organizer](docs/screenshots/organizer.jpg) | <img src="docs/screenshots/mobile.jpg" alt="Mobile home" width="240"> |

Screenshots come from the frontend's built-in preview mode (sample data, no backend needed).

## What you can do

- **Everyone:** browse upcoming events and see which seats are free in real time.
- **Attendees:** sign up, hold one seat (10 minutes), pay from *My bookings* with a live countdown, or cancel an unpaid hold.
- **Organizers:** create and edit events, add seats in bulk (for example rows A to J, 20 per row).

## Repository layout

| Folder | What is in it |
|---|---|
| `frontend/` | The web app. See [`frontend/README.md`](frontend/README.md) for setup, auth model and the list of API gaps. |
| `events/`, `payments/`, `users/`, `config/` | The Django API: models, services, views, Celery tasks. |
| `deploy/`, `docker-compose*.yml` | Production stack. |
| `scripts/seed_demo.py` | Adds a few demo events with seats (additive, never deletes). |
| `docs/` | OpenAPI spec and screenshots. |

## Run it locally

Backend: see [Run it locally (backend)](#run-it-locally-backend) below. Frontend:

```bash
cd frontend
cp .env.example .env     # VITE_API_BASE_URL=http://localhost:8000/api
npm ci
npm run dev              # http://localhost:5173
```

To try the UI without a backend, build with `VITE_PREVIEW=1` (sample data, in-memory router).

---

# Backend

## The core problem

A seat can be sold once. Two requests that both ask "is it free?" before either one writes will both get "yes". This project prevents that with two independent layers:

1. **Row lock in the application.** `book_seat()` runs inside `transaction.atomic` and locks the seat row with `select_for_update()`. Concurrent requests for the same seat queue up, and each one sees the real state when its turn comes. Losers get a clean `409 Conflict`.
2. **Constraint in the database.** A PostgreSQL partial unique index allows at most one booking per seat whose status is `pending` or `confirmed`. Even if the application code had a bug, the database refuses the second booking.

```python
models.UniqueConstraint(
    fields=["seat"],
    condition=Q(status__in=["pending", "confirmed"]),
    name="unique_active_booking_per_seat",
)
```

### Proof under load

20 seats, 100 concurrent simulated users, 30 seconds (Locust):

| Check | Result |
|---|---|
| Requests | 563 (108 were booking attempts) |
| Unexpected failures (5xx, 429) | 0 |
| Active bookings on the event | exactly 20, one per seat |
| Seats with more than one active booking | 0 |

A 20-thread test with and without the lock (`manage.py race_test`) shows what each layer does. Without the lock, some requests reach the database constraint and fail with a raw `IntegrityError` (6 of 20 in the original run; 11 to 18 in three runs on 2026-12-05). With the lock, all 19 losing requests were rejected cleanly and none hit the constraint. The data stayed correct in both cases; the lock is what makes the failure clean.

> **Note on performance numbers:** the run above used Django's development server, with the database, Redis, workers and Locust all sharing one laptop. Correctness was verified; the latency figures (median about 2.3 s) are a baseline, not a target. The same test has not yet been repeated against the deployed stack (Gunicorn behind Nginx on EC2); those numbers will be added here once measured.

## Architecture

```mermaid
flowchart LR
    Client --> Nginx
    Nginx --> API[Django + DRF on Gunicorn]
    API --> DB[(PostgreSQL)]
    API --> Cache[(Redis cache)]
    API -->|queue| Broker[(Redis broker)]
    Broker --> Worker[Celery worker]
    Beat[Celery beat] -->|every 60 s| Broker
    Worker --> DB
    Worker -->|simulated gateway| Gateway[Signed callback]
    Gateway -->|webhook| API
```

## Booking flow

1. A user books a seat and gets a **10-minute hold** (`pending` booking).
2. The user starts a payment for that booking, then submits a card.
3. A simulated gateway (`FakeGateway`, swappable through the `PAYMENT_GATEWAY` setting) answers the payment request immediately with `202` and calls the signed webhook asynchronously through Celery. The test card `4242424242424242` succeeds; any other card is declined.
4. On success the booking becomes `confirmed` and a confirmation email is queued. A declined payment leaves the hold running, so the user can retry until it expires. If the gateway later reports success for a declined payment while the hold is still running, it confirms the booking.
5. Cancelling is possible only while the booking is unpaid and no submitted payment is waiting for its result (see below). If the hold expires, a Celery beat task marks it `expired` every minute. The booking path also frees expired holds lazily, so a seat is never blocked by a dead hold.

## Design decisions

- **The booking is the source of truth.** A seat has no status column. It is available when it has no active booking, so there are never two fields that can disagree.
- **Booking rules, enforced under the lock.** A seat can't be booked once its event has started, and one user can hold at most 4 seats per event. The user row is locked first, so even 8 parallel requests from one person are checked one at a time (covered by a test).
- **Business logic lives in `services.py`**, not in the views. Services are plain functions, easy to test, and Celery tasks are thin wrappers around them.
- **Payment gateway behind an interface.** `PaymentGateway` is a small abstract class, so a real provider can replace the simulator by changing one setting.
- **Webhook safety.** The signature is an HMAC-SHA256 of the raw request body, compared in constant time. Every webhook carries an `event_id` stored under a unique constraint, so the same webhook delivered twice has no second effect, including Celery retries. The booking and payment rows are locked while it is processed.
- **Side effects run after commit.** Emails and cache invalidation use `transaction.on_commit`, so a rolled-back transaction never sends an email or leaves a stale cache.
- **A payment is charged once.** Submitting a card claims the payment (`submitted_at`) under a lock before the gateway is called; a second submission gets `409`. If the request can't be handed to the gateway, the claim is released and the API answers `503`. A booking that is cancelled or whose hold has lapsed can't be paid.
- **One lock order for payments.** Submission and webhook processing lock the booking first, then the payment, so they queue up behind each other and behind cancellation.
- **Paid bookings are final, and a payment in flight blocks cancelling.** A paid booking cannot be cancelled. Neither can one with a submitted card whose result has not arrived: the API answers `409` and nothing changes. A definitive failure (or a hand-off to the gateway that was never accepted) allows cancelling again. A slow or missing callback is never treated as a failure; the hold simply runs out, and a late success is then marked `refund_required`.
- **Staff cannot bypass the rules.** In Django admin, bookings, payments and webhook events are read-only: no add, change or delete, and no bulk delete. Changes go through the services that hold the locks.
- **Money that can't buy the seat is owed back.** A success confirms only a booking that is pending, inside its hold and not yet paid. Otherwise the payment is marked `refund_required`: the hold ran out (even if the seat is still free or the expiry job has not run), the booking was cancelled, or another payment already paid it. This applies even if the payment was first reported as failed. A `succeeded` or `refund_required` payment is never changed again.
- **Paginated, cached event list.** Upcoming events only, 20 per page. Each page is cached in Redis under a versioned key, so one version bump invalidates every page at once, and pagination links are built per request instead of being cached. Seat availability is never cached, because a stale "available" is worse than a slow page.
- **Closed by default.** DRF's default permission is `IsAuthenticated`; public views opt in explicitly.
- **Rate limits.** Login: 10 per minute per IP. Registration: 5 per minute per IP. Token refresh: 30 per minute per IP. Booking: 30 per minute per user. Starting and submitting payments: 20 per minute per user, combined. Behind Nginx, the client IP is read from `X-Forwarded-For` with `NUM_PROXIES=1` (set for `web` by `docker-compose.prod.yml`); Nginx overwrites that header, so a client cannot fake its address to dodge the limits.
- **No N+1 queries.** Event detail computes availability for all seats in a single annotated query. Tests fail if the number of queries grows with the data.
- **Ownership returns 404.** Another user's booking or payment looks like a missing one, so the API does not confirm that it exists.
- **Structured logging.** Logs are JSON on stdout (switchable to plain text with `LOG_JSON`), with business events such as invalid webhook signatures. Rotation is handled by Docker (`json-file`, 10 MB x 5 files per service).

## API overview

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/register/` | Creates an attendee |
| POST | `/api/auth/login/` | JWT access (15 min) and refresh (1 day) tokens |
| POST | `/api/auth/refresh/` | New access token; 401 if the token is invalid or its user no longer exists; 429 when throttled |
| GET | `/api/auth/me/` | Current user |
| GET | `/api/events/` | Public, cached, paginated, upcoming events only |
| POST | `/api/events/` | Organizers only |
| GET / PATCH / DELETE | `/api/events/<id>/` | Detail with live seat availability; edits by the owner only |
| POST | `/api/events/<id>/seats/` | Bulk seat creation, for example rows A to J, 20 per row |
| POST | `/api/events/seats/<id>/book/` | 201, 401, 404 or 409 |
| POST | `/api/events/bookings/<id>/cancel/` | Owner only, unpaid bookings only: 409 if paid, if a submitted payment has no result yet, or if already closed |
| GET | `/api/events/my-bookings/` | Your bookings, paginated (`page`, `page_size`) |
| POST | `/api/payments/` | Start a payment for a pending booking |
| POST | `/api/payments/<reference>/pay/` | Submit a card to the simulated gateway: 202, or 409 if already submitted or not payable, 503 if it could not be queued |
| POST | `/api/payments/webhook/` | Signed, idempotent gateway callback |
| GET | `/api/health/` | Database check for monitors |

Full interactive documentation: `/api/docs/`. A machine-readable spec for client work is in [`docs/openapi.json`](docs/openapi.json). It is generated from the code; after an API change run:

```bash
docker compose exec web python manage.py spectacular --format openapi-json --file docs/openapi.json
```

## Run it locally (backend)

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py createsuperuser
```

The API is at `http://localhost:8000`, Swagger at `http://localhost:8000/api/docs/`. In development, "sent" emails are printed in the worker log (`docker compose logs worker`).

Organizer accounts are created by setting a user's role to `organizer` (admin panel or Django shell). Public registration always creates attendees.

## Production stack

`docker-compose.prod.yml` runs Gunicorn with WhiteNoise for static files, restarts services automatically, binds the app to localhost only, and publishes no database or Redis ports. Nginx (`deploy/nginx.conf`) sits in front as the only public entry point. Secrets come from `.env.prod` (see `.env.prod.example`); with `DEBUG` off the app refuses to start if `SECRET_KEY` or `PAYMENT_WEBHOOK_SECRET` is shorter than 32 characters (this also rejects the published placeholders). The production image contains no test tools; the development compose file builds with them (`INSTALL_DEV=true`).

**Before the next deploy** read the prerequisites in [`docs/handover/README.md`](docs/handover/README.md): environment settings, migration `payments/0003`, the new Nginx file and two API changes. Containers run as a non-root user.

```bash
cp .env.prod.example .env.prod   # then fill in real secrets
docker compose -f docker-compose.prod.yml up -d --build
```

### Server setup, deploys and backups

All operational steps are scripts in `scripts/`:

| Script | What it does |
|---|---|
| `server_setup.sh` | One-time hardening of a fresh Ubuntu 24.04 server: non-root deploy user, SSH keys only, firewall (22/80/443), fail2ban, automatic security updates, swap |
| `deploy.sh` | Backs up the database, fast-forwards to `origin/main`, rebuilds, waits for the health check, and rolls the code back if the new version is unhealthy |
| `backup.sh` | `pg_dump` in custom format, owner-only file, verified before it is kept; one run at a time (`flock`); dumps older than 14 days are pruned only after a successful backup (run daily from cron) |
| `restore_test.sh` | Restores a backup (the newest by default) into a temporary PostgreSQL container with no network, and checks migration history, the two key unique indexes and that the main tables can be read |

Known limits: a rollback restores the code, not the database (restore the pre-deploy backup by hand after a destructive migration); backups currently live on the same server, so an off-server copy is still needed; `restore_test.sh` proves a dump restores, not that it matches the live data.

## Tests

```bash
docker compose exec web pytest
```

The development images include the test tools; outside Docker use `pip install -r requirements-dev.txt`.

231 tests (2026-12-06) cover the booking services and rules, permissions and status codes, the webhook (signature, duplicates, late success), double submission of payments, the payment gateway, the cache and its invalidation, pagination, rate limiting, production settings guards, client IP handling, logging, query counts, the OpenAPI file, and read-only admin records, the backup and restore scripts (against a stand-in for Docker), and threaded race tests for booking, the per-user limit, payments, cancellation (including a payment in flight) and hold expiry. GitHub Actions runs the suite against a real PostgreSQL and Redis on pushes to `main` and on pull requests (and by hand). It also builds the production image, checks that it has consistent dependencies and no test tools, and audits the pinned dependencies in a separate job. This workflow has not run remotely yet.

## Load test

```bash
docker compose exec web python manage.py load_prepare --users 200 --seats 20
docker compose --profile load run --rm locust
docker compose exec web python manage.py load_prepare --clean
```

`load_prepare` and `seed_perf` replace their own earlier test data and refuse to run with `DEBUG` off.

The locked-versus-unlocked demonstration (development only, refuses to run with `DEBUG` off):

```bash
docker compose exec web python manage.py race_test
```

## Index measurement

`EXPLAIN (ANALYZE, BUFFERS)` on the query the expiry task runs, over 100,029 bookings (about 0.3% of them stale `pending` holds), PostgreSQL 16 in Docker on a laptop under WSL2. Reproduce with `python manage.py seed_perf` and `perf/explain_expire.sql`.

| | Plan | Execution time | Buffers read |
|---|---|---|---|
| With index on `(status, hold_expires_at)` | Bitmap Index Scan | 0.66 ms | 267 |
| Without the index | Seq Scan | 8.22 ms | 936 |

About 12 times faster and 3.5 times fewer pages read. The gap grows with table size, because a sequential scan reads every row while the index reads only the matching ones.

## Known limitations

- Payments use a simulator; no real payment provider is integrated. A real one would need provider-side idempotency keys.
- Payments marked `refund_required` require manual refund handling outside the application; refunds are not processed automatically.
- Refresh tokens can't be revoked before they expire (1 day); there is no logout endpoint.
- A confirmed booking counts toward the 4-seat limit for good, because paid bookings can't be cancelled. Changing that needs a refund or organizer-cancellation policy, which has not been decided.
- A payment whose callback never arrives stays `pending` and blocks cancelling until the hold expires; nothing marks it failed on its own.
- The simulated gateway is the only one and is chosen in `config/settings.py`, so the production stack accepts the test card. It is not suitable for real customers.
- The live demo runs over HTTP without a domain. HTTPS is the next deployment step.
- Emails are printed to the worker log; no SMTP provider is configured.
- CORS is not configured yet, so a browser frontend on another origin cannot call the API.
- Latency figures come from the development server and have not been repeated on the deployed stack.
- Not built yet: organizer dashboard and reports, cancellation emails, an internal wallet.

## Roadmap

Next: a domain with HTTPS, CORS and a frontend, load test on the deployed server, real email delivery, an off-server copy of the backups. Later: organizer dashboard, refunds, wallet with a ledger.