# Event Ticketing API — Project Handover Document

> **Status of this document (reconciled 2026-12-05).** This is the **earlier** report, written before deployment. It is kept as history. For the current, code-verified state read [`README.md`](README.md) in this folder.
>
> **Claims below that are now outdated or wrong:**
>
> | Section | Original claim | Verified on 2026-12-05 |
> | --- | --- | --- |
> | 2, 9, 10, 12 | Nginx, deployment, backups and CD are only proposed; never deployed | `deploy/nginx.conf` and `scripts/` exist. `main-project.md` records an EC2 deployment (server not re-checked here). The deploy workflow was added and then removed |
> | 5, 7 | Several endpoint paths are unknown | All paths are in `docs/openapi.json` and the `urls.py` files |
> | 6.4 | "Ownership failures return 404" | True for bookings and payments. Editing another organizer's event, or adding seats to it, returns **403** |
> | 8 | Test files include `test_tasks.py` and `test_payments.py`; 59 passed | Neither file exists. 67 tests passed before the 2026-12-05 changes |
> | 9, 10 | CI result unknown; push state unclear | `main-project.md` reports green CI runs; local `origin/main` was at `2e350b8` |


**Owner:** Anas Yaghi (GitHub `anasyaghi9`) · **Repo:** https://github.com/anasyaghi9/ticketing · **Local path:** `~/projects/ticketing` (WSL2 Ubuntu on Windows)
**Document date:** 2026-12-05 · **Source:** reconstructed only from the build conversation and the terminal outputs in it. No repository access was available when writing this.

## How to read this document (evidence labels)

Every claim carries one of these labels so a new developer knows how far to trust it.

| Label | Meaning |
|---|---|
| **[VERIFIED]** | The owner pasted terminal output that shows it (test run, curl, psql, Locust). |
| **[BUILT]** | Code was written and handed to the owner during the conversation. No pasted output confirms every detail. |
| **[WRITTEN-UNCONFIRMED]** | Code was written but the owner never reported a result. Treat as untested. |
| **[PROPOSED]** | Suggested or planned. Not implemented. |
| **[UNKNOWN]** | Not stated anywhere in the conversation. Check the repo. |

**First action for any new developer:** run `git status`, `git log --oneline | head`, `docker compose exec web python manage.py show_urls` (or open `/api/docs/`) and `pytest`, then correct this document where it differs. Several details below (exact URL paths of some endpoints, exact field lists) come from memory of code written in the conversation, not from the repo.

---

## 1. Project Overview

**Idea.** A backend-only REST API for selling seats to events, built as a portfolio project to demonstrate production-grade backend engineering. There is no frontend (the owner planned to add one later, possibly AI-assisted). [BUILT]

**Goal.** Show on a CV: concurrency safety, transactions and locking, idempotent payment webhooks, async jobs, caching, tests, load testing, Docker and deployment. The owner is a junior Django developer (about 1 year of study, 10 prior projects) who built it step by step with Claude, running the code himself.

**Problem solved.** Two users must never hold the same seat. The classic failure is a race condition: two requests both read "seat is free" and both book it. The project prevents this with row locks plus a database constraint.

**Core functions**

- Register and log in (JWT). Roles: `attendee` and `organizer`.
- Organizers create, edit and delete their own events and add seats.
- Attendees browse upcoming events and see which seats are taken.
- Attendees hold a seat for 10 minutes, then pay. Unpaid holds expire automatically.
- Payment through a simulated gateway with a signed, idempotent webhook.
- Cancel own booking. List own bookings.
- Rate limiting, caching of the event list, health check, Swagger docs.

---

## 2. Technology Stack

Versions marked "pin" come from `requirements.txt` as written in the conversation. Anything else is what the containers ran, as seen in pasted output.

