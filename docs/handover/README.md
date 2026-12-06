# Handover: current state

Last verified against the source code: 2026-12-05. When this folder and the code disagree, the code wins.

## Documents

| File | What it is |
| --- | --- |
| `README.md` (this file) | Current state, verified against the repository |
| [`main-project.md`](main-project.md) | History. The **later** report (Arabic): deployment, server operations, backups |
| [`additional-changes.md`](additional-changes.md) | History. The **earlier** report (English): design, build and load test, written before deployment |

The two file names do not describe their order or content well; they are kept so existing references keep working.

## API description

`docs/openapi.json` is the single canonical OpenAPI file. The live schema is served at `/api/schema/` and `/api/docs/`.

## Layout

- `users/`: custom user with `attendee` and `organizer` roles, registration, JWT login
- `events/`: events, seats, bookings; booking rules and locking live in `events/services.py`
- `payments/`: payments, simulated gateway, signed webhook, confirmation email task
- `config/`: settings, URLs, Celery app, health check, JSON logging, `admin.py` (read-only admin base class)
- `requirements.txt` (runtime, all pinned) and `requirements-dev.txt` (adds the test tools; the production image installs only the first)
- `scripts/`, `deploy/`, `docker-compose.prod.yml`: production operations (these target production)
- `events/management/commands/`: `race_test`, `load_prepare`, `seed_perf` (development only)

## Booking invariants

- At most one `pending` or `confirmed` booking per seat (partial unique index `unique_active_booking_per_seat`).
- `book_seat` locks the user row, then the seat row.
- A hold lasts 10 minutes; a user may hold at most 4 seats per event.
- At most one `pending` payment per booking; webhook `event_id` is unique.
- A pending payment is handed to the gateway once (`Payment.submitted_at`). Lock order for payments: booking, then payment.
- A success callback confirms only a booking that is `pending`, inside its hold and without a `succeeded` payment.
- Cancelling is refused for a `confirmed` booking, one with a `succeeded` payment, or one with a `pending` payment that was submitted (`submitted_at` set). Booking, payment and cancellation all take the booking lock first.

## API defaults

- Endpoints require login unless the view opts out.
- Rate limits: login 10/min, registration 5/min and token refresh 30/min per IP; booking 30/min and payments 20/min per user. `deploy/nginx.conf` also limits `POST /admin/login` to 10/min per IP.
- Lists (`/api/events/`, `/api/events/my-bookings/`) are paginated.

## Confirmed business policies (2026-12-05)

1. **A paid booking cannot be cancelled.** `POST /api/events/bookings/<id>/cancel/` answers `409` `{"detail": "Paid bookings cannot be cancelled."}`; booking, payment and seat are unchanged. Paid means `confirmed`, or having a `succeeded` payment.
2. **A success received once the 10-minute hold has run out never confirms.** The payment becomes `refund_required`, even if the seat is free.
3. **A submitted payment without a result blocks cancelling** (`409`, "A payment for this booking is still being processed."). A definitive failure unblocks it. A timeout or missing callback is never treated as a failure: the payment stays `pending`, and when the hold runs out the booking expires; a later success is `refund_required`.
4. **A second success for a paid booking, and a success for a cancelled booking, become `refund_required`.** Refunds stay manual.

## Webhook outcomes

| Delivery | Payment becomes | Answer |
| --- | --- | --- |
| Success; booking pending, hold running, not yet paid (also after an earlier failure) | `succeeded`, booking `confirmed` | `confirmed` |
| Success; hold run out, booking cancelled, or already paid by another payment | `refund_required` | `refund_required` |
| Failure for a pending payment | `failed` | `failed` |
| Failure for a payment that is not pending | unchanged | `ignored` |
| New event for a `succeeded` or `refund_required` payment | unchanged | `ignored` |
| Repeated `event_id` | unchanged | `duplicate` |

## Manual refunds

1. In Django admin open Payments and filter by status `refund_required`.
2. Refund the amount at the payment provider, using the payment reference.
3. Payment records are read-only and there is no "refunded" status, so record completed refunds outside the application.

Also search worker and web logs for `webhook_success_on_closed_payment`: a success was reported again for a settled payment. Check at the provider that it was not charged twice.

## Open items

- Refund processing for `refund_required` payments is not implemented (see above).
- The gateway is `FakeGateway` and e-mail goes to the console log. Neither is suitable for real customers or real money.
- No refresh token rotation, revocation or logout. No CORS. `/api/docs/` and `/api/schema/` are public.
- HSTS is one hour, without subdomains or preload (`check --deploy` warns W005 and W021). See "Raising HSTS".
- Redis has no configured persistence; queued tasks can be lost. A confirmation e-mail can be sent more than once on retry, or not at all if the broker is down.
- If the gateway task exhausts its retries, that payment can't be submitted again; the booking expires normally.
- Older data may contain bookings cancelled after payment (payment `succeeded`, booking `cancelled`). The admin filters by both.
- Django admin is read-only for bookings, payments and webhook events, so staff cannot bypass the policies there. A superuser in a Django shell, or anyone with direct database access, still can.
- A confirmed booking counts toward the 4-seat limit permanently. Whether to allow refunds or organizer cancellations is undecided.
- A claimed payment is never released by a timeout (see policy 3).

