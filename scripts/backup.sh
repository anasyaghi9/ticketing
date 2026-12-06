#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/ticketing}"
KEEP_DAYS="${KEEP_DAYS:-14}"
C="${COMPOSE:-docker compose -f docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"

PGU=$(grep '^POSTGRES_USER=' "$ENV_FILE" | cut -d= -f2-)
PGD=$(grep '^POSTGRES_DB=' "$ENV_FILE" | cut -d= -f2-)

# dumps hold personal data and password hashes: readable by their owner only
umask 077
mkdir -p "$BACKUP_DIR"

# cron and deploy.sh can overlap: allow one backup at a time (where flock exists)
if command -v flock > /dev/null; then
  exec 9> "$BACKUP_DIR/.backup.lock"
  flock -n 9 || { echo "Another backup is already running" >&2; exit 1; }
fi

F="$BACKUP_DIR/ticketing_$(date +%Y%m%d_%H%M%S).dump"

trap 'rm -f "$F.tmp"' EXIT  # never leave a half-written dump behind

$C exec -T db pg_dump -U "$PGU" -d "$PGD" -Fc > "$F.tmp"

$C exec -T db pg_restore --list < "$F.tmp" > /dev/null

mv "$F.tmp" "$F"

find "$BACKUP_DIR" -name 'ticketing_*.dump' -mtime +"$KEEP_DAYS" -delete

echo "OK $F ($(du -h "$F" | cut -f1))"
