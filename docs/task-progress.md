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
