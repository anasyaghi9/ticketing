#!/usr/bin/env bash
# Prove that a backup can be restored, without touching any running database:
# the dump goes into a throwaway PostgreSQL with no network, held in memory.
# Usage: restore_test.sh [dump file]   (default: the newest dump in BACKUP_DIR)
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/ticketing}"
PG_IMAGE="${PG_IMAGE:-postgres:16}"

if [ $# -ge 1 ]; then
  FILE="$1"
else
  shopt -s nullglob
  dumps=("$BACKUP_DIR"/ticketing_*.dump)
  [ ${#dumps[@]} -gt 0 ] || { echo "RESTORE FAILED: no backup found in '$BACKUP_DIR'"; exit 1; }
  FILE=$(ls -1t "${dumps[@]}" | sed -n 1p)  # sed, not head: no early pipe close
fi
[ -f "$FILE" ] && [ -s "$FILE" ] || { echo "RESTORE FAILED: no usable dump at '$FILE'"; exit 1; }

NAME="ticketing-restore-test-$$"
trap 'docker rm -f "$NAME" > /dev/null 2>&1 || true' EXIT

docker run -d --name "$NAME" --network none \
  --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_HOST_AUTH_METHOD=trust "$PG_IMAGE" > /dev/null

# -h: the temporary server used during initialisation has no TCP listener
for _ in $(seq 1 60); do
  docker exec "$NAME" pg_isready -q -h 127.0.0.1 -U postgres && break
  sleep 1
done

docker exec -i "$NAME" pg_restore -h 127.0.0.1 -U postgres -d postgres \
  --no-owner --no-privileges --exit-on-error < "$FILE"

query() { docker exec "$NAME" psql -h 127.0.0.1 -U postgres -d postgres -tA -v ON_ERROR_STOP=1 -c "$1"; }
fail() { echo "RESTORE FAILED: $1 ($FILE)"; exit 1; }

[ "$(query 'select count(*) from django_migrations')" -gt 0 ] || fail "no migration history"

for index in unique_active_booking_per_seat one_pending_payment_per_booking; do
  [ "$(query "select count(*) from pg_indexes where indexname = '$index'")" = 1 ] \
    || fail "missing index $index"
done

for table in users_user events_event events_seat events_booking payments_payment payments_webhookevent; do
  rows=$(query "select count(*) from $table") || fail "cannot read $table"
  echo "  $table: $rows rows"
done

echo "RESTORE OK: $FILE"