| Technology | Version / source | Role |
|---|---|---|
| Python | 3.12 (`python:3.12-slim` image; tracebacks show 3.12.16) [VERIFIED] | Runtime for web/worker/beat |
| Django | `>=5.2,<5.3` pin | Framework, ORM, admin |
| Django REST Framework | unpinned | API layer |
| djangorestframework-simplejwt | unpinned | JWT auth. A warning in output says the HMAC key was 21 bytes (<32), so the dev `SECRET_KEY` is short [VERIFIED] |
| drf-spectacular | unpinned | OpenAPI schema and Swagger (`/api/schema/`, `/api/docs/`) |
| PostgreSQL | 16 (`psycopg[binary]`, psycopg 3) | Primary DB. Error output shows `psycopg.errors.UniqueViolation` [VERIFIED] |
| Redis | 7 | Celery broker (db 0), Django cache (db 1) |
| Celery | unpinned | Async tasks and beat schedule |
| Gunicorn | unpinned | Production WSGI server (`docker-compose.prod.yml`) |
| WhiteNoise | unpinned | Static files |
| Nginx | planned, not installed anywhere [PROPOSED] | Reverse proxy on the server |
| Docker / Docker Compose | — | Dev and prod orchestration |
| pytest, pytest-django | unpinned | Tests |
| Locust | image runs Python 3.14 [VERIFIED] | Load testing (compose profile `load`) |
| GitHub Actions | `.github/workflows/ci.yml` | CI |

Dev server in the pasted curl outputs is Django `runserver` (`Server: WSGIServer/0.2 CPython/3.12.16`). [VERIFIED]

---

## 3. Project Architecture

### 3.1 Layout (project root `~/projects/ticketing`)

```
config/                 settings.py, urls.py, celery.py, __init__.py, health.py, logs.py
users/                  models.py (User), serializers.py, views.py, urls.py, migrations/
events/                 models.py, services.py, views.py, seat_views.py, serializers.py,
                        permissions.py, pagination.py, cache.py, signals.py, apps.py,
                        tasks.py, urls.py, management/commands/{race_test,seed_perf,load_prepare}.py
payments/               models.py, services.py, views.py, pay_views.py, gateways.py,
                        tasks.py, serializers.py, urls.py
tests/                  conftest.py + test_*.py (see §8)
perf/explain_expire.sql
loadtest/locustfile.py  (tokens.json is generated and git-ignored)
.github/workflows/ci.yml
Dockerfile, docker-compose.yml, docker-compose.prod.yml
.env.example, .env.prod.example, .dockerignore, .gitignore
requirements.txt, pytest.ini, README.md
```

[BUILT] — file list is from the files written in the conversation. Check for any extra files in the repo.

### 3.2 Django apps

| App | Responsibility |
|---|---|
| `users` | Custom `User(AbstractUser)` with unique email and `role`; register, me, login. `AUTH_USER_MODEL = "users.User"`. |
| `events` | Events, seats, bookings. Booking business logic lives in `events/services.py`, not in views. Also event-list cache, signals, Celery expiry task. |
| `payments` | Payment records, gateway abstraction, payment start/pay endpoints, signed webhook, confirmation email task. |
| `config` | Project settings, URLs, Celery app, health endpoint, JSON logging. |

### 3.3 Relationships

- `events` imports nothing from `payments` at model level; `payments.Payment` has a FK to `events.Booking`. [BUILT]
- Views call service functions (`book_seat`, `cancel_booking`, `start_payment`, `process_webhook`). Services own transactions and locks. Views only map exceptions to HTTP codes.
- `events/signals.py` (loaded in `EventsConfig.ready`) invalidates the event-list cache when events change.
- Celery tasks: `events.tasks.release_expired_holds` (beat, every 60 s), `payments.tasks.send_booking_confirmation`, `payments.tasks.deliver_fake_webhook`.

### 3.4 Request/response flow — booking a seat

1. Client sends `POST /api/events/seats/<seat_id>/book/` with `Authorization: Bearer <access>`.
2. DRF authenticates via simplejwt, applies `ScopedRateThrottle` (scope `booking`).
3. `BookSeatView` calls `book_seat(user, seat_id)` in `events/services.py`.
4. Inside `transaction.atomic`: lock the user row, lock the seat row (`select_for_update(of=("self",))`), reject if the event started, expire stale holds, reject if the seat is taken, enforce the per-event limit, create a `pending` booking with `hold_expires_at = now + 10 min`, log `booking_created`.
5. The view returns 201, or maps exceptions: not found → 404, `SeatNotAvailable` / `EventNotBookable` / `BookingLimitReached` → 409. [BUILT; the 409 mapping is from conversation, confirm exact codes in the view]

