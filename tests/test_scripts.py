"""The backup and restore scripts, run against a stand-in for `docker compose`.

Nothing here needs Docker or a database: the stand-in prints a fake dump, and the
restore script is only run in the cases where it stops before it would start a container.
"""
import os
import shutil
import subprocess
import time
from pathlib import Path

import pytest
from django.conf import settings

SCRIPTS = Path(settings.BASE_DIR) / "scripts"

FAKE_COMPOSE = """#!/usr/bin/env bash
case "$*" in
  *pg_dump*)
    [ -z "${FAKE_SLEEP:-}" ] || sleep "$FAKE_SLEEP"
    [ -z "${FAKE_FAIL:-}" ] || { echo "pg_dump failed" >&2; exit 3; }
    echo "PGDMP fake dump" ;;
  *pg_restore*) cat > /dev/null ;;
esac
"""


@pytest.fixture
def backup_env(tmp_path):
    (tmp_path / "fake_compose.sh").write_text(FAKE_COMPOSE)
    (tmp_path / "env").write_text("POSTGRES_USER=u\nPOSTGRES_DB=d\n")
    folder = tmp_path / "backups"
    env = {
        key: value for key, value in os.environ.items()
        if key not in ("BACKUP_DIR", "KEEP_DAYS", "COMPOSE", "ENV_FILE", "FAKE_SLEEP", "FAKE_FAIL")
    }
    env.update(
        BACKUP_DIR=str(folder),
        ENV_FILE=str(tmp_path / "env"),
        COMPOSE=f"bash {tmp_path / 'fake_compose.sh'}",
    )
    return folder, env


def run(script, env, *args):
    return subprocess.run(
        ["bash", str(SCRIPTS / script), *args],
        env=env, capture_output=True, text=True, timeout=60,
    )


def dumps(folder):
    return sorted(folder.glob("ticketing_*.dump"))


def test_a_backup_is_written_for_its_owner_only(backup_env):
    folder, env = backup_env

    result = run("backup.sh", env)

    assert result.returncode == 0, result.stderr
    [dump] = dumps(folder)
    assert dump.stat().st_mode & 0o777 == 0o600
    assert not list(folder.glob("*.tmp"))


def test_a_failed_backup_leaves_nothing_and_keeps_old_dumps(backup_env):
    folder, env = backup_env
    folder.mkdir()
    old = folder / "ticketing_20200101_000000.dump"
    old.write_text("old")
    month_ago = time.time() - 30 * 86400
    os.utime(old, (month_ago, month_ago))

    result = run("backup.sh", {**env, "FAKE_FAIL": "1"})

    assert result.returncode != 0
    assert not list(folder.glob("*.tmp"))
    assert dumps(folder) == [old]  # nothing is pruned unless a new backup succeeded


def test_old_dumps_are_pruned_after_a_successful_backup(backup_env):
    folder, env = backup_env
    folder.mkdir()
    old, recent = folder / "ticketing_20200101_000000.dump", folder / "ticketing_20261201_000000.dump"
    for dump in (old, recent):
        dump.write_text("x")
    month_ago = time.time() - 30 * 86400
    os.utime(old, (month_ago, month_ago))

    assert run("backup.sh", env).returncode == 0

    assert old not in dumps(folder) and recent in dumps(folder) and len(dumps(folder)) == 2


@pytest.mark.skipif(shutil.which("flock") is None, reason="flock is not installed")
def test_two_backups_cannot_run_at_once(backup_env):
    folder, env = backup_env
    first = subprocess.Popen(
        ["bash", str(SCRIPTS / "backup.sh")], env={**env, "FAKE_SLEEP": "4"},
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    )
    try:
        deadline = time.monotonic() + 15
        while not list(folder.glob("*.tmp")) and time.monotonic() < deadline:
            time.sleep(0.1)
        assert list(folder.glob("*.tmp")), "the first backup never started"

        second = run("backup.sh", env)
    finally:
        first_out, first_err = first.communicate(timeout=60)

    assert second.returncode == 1
    assert "already running" in second.stderr
    assert first.returncode == 0, first_err
    assert len(dumps(folder)) == 1


def test_restore_says_so_when_there_is_no_backup(tmp_path):
    result = run("restore_test.sh", {**os.environ, "BACKUP_DIR": str(tmp_path)})

    assert result.returncode == 1
    assert "no backup found" in result.stdout


@pytest.mark.parametrize("kind", ["missing", "empty"])
def test_restore_rejects_an_unusable_file(tmp_path, kind):
    target = tmp_path / "ticketing_x.dump"
    if kind == "empty":
        target.write_text("")

    result = run("restore_test.sh", {**os.environ, "BACKUP_DIR": str(tmp_path)}, str(target))

    assert result.returncode == 1
    assert "no usable dump" in result.stdout
