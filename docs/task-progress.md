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
