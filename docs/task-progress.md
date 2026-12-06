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

**Needs a business decision (not changed):** what cancelling a paid booking should do. Only a `paid_booking_cancelled` warning was added. *Resolved later: paid bookings can't be cancelled; that warning no longer exists (see the follow-up sections).*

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

## Phase 6: final verification

**Found during final review and fixed:** `start_payment` locked the joined seat row after the booking row, the reverse of `book_seat`'s order (deadlock risk). A new test failed before the fix and passes after it. Added direct tests for the start-payment API and the expiry task.

**Verification (ticketing-dev)**
- `pytest`: 134 passed. `check`: no issues. `makemigrations --check`: no changes. All migrations applied. `pip check`: clean.
- End-to-end over HTTP with the real worker (before the seat-lock fix): register, login, create event and seats, book, start payment, pay (202), repeat pay (409), callback confirmed the booking, confirmation email printed, cancelling the paid booking logged `paid_booking_cancelled`.
- Coverage, measured before the last tests were added: 84% of `config`, `events`, `payments`, `users`. Uncovered: `load_prepare` and `seed_perf` commands, and a few error branches (malformed webhook payloads, deleting an event that has bookings).

## Remaining risks and open items

*Rewritten 2026-12-06: this is the current list. The phase sections above and below record what was true when each was written.*

1. Refunds for `refund_required` payments are manual; there is no "refunded" status.
2. The gateway is simulated and chosen in `config/settings.py`, so the production stack accepts the test card. A real one needs provider idempotency keys and handling of unknown outcomes.
3. Latency varies far too much on the shared development machine to compare runs; the earlier slowness was never explained (see the load test table below).
4. Needs a decision or a real deployment: CORS origins, HTTPS and a higher HSTS value, public `/api/docs/` and `/api/schema/`, refresh token rotation, revocation and logout, an off-server copy of the backups, a real e-mail provider.
5. A confirmed booking counts toward the 4-seat limit permanently; whether to allow refunds or organizer cancellations is undecided.
6. The development `SECRET_KEY` is shorter than 32 bytes (JWT warning). `.env` was not changed.
7. CI has not run on this branch (nothing pushed). Nothing was deployed.

## Follow-up: confirmed business policies

Resolves open item 1 and confirms item 2 of the list above.

- **Paid bookings cannot be cancelled.** `cancel_booking` raises `PaidBookingNotCancellable`; the API answers `409`. The `paid_booking_cancelled` warning from Phase 3 is gone.
- **Late success never confirms.** Already true for pending payments. Fixed: a success after expiry for a payment first reported as failed was `ignored`; it is now `refund_required`.
- No schema change and no migration. No data was rewritten.
- Tests: `tests/test_business_policies.py`; two older tests updated because they asserted the previous cancellation behaviour.

## Review, hardening and deployment readiness (2026-12-05, uncommitted)

**Payments.** A success after a failure confirms a live hold. A second success for a paid booking, and any success for a cancelled booking, becomes `refund_required`. Settled payments are never changed. Tests: `tests/test_payment_edge_cases.py` (13 failed before the change).

**Security and reliability.** Refresh for a deleted user and a NUL byte in a webhook `event_id` returned 500; now 401 and 400. The e-mail address was removed from the Celery task result. `load_prepare` and `seed_perf` refuse to run with `DEBUG` off. Containers run as uid 1000. Redis has a health check. Nginx limits admin login attempts. Indirect dependencies are pinned. `pip-audit` reported no known vulnerabilities. CI token is read-only.

**Load test** (Locust, 100 users, 30 s, 200 tokens, 20 seats, shared WSL machine with a second stack running):

| Run | Requests | Failures | Median | p95 |
|---|---|---|---|---|
| `runserver`, after hours idle | 6 | 6 (connection reset) | 9.6 s | 12 s |
| `runserver`, warmed up | 2602 | 0 | 38 ms | 230 ms |
| Gunicorn, 3 workers | 539 | 0 | 59 ms | 16 s |

No seat was double booked and no user exceeded the limit; the two successful runs each ended with 20 active bookings on 20 seats. Results vary far too much between runs on this machine to compare with earlier figures, or `runserver` with Gunicorn. The cause of the failed run and of the slow tail was not isolated.

**Backups.** `backup.sh` and `restore_test.sh` were changed and, on 2026-12-05, both completed successfully against the isolated `ticketing-dev` environment only (exit 0; `OK`, then `RESTORE OK`).