### 3.5 Request flow — payment

1. `POST` start-payment endpoint creates a `Payment` (`pending`, uuid `reference`). Only one pending payment per booking (DB constraint).
2. The pay endpoint (`PayView`) validates a card number (13–19 digits) and returns 202 "processing"; the fake gateway later calls the webhook via a Celery task (`deliver_fake_webhook`).
3. `POST /api/payments/webhook/` verifies an HMAC-SHA256 signature of the **raw body** in header `X-Signature`, then `process_webhook` records the `WebhookEvent` (unique `event_id`) and updates payment and booking inside a transaction. Emails are sent from `transaction.on_commit`.

---

## 4. Database Design

PostgreSQL 16. Names below are from the code written in the conversation; confirm field details against `migrations/`.

### 4.1 Models

**`users.User`** (extends `AbstractUser`) — unique `email`; `role` ∈ {`attendee`, `organizer`}.

**`events.Event`** — `organizer` FK→User, `title`, `description`, `venue`, `starts_at` (indexed).

**`events.Seat`** — `event` FK, `label`, `price` (Decimal). Unique `(event, label)`. **Seat has no status field.**

**`events.Booking`** — `user` FK, `seat` FK (`on_delete=PROTECT`), `status` ∈ {`pending`, `confirmed`, `cancelled`, `expired`}, `hold_expires_at`, timestamps.
- Partial unique constraint `unique_active_booking_per_seat`: unique `seat` where `status IN ('pending','confirmed')`. [VERIFIED — a second booking on the same seat raised `UniqueViolation` for this constraint in the Django shell]
- Index `(user, status)`.
- Index `(status, hold_expires_at)` (serves the expiry job; EXPLAIN evidence in README, numbers not reproduced here).

**`payments.Payment`** — FK→Booking, `status` ∈ {`pending`, `succeeded`, `failed`, `refund_required`}, uuid `reference`. Constraint `one_pending_payment_per_booking`.

**`payments.WebhookEvent`** — unique `event_id` (idempotency key).

### 4.2 Design decisions

- **Booking is the source of truth for availability.** A seat is "taken" iff an active booking exists. This avoids two sources of truth drifting apart.
- **Partial unique index** makes double booking impossible even if application locking has a bug (defense in depth).
- **Seat FK is PROTECT**: seats with bookings cannot be deleted. The event-delete view turns `ProtectedError` into 409.
- **Holds** are 10 minutes (`HOLD_MINUTES=10`).
- `refund_required` exists as a status because refunds are **not implemented**.

---

## 5. Implemented Features

URL prefixes from `config/urls.py`: `admin/`, `api/health/`, `api/auth/`, `api/events/`, `api/payments/`, `api/schema/`, `api/docs/`.

