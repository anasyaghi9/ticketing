# Task plan progress

Branch: `task/plan-phases` (starts at `ad96d0e`). Nothing here has been pushed or deployed.

## Phase 1: documentation and repository cleanup

**Decisions**
- Canonical OpenAPI file: `docs/openapi.json` (the committed location, already referenced by `README.md`). The root `openapi.json` was byte-identical to it and was moved back.
- The two handover reports are preserved. Each got a status banner listing outdated claims; `docs/handover/README.md` holds the current state.
- Some addresses and cloud identifiers in `main-project.md` were redacted before the file entered Git. Unredacted originals: `~/ticketing-handover-originals-2026-12-05/` (outside the repository).
- `CLAUDE.md` referenced a non-existent `openapi.yaml`; the references now point at real files.
- `task-plan.md` is left uncommitted.

**Changed files:** `CLAUDE.md`, `docs/handover/*.md`, `docs/task-progress.md`. `docs/openapi.json` is back to its committed content.

**Known gaps carried into Phase 4:** the spec was completed by hand because several views have no schema information, so regenerating it loses six operations.

**Verification:** referenced files exist; `docs/openapi.json` parses; a search of `docs/` and `CLAUDE.md` found none of the redacted addresses or key material.

## Phase 2: development environment

**Done:** verified the `ticketing-dev` project (own volume, web on `127.0.0.1:8001`, no pending migrations, empty broker queue) and started `worker` and `beat` there only.

**Verification**
- Registered tasks: `release_expired_holds`, `deliver_fake_webhook`, `send_booking_confirmation`.
- The first `inspect ping` failed because the worker needed about a minute to become ready; the retry succeeded.
- Hold expiry on dev fixtures (event "P2 celery check"): the stale `pending` booking became `expired`; the live hold and the `confirmed` booking were unchanged. Beat sent the task every 60 s.

**Changed files:** this log only. The dev fixtures remain in the dev database.

## Phase 3: payment and booking logic

**Fixed**
- A pending payment could be submitted repeatedly, queuing several charges. New field `Payment.submitted_at` (migration `payments/0003`) and `submit_payment()`; repeats get `409`.
- Cards could be charged for cancelled or lapsed bookings. Now `409`.
- A success webhook confirmed a lapsed hold if the expiry job had not run yet. Now `refund_required`, booking `expired`.
- A broker error while queuing the confirmation email turned a committed webhook into a 500.
- A success callback for an already closed payment was ignored silently. Still ignored, now logged as a warning.

**Decisions**
- A hold is lapsed once `hold_expires_at` has passed, as everywhere else in the code. Consequence: a callback arriving just after the 10 minutes needs a refund even if the seat is still free.
- A claimed payment is not released by a timeout. If a callback is lost, the user is unblocked when the hold expires and they book again.
- Failure to hand off to the gateway releases the claim and returns `503`. This is safe for the Celery-based simulator only.

**Needs a business decision (not changed):** what cancelling a paid booking should do. Only a `paid_booking_cancelled` warning was added.

**API changes:** `POST /api/payments/<reference>/pay/` can now return `409` (already submitted, or booking not payable) and `503`.

**Verification:** `pytest`: 89 passed (67 before, 22 new in `tests/test_payment_safety.py`, including threaded races). Migration applied to the dev database.

## Phase 4: security and API improvements

**Done**
- DRF default permission is now `IsAuthenticated`; public views opt in.
- Rate limits added: registration 5/min per IP; payment start and submit 20/min per user, combined. The numbers are a technical choice and easy to change.
- `GET /api/events/my-bookings/` is paginated (20 per page, `page_size` up to 100). **Breaking:** the response was a plain list.
- Admin: read-only `Payment` and `WebhookEvent`; `Booking` list and filters.
- With `DEBUG` off, a missing or placeholder `PAYMENT_WEBHOOK_SECRET` now stops startup (it defaulted to a value published in the repository).
- Payment endpoints returned 500 for a JSON body that is not an object (reproduced in dev); now 400.
- Password similarity validation now sees the username and email.
- Removed the duplicated `SecurityMiddleware`.
- Direct dependencies and `PyJWT` pinned to the versions in the tested image. Transitive dependencies are not pinned.
- `docs/openapi.json` is now generated from the code, with a drift test. The hand-written `servers` list is gone (the addresses are in `README.md`) so that Swagger UI never defaults to another server.

**Source of findings:** the plan mentions a "previous audit", but no audit report is in the repository. The items above come from reviewing the code.

**Not done, needs a decision or deployment access:** CORS origins, HTTPS, HSTS subdomains/preload (`check --deploy` warns W005 and W021), protection for the public `/admin/` and API docs, refresh token rotation or revocation, dependency vulnerability scan.

**Before deploying:** `.env.prod` must set a private `PAYMENT_WEBHOOK_SECRET` (not inspected).

**Verification:** dev images rebuilt with the pins, `pip check` clean; `check` clean; no missing migrations; `pytest`: 123 passed.

## Phase 5: race conditions and performance

**Fixed:** `race_test` created an event starting "now", which `book_seat` rejects, so every thread crashed. It now uses a future event, gives unlocked bookings a hold, reports unexpected errors, cleans up, exits non-zero if an invariant breaks, and refuses to run with `DEBUG` off.

**Verification (ticketing-dev only)**
- `race_test`, 3 runs: exactly one active booking each time. With the lock, 19 of 19 losers rejected cleanly. Without it, 11, 15 and 18 requests were stopped by the database constraint.
- Concurrency, payment-safety and race-command tests, 3 repeats: 26 passed each time.
- Locust (100 users, 30 s, 200 tokens, 20 seats): 251 requests, 0 failures, no 5xx in web logs. Afterwards: 20 active bookings on 20 distinct seats, no seat double booked, no user over the per-event limit.

**Performance caveat:** latency was poor (median 6.9 s, p95 21 s) and worse than the earlier README run (median about 2.3 s, 563 requests). This run used `runserver` on a 3.8 GB WSL machine with little free memory and a second stack running. The cause was not isolated and no baseline run of the old code was made, so a regression is neither shown nor ruled out.

**Not re-run:** the `seed_perf` index measurement (memory pressure on a machine also running another stack).

**Changed files:** `events/management/commands/race_test.py`, `tests/test_race_command.py`, `README.md`. The previous `loadtest/tokens.json` was restored after the run.