## Deployment prerequisites

`scripts/deploy.sh` deploys `origin/main`, so changes must be reviewed, committed and merged first.

1. `.env.prod` has: `DEBUG=False`; `SECRET_KEY` of 32 characters or more; a private `PAYMENT_WEBHOOK_SECRET` of 32 characters or more (the app refuses to start otherwise, and `deploy.sh` would roll back); `ALLOWED_HOSTS` including the public name, `localhost` and `web`; the `POSTGRES_*` values; (`NUM_PROXIES=1` is set for `web` by `docker-compose.prod.yml`, because without it all clients would share one rate limit). Optional: `HSTS_SECONDS`, `USE_HTTPS`, `CSRF_TRUSTED_ORIGINS`, `PAYMENT_WEBHOOK_URL`, `CELERY_BROKER_URL`, `REDIS_CACHE_URL`, `LOG_LEVEL`, `LOG_JSON`.
2. A recent backup exists and `scripts/restore_test.sh` succeeds on it.
3. Migration `payments/0003_payment_submitted_at` is applied by the `web` start command. It adds a nullable column.
4. API clients handle: paginated `/api/events/my-bookings/`, and `409` when cancelling a paid booking.
5. `deploy.sh` does not install Nginx configuration. Merge `deploy/nginx.conf` into the server's file by hand (do not overwrite TLS settings), run `nginx -t`, then reload.
6. The Redis and application containers are recreated; deploy at a quiet time.
7. Enable HTTPS (`USE_HTTPS=True` behind a TLS proxy) before real users sign in, including to the admin.
8. After deploying, check `/api/health/` and `celery -A config inspect ping` in the worker.

## Backups and restore verification

- `scripts/backup.sh` writes a `pg_dump -Fc` file readable only by its owner, checks its table of contents, and deletes dumps in the backup directory older than `KEEP_DAYS` (14). Run it daily from cron and before each deploy. Only one run proceeds at a time (`flock`; the other exits with an error, so `deploy.sh` stops rather than deploying without a backup). Pruning happens only after a new backup succeeded, so a failing job never empties the folder.
- Alert if the newest dump is more than about 26 hours old, for example `find "$BACKUP_DIR" -name 'ticketing_*.dump' -mtime -1 | grep -q .` in a daily check.
- **Off-server copy (not automated).** After each backup, copy the dump to storage outside the server, for example with `rclone` or `rsync` over SSH to an encrypted bucket or host. Use credentials that can add files but not delete them, keep at least 30 days there, and restore from that copy with `restore_test.sh` on another machine each month.
- Verify regularly with `scripts/restore_test.sh [file]`, preferably on another machine using a copied dump. It never connects to a running database: it restores into a temporary container with no network and in-memory storage, which it removes afterwards. It needs enough free RAM for the data.
- A real recovery into the live database is destructive and deliberately not scripted: stop `web`, `worker` and `beat`, restore into a new database, verify it, then switch to it.
- Dumps do not include `.env.prod` or Nginx and TLS files; back those up separately and securely.

## Raising HSTS

With `USE_HTTPS=True` the app sends `Strict-Transport-Security` for `HSTS_SECONDS` (default 3600). Browsers then refuse plain http for the host for that long, and the server cannot undo it. `docker-compose.prod.yml` and `deploy/nginx.conf` do not terminate TLS; set that up first.

Raise it only when all of these hold: HTTPS works on the final domain with a certificate that renews on its own; the site and API have worked over HTTPS for several days without fallback to http; and nothing depends on plain http except the internal health check and gateway callback, which are exempt from the redirect.

Then step up with a few days at each value: 3600, 86400 (1 day), 604800 (1 week), 2592000 (30 days), 31536000 (1 year). `includeSubDomains` and `preload` are deliberately not enabled: they affect every subdomain, and preload is practically permanent. Consider them only when every subdomain serves HTTPS.

## Local development

If a stack from `docker-compose.prod.yml` is running on the same machine, do not run a plain `docker compose up`: both files default to the project name `ticketing` and the dev stack would replace those containers. Use a separate project and an override file kept outside the repository:

```yaml
# ~/ticketing-dev.override.yml
services:
  web:
    ports: !override
      - "127.0.0.1:8001:8000"
```

```bash
DC="docker compose -p ticketing-dev -f docker-compose.yml -f $HOME/ticketing-dev.override.yml"
$DC up -d --build
$DC exec web python manage.py migrate
$DC exec web pytest
$DC stop
```

The dev compose file builds the images with the test tools (`requirements-dev.txt`); the production image has only `requirements.txt`. Outside Docker use `pip install -r requirements-dev.txt`.

```bash
```

## Progress log

Work done from `task-plan.md` is recorded in [`../task-progress.md`](../task-progress.md).