| # | Feature | How it works | Main files | Endpoints |
|---|---|---|---|---|
| 1 | Auth | Register, login (throttled `login` scope), `me`. JWT via simplejwt. | `users/*` | `api/auth/login/` [VERIFIED], register and me paths [UNKNOWN exact] |
| 2 | Event CRUD | Organizer-only create; owner-only PATCH/DELETE; past start dates rejected with 400. | `events/views.py`, `serializers.py`, `permissions.py` | `GET/POST api/events/`, `GET/PATCH/DELETE api/events/<pk>/` |
| 3 | Seat creation | Organizer owner adds seats in bulk (`create_seats`, `bulk_create`). | `events/seat_views.py`, `services.py` | path [UNKNOWN exact] |
| 4 | Event list | Upcoming events only, paginated (20/page), cached in Redis. | `events/views.py`, `cache.py`, `pagination.py` | `GET api/events/` |
| 5 | Event detail | Seats with live `is_taken` annotation (never cached). | `events/views.py` | `GET api/events/<pk>/` |
| 6 | Book seat | See §3.4 and §6. | `events/services.py`, `views.py` | `POST api/events/seats/<seat_id>/book/` |
| 7 | Booking rules | No booking after event start; max 4 active bookings per user per event. | `events/services.py` | same |
| 8 | Cancel booking | Owner only; looked up with `get(id=..., user=user)` so others get 404. | `events/services.py`, `views.py` | `POST api/events/bookings/<booking_id>/cancel/` (method assumed POST, confirm) |
| 9 | My bookings | Lists the caller's bookings. | `events/views.py` | `GET api/events/my-bookings/` |
| 10 | Hold expiry | Beat task every 60 s calls `expire_holds`; also lazy expiry inside `book_seat`. | `events/tasks.py`, `services.py`, `config/settings.py` | — |
| 11 | Payments | Start payment, pay via fake gateway, signed webhook, confirmation email. | `payments/*` | `POST api/payments/webhook/` [VERIFIED path from settings]; start/pay paths [UNKNOWN exact] |
| 12 | Gateway abstraction | Strategy pattern. `PAYMENT_GATEWAY` setting picks the class via `get_gateway`. `FakeGateway` succeeds with card `4242424242424242`. | `payments/gateways.py` | — |
| 13 | Throttling | `ScopedRateThrottle`: `login` 10/min, `booking` 30/min; `NUM_PROXIES` for client IP behind a proxy. | `config/settings.py` | — |
| 14 | Health check | `/api/health/`. | `config/health.py` | `GET api/health/` |
| 15 | API docs | drf-spectacular. Plain `APIView`s lack `extend_schema`, so their docs are thin. | `config/urls.py` | `api/schema/`, `api/docs/` |
| 16 | Structured logging | JSON formatter, `LOG_JSON` / `LOG_LEVEL` env vars, log events `booking_created`, `holds_expired`, payment events. | `config/logs.py`, `settings.py` | — |
| 17 | Management commands | `race_test`, `seed_perf --reset/--clean`, `load_prepare --users N --seats N`. | `events/management/commands/` | — |

**Manual endpoint check [VERIFIED, 2026-11-18]:** unauthenticated `POST /api/events/` → 401; organizer `POST` → 201 with event `id` 5; past date → 400 `{"starts_at":["Event must start in the future."]}`. In that run the `sara` login failed (`KeyError: 'access'`), so the attendee 403 case and the PATCH/DELETE cases were **not** actually exercised there (the `EID` placeholder was never replaced → 404). Those cases are covered by pytest instead.

---

## 6. Critical Engineering Decisions

### 6.1 Concurrency and double-booking prevention
Two layers:
1. **Application lock:** in `book_seat`, inside `transaction.atomic`, `select_for_update()` on the user row first, then the seat row (`of=("self",)`). Competing requests for the same seat queue on the seat lock; the loser sees the winner's booking and gets `SeatNotAvailable`.
2. **Database constraint:** the partial unique index `unique_active_booking_per_seat`. If the lock were ever skipped, the DB still rejects the second insert. [VERIFIED in shell]

**Known conversation correction:** a race test with the lock removed does *not* show two bookings, because the constraint stops the second one; it shows an `IntegrityError` instead. Do not describe the no-lock test as "producing a double booking".

**Lock order matters:** user row first, then seat row, everywhere. This also makes the per-user limit race-safe (8 parallel requests from one user are checked one at a time; covered by `test_limit_concurrency.py`).

### 6.2 Transactions
`transaction.atomic` wraps booking, cancel, payment processing. Side effects (emails, cache invalidation) use `transaction.on_commit` so they never run for rolled-back work.

### 6.3 Idempotency
Webhook: unique `WebhookEvent.event_id`; a repeated event is acknowledged without reprocessing. Payments: `one_pending_payment_per_booking` prevents duplicate pending payments.

### 6.4 Authentication and permissions
JWT (simplejwt). Custom permissions `IsOrganizer`, `IsEventOwner`. Convention: **ownership failures return 404** (does not reveal that the object exists); **state conflicts return 409**. Note that an earlier chat question ("Sara edits Anas's event: 403") shows the owner expected 403 in the curl script; confirm the actual behaviour in `events/permissions.py` and `test_api.py`/`test_rules.py` rather than trusting either claim.

