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
- `config/`: settings, URLs, Celery app, health check, JSON logging
- `scripts/`, `deploy/`, `docker-compose.prod.yml`: production operations (these target production)
- `events/management/commands/`: `race_test`, `load_prepare`, `seed_perf` (development only)

## Booking invariants

- At most one `pending` or `confirmed` booking per seat (partial unique index `unique_active_booking_per_seat`).
- `book_seat` locks the user row, then the seat row.
- A hold lasts 10 minutes; a user may hold at most 4 seats per event.
- At most one `pending` payment per booking; webhook `event_id` is unique.
- A pending payment is handed to the gateway once (`Payment.submitted_at`). Lock order for payments: booking, then payment.
- A success callback confirms only a `pending` booking with a live hold; otherwise the payment becomes `refund_required`.

## API defaults

- Endpoints require login unless the view opts out.
- Rate limits: login 10/min and registration 5/min per IP; booking 30/min and payments 20/min per user.
- Lists (`/api/events/`, `/api/events/my-bookings/`) are paginated.

## Open business decisions

- Cancelling a paid (`confirmed`) booking: forbid it, or allow it and mark the payment for refund, with what time limits? Today it is allowed, the payment stays `succeeded`, and `paid_booking_cancelled` is logged.
- Refund processing for `refund_required` payments is not implemented.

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

## Progress log

Work done from `task-plan.md` is recorded in [`../task-progress.md`](../task-progress.md).