- Backup: written to a new, empty temporary folder (mode 700); the dump is 60K, mode 600, and no `.tmp` file was left behind. `pg_restore --list` listed data for 15 tables.
- Restore: into a temporary PostgreSQL container with no network and in-memory storage, with `pg_restore --exit-on-error`. Migration history and both key unique indexes (`unique_active_booking_per_seat`, `one_pending_payment_per_booking`) were present. Row counts matched the dev database before and after: users 831, events 7, seats 86, bookings 69, payments 3, webhook events 3.
- Nothing else changed: containers, volumes, the existing backup directory, the dev database and the working tree were identical before and after, and the temporary restore container was removed by the script.
- **Limits:** compared row counts only, not row contents; failure cases (corrupt dump, interrupted backup) were not tested; the dev database is small and the restore runs in memory, so a larger dump needs enough free RAM. **Production was not accessed: no production backup or restore was run or tested**, and the scripts on the server were not exercised.

**Final verification** (`ticketing-dev`): focused tests 137 passed; full suite 187 passed. `check`: no issues. `makemigrations --check`: no changes. No pending migrations. Schema validates with no warnings and matches `docs/openapi.json`. Worker answers ping with all three tasks registered; Beat runs the expiry task every minute. An HTTP run through the live worker covered a declined and a successful payment, repeat submission (409), the confirmation e-mail task and refusal to cancel the paid booking. `check --deploy` with production flags: W005 and W021 only. Nginx file tested in a temporary container. CI has not run remotely.

## Final review and hardening (2026-12-06, uncommitted)

Resolves every actionable finding of the final code review.

**Business rules.** A submitted payment without a result blocks cancelling (`PaymentInProgress`, `409`); a definitive failure, or a hand-off the gateway never accepted, unblocks it; a timeout or lost callback is not read as a failure. Django admin is read-only for bookings (as for payments and webhook events): no add, change, delete or bulk delete. Tests: `tests/test_cancel_pending_payment.py` (including threaded races of card submission, failure callback and claim against cancellation), `tests/test_admin_rules.py`.

**Security and configuration.** `NUM_PROXIES=1` is set for `web` in `docker-compose.prod.yml`. `PAYMENT_WEBHOOK_SECRET` must be 32 characters or more when `DEBUG` is off. Token refresh is limited to 30/min per IP. `HSTS_SECONDS` (default 3600, only with `USE_HTTPS`); the handover notes say when raising it is safe. HSTS and HTTPS were not enabled.

**Documentation and API.** `/api/auth/refresh/` documents 400, 401 and 429; README, handover notes, OpenAPI and this file were reconciled (the old risk list above was rewritten).

**Reliability.** Warning `webhook_failure_on_settled_payment` for a failure reported after money was recorded. `restore_test.sh` says so when no backup exists. `backup.sh` allows one run at a time (`flock`). `load_prepare` and `seed_perf` delete only the accounts and events they create, all or nothing, and refuse to delete payments. Test helper `wait_until_blocked` is a fixture and only counts sessions blocked by the test. The production image no longer contains `pytest` (`requirements-dev.txt`, build argument `INSTALL_DEV`, set by the dev compose file). CI also builds the production image and audits dependencies. No image-level health check was added: the web service has a compose health check, and one for the worker would slow `deploy.sh --wait` and spawn a Python process every interval.

**Verification** (`ticketing-dev` only): full suite 231 passed; `check` no issues; `makemigrations --check` no changes; no pending migrations; schema validates with no warnings; worker answers ping with its three tasks and Beat is running; `pip check` clean and installed packages equal the two requirements files; `pip-audit` found no known vulnerabilities; `check --deploy` with production flags warns only W005 and W021. Both images were built: the dev image has `pytest`, the production-style image does not, and both run as uid 1000, pass `manage.py check` and can `collectstatic`. Shell scripts pass `bash -n`; workflow and compose files parse. Backup and restore were verified for real on 2026-12-05 (see above); since then only the lock, the empty-folder message and tests changed, covered by `tests/test_scripts.py` with a stand-in for Docker.

**Not run.** The CI workflow (needs GitHub; no push). `backup.sh` and `restore_test.sh` against the real dev database after these last edits. Nginx was last tested on 2026-12-05 and is unchanged since. No load test was repeated. Nothing touched production.