### 6.5 Caching and throttling
Event list cached in Redis db 1 with a **versioned key**: `events:list:v{n}:p{page}:s{size}`. Writes bump the version (`invalidate_event_list`, called from signals / `on_commit`). **Seat availability is never cached.** Throttle rates in §5. `NUM_PROXIES` must match the real proxy count in production (1 behind Nginx) or client IPs are wrong.

### 6.6 Celery
Broker Redis db 0. Beat schedule in `settings.py`: `release_expired_holds` every 60 s. `send_booking_confirmation` uses autoretry. Services (`expire_holds`) hold the logic; tasks are thin wrappers.

### 6.7 Query efficiency
N+1 avoided with `Exists`, `Prefetch`, `select_related`; guarded by `test_query_counts.py`. `EXPLAIN (ANALYZE, BUFFERS)` evidence for the expiry query is in `perf/explain_expire.sql` and the README.

---

## 7. API Documentation

Use `/api/docs/` (Swagger) as the authority for current paths and schemas. Examples below are what the conversation shows or implies; anything not marked VERIFIED must be rechecked.

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/auth/login/` | none | Body `{"username","password"}` → `{"access","refresh"}` (the `access` key is [VERIFIED] by the login helper) |
| POST | `/api/auth/register/` | none | path [UNKNOWN exact] |
| GET | `/api/auth/me/` | JWT | path [UNKNOWN exact] |
| GET | `/api/events/` | public (assumed) | Upcoming only, paginated, cached |
| POST | `/api/events/` | JWT, organizer | 201 → `{"id","title","description","venue","starts_at"}` [VERIFIED]; 401 no token [VERIFIED]; 400 past date [VERIFIED] |
| GET | `/api/events/<pk>/` | public (assumed) | Includes seats with `is_taken` |
| PATCH/DELETE | `/api/events/<pk>/` | JWT, owner | Delete blocked with 409 if seats have bookings |
| POST | `/api/events/seats/<seat_id>/book/` | JWT | 201 / 404 / 409 / 429 |
| POST | `/api/events/bookings/<booking_id>/cancel/` | JWT, owner | 404 for non-owner |
| GET | `/api/events/my-bookings/` | JWT | |
| POST | `/api/payments/webhook/` | HMAC `X-Signature` | Raw-body SHA-256 HMAC with `PAYMENT_WEBHOOK_SECRET` |
| GET | `/api/health/` | none | Health probe |
| GET | `/api/schema/`, `/api/docs/` | none | OpenAPI / Swagger |

Seat-creation, start-payment and pay endpoints exist but their exact paths are [UNKNOWN]. Error body shapes follow DRF defaults: `{"detail": "..."}` for auth/permission errors, field-keyed dict for validation errors [VERIFIED for 401 and 400]. A PDF API reference (`event_ticketing_api_reference.pdf`) was produced earlier in the conversation and may hold the exact paths.

---

## 8. Testing

**Last trusted result: 59 passed** (reported during the conversation, before the last additions). [VERIFIED by owner report; the pasted output is not in the files available when writing]

**Written after that and never confirmed:** `tests/test_client_ip.py` (proxy / `NUM_PROXIES`) and `tests/test_logging.py`. [WRITTEN-UNCONFIRMED] So the current count is probably more than 59 and **the current pass/fail state is [UNKNOWN]**.

**Files**
`test_booking_service.py`, `test_api.py`, `test_concurrency.py`, `test_tasks.py`, `test_payments.py`, `test_webhook.py`, `test_gateway.py`, `test_cache_and_throttle.py`, `test_event_list.py`, `test_rules.py`, `test_limit_concurrency.py`, `test_query_counts.py`, `test_health.py`, `test_client_ip.py`, `test_logging.py`.

**Setup:** `pytest.ini`; `tests/conftest.py` has an autouse in-memory cache fixture and fixtures for auth client, organizer, attendee, event, seat.

**Types:** unit (services), API, concurrency (`transaction=True`, threads), Celery task, webhook signature and idempotency, gateway, cache/throttle, N+1 query counts, health.

**Key scenarios:** N parallel bookings of one seat → exactly one wins; 8 parallel requests by one user respect the limit of 4; expired hold frees the seat; cancelled booking frees the seat; duplicate webhook processed once; bad signature rejected; email sent only after commit (`django_capture_on_commit_callbacks`); list endpoint query count constant.

**Missing / weak**
- No test of refunds (not implemented).
- No tests against the real Nginx/Gunicorn stack.
- Tests are slow; cause not measured. `pytest --durations=20` was never run. A faster password hasher in test settings was suggested, not applied. [PROPOSED]
- No coverage report.
- CI result (green/red) never seen. [UNKNOWN]

**Load test [VERIFIED, 2026-11-21, local Docker, dev setup]:** `load_prepare --users 200 --seats 20` created event 60. Locust run: 563 requests, **0 failures**. Aggregated avg 3562 ms, median 2300 ms, p95 11000 ms, p99 25000 ms; `POST …/book/` 108 requests, median 3200 ms, p95 12000 ms. SQL check afterwards: **20 active bookings on the 20-seat LOADTEST event and 0 seats with more than one active booking.** These latencies are high and were measured on a laptop with all services plus Locust sharing one machine; they should be re-measured on the server before being quoted as performance claims. An earlier Locust run failed (`JSONDecodeError`, 100% failures, ~20 s responses) and was traced to `ALLOWED_HOSTS` lacking `web`; fixed.

---

## 9. Infrastructure & Deployment

**Docker (dev):** `docker-compose.yml` services `db` (Postgres 16, healthcheck with `start_period: 30s`), `redis`, `web`, `worker`, `beat`, plus `locust` under profile `load`. `Dockerfile` uses `python:3.12-slim`.

**Docker (prod):** `docker-compose.prod.yml` runs Gunicorn, restart policies, JSON-file log rotation (`max-size 10m`, `max-file 5`), web bound to `127.0.0.1` only, no db/redis ports published. Config comes from `.env.prod` (template `.env.prod.example`; real file git-ignored). Required: `SECRET_KEY` ≥ 32 chars (checked), `ALLOWED_HOSTS`, `NUM_PROXIES`, `USE_HTTPS`, `LOG_LEVEL`, `LOG_JSON`, DB/Redis settings, `PAYMENT_WEBHOOK_SECRET`.

**Settings:** one `config/settings.py` driven by environment variables (no separate prod settings file). `ALLOWED_HOSTS` must include `web` for the Locust container.

**CI:** `.github/workflows/ci.yml` — Postgres service, `manage.py check`, `makemigrations --check`, `pytest`. Result [UNKNOWN].

**Nginx:** not installed anywhere. [PROPOSED]

**Production deployment status: NOT DEPLOYED.** No server exists as far as the conversation shows. The owner generated an SSH key `~/.ssh/ticketing_vps` (public key ends in comment `ticketing-vps`) and, once, ran server-setup commands on his laptop with the literal placeholder `SERVER_IP`; they failed. He was told to verify nothing was created locally (`getent passwd deploy`) — the result was never reported. [UNKNOWN] Provider, IP and domain are all [UNKNOWN].

**Planned deployment sequence [PROPOSED]:** create Ubuntu 24.04 VPS with 2 GB RAM → create `deploy` user, SSH key-only login, ufw, unattended-upgrades, swap → install Docker → clone repo, write `.env.prod` on the server → `docker compose -f docker-compose.prod.yml up -d` → Nginx → domain + Let's Encrypt → CI/CD → rerun Locust against the server and put real numbers in the README.

---

## 10. Known Issues & Pending Work

**Known issues**
- Push state is unclear: the owner reported two different "last pushed" commits (`Add booking rules, per-user limit and paginated upcoming-event list`, later `Add production setup: Gunicorn, WhiteNoise, health check, prod compose`). Local-only work may exist: `NUM_PROXIES` proxy fix + `test_client_ip.py`, structured logging + `test_logging.py`, README updates. Check `git status` and `git log origin/main..`.
- Tests slow, cause unmeasured.
- Load-test latencies are high (see §8); likely caused by dev conditions, not proven.
- Dev `SECRET_KEY` is short (JWT warning).
- Swagger is thin for plain `APIView`s.
- GitHub 2FA status unknown (GitHub deadline mentioned: 2026-11-24).
- WSL notes: run `sudo service docker start` after each Ubuntu restart; files created inside containers are root-owned (use `docker compose exec -u $(id -u):$(id -g)` or `-u root … chown -R`); never `pip install` on the host — edit `requirements.txt` and `docker compose up -d --build`; write `requirements.txt` with `printf '%s\n' …` (glued lines happened before).

**Do NOT treat as done**
- Production deployment, Nginx, domain, HTTPS, CD.
- Refunds (status `refund_required` only marks the need).
- Real payment gateway (only `FakeGateway`).
- Cancellation emails.
- Any frontend.
- Backups and restore test.
- Organizer dashboard / reports.
- Wallet feature (discussed as an alternative idea, never built).
- CI green status, and passing status of `test_client_ip.py` / `test_logging.py`.

**Proposed improvements [PROPOSED]:** deploy script, backup script with restore test, `extend_schema` on plain APIViews, pytest speed-up (MD5 hasher in tests, `--durations`), refund flow, cancellation emails, organizer reports.

---

## 11. Development Instructions

Commands are the ones used in the conversation; run from `~/projects/ticketing`.

```bash
# Start Docker after each Ubuntu/WSL restart
sudo service docker start

# Run the stack (dev)
cp .env.example .env            # first time; fill values
docker compose up -d --build

# Migrations
docker compose exec web python manage.py makemigrations
docker compose exec web python manage.py migrate

# Create admin
docker compose exec web python manage.py createsuperuser

# Tests
docker compose exec web pytest
docker compose exec web pytest --durations=20      # find slow tests

# Race demo / load test
docker compose exec -u $(id -u):$(id -g) web python manage.py race_test
docker compose exec -u $(id -u):$(id -g) web python manage.py load_prepare --users 200 --seats 20
docker compose --profile load run --rm locust

# Django shell
docker compose exec web python manage.py shell
```

API: `http://localhost:8000/api/docs/`. [exact `.env` variable names: see `.env.example`]

**Adding a feature (project conventions)**
1. Put business rules and locking in a function in the app's `services.py`; raise a specific exception class.
2. Keep the view thin: authenticate, call the service, map exceptions (404 for ownership/not found, 409 for state conflict).
3. If it touches availability, take locks in the order user → seat and rely on the DB constraint as the backstop.
4. Side effects go in `transaction.on_commit`.
5. Never cache seat availability; bump the cache version when event data changes.
6. Add a test (and a concurrency test with `transaction=True` if it races), run `makemigrations --check`, then `pytest`.
7. Add `extend_schema` so Swagger is accurate.

---

## 12. Current Project Status

**Where it stands.** Feature-complete backend for the planned scope: auth, events, seats, booking with concurrency protection, hold expiry, payments with signed idempotent webhooks, caching, throttling, tests (59 confirmed passing at last report), load test evidence, docs, production Docker config. The code runs locally; it has never run on a server.

**Last change worked on.** Deployment was being restarted from scratch. The owner had just been given Step 1 (create the VPS and test SSH). Immediately before that, local changes for the proxy fix, structured logging and README were written; whether they are committed and pushed is [UNKNOWN].

**Suggested next steps [PROPOSED], in order**
1. `git status` / `git log`; commit and push pending work (never `.env.prod`); check CI.
2. Run full `pytest` and confirm the two unconfirmed test files pass.
3. Create the VPS, harden it, deploy with `docker-compose.prod.yml`, add Nginx, domain, HTTPS.
4. Re-run Locust on the server and update the README with real numbers.
5. Backup script and restore test; then optional features (refunds, cancellation emails, dashboard).

**Owner working style (useful for whoever continues with him):** Arabic speaker (dialect), wants short steps, no exercises, explanations "one small piece at a time" when confused, honest criticism welcome. Files and commands should be exact; replace whole files rather than patching when something breaks.
