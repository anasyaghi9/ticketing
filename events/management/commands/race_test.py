import threading
import time
from collections import Counter
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, connection
from django.utils import timezone

from events.models import Booking, Event, Seat
from events.services import ACTIVE, HOLD_MINUTES, SeatNotAvailable, book_seat
from users.models import User

THREADS = 20
OK = "ok"
CLEAN = "SeatNotAvailable (clean)"
DATABASE = "IntegrityError (caught by DB)"


def unsafe_book(user, seat_id):
    """book_seat without the row locks, to show what the database constraint catches."""
    seat = Seat.objects.get(id=seat_id)
    if Booking.objects.filter(seat=seat, status__in=ACTIVE).exists():
        raise SeatNotAvailable()
    time.sleep(0.05)  # widen the gap between the check and the write
    return Booking.objects.create(
        user=user,
        seat=seat,
        hold_expires_at=timezone.now() + timedelta(minutes=HOLD_MINUTES),
    )


def run_race(book_fn, users, seat_id):
    results = []
    barrier = threading.Barrier(len(users))

    def worker(user):
        try:
            barrier.wait()
            book_fn(user, seat_id)
            results.append(OK)
        except SeatNotAvailable:
            results.append(CLEAN)
        except IntegrityError:
            results.append(DATABASE)
        except Exception as exc:
            results.append(f"unexpected {type(exc).__name__}: {exc}")
        finally:
            connection.close()

    threads = [threading.Thread(target=worker, args=(u,)) for u in users]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return Counter(results)


class Command(BaseCommand):
    help = "Race test: many users try to book the same seat at once (development only)"

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("race_test writes test data: run it with DEBUG on, never in production.")

        organizer, _ = User.objects.get_or_create(
            username="race_org",
            defaults={"email": "race_org@test.com", "role": User.Role.ORGANIZER},
        )
        users = [
            User.objects.get_or_create(
                username=f"race{i}", defaults={"email": f"race{i}@test.com"}
            )[0]
            for i in range(THREADS)
        ]

        failures = []
        for name, fn in [("WITHOUT lock", unsafe_book), ("WITH lock", book_seat)]:
            counts, active = self.race(organizer, users, fn)

            self.stdout.write(f"\n=== {name} ({THREADS} threads) ===")
            for k, v in counts.items():
                self.stdout.write(f"  {k}: {v}")
            self.stdout.write(f"  active bookings in DB: {active}")

            if active != 1 or counts[OK] != 1:
                failures.append(f"{name}: expected exactly one booking")
            if any(k not in (OK, CLEAN, DATABASE) for k in counts):
                failures.append(f"{name}: unexpected errors")
            if fn is book_seat and counts[CLEAN] != THREADS - 1:
                failures.append(f"{name}: every loser should be rejected cleanly")

        if failures:
            raise CommandError("; ".join(failures))
        self.stdout.write("\nPASSED: no double booking.")

    def race(self, organizer, users, book_fn):
        event = Event.objects.create(
            organizer=organizer, title="Race", venue="Hall",
            starts_at=timezone.now() + timedelta(days=1),
        )
        try:
            seat = Seat.objects.create(event=event, label="A1", price=10)
            counts = run_race(book_fn, users, seat.id)
            return counts, Booking.objects.filter(seat=seat, status__in=ACTIVE).count()
        finally:
            Booking.objects.filter(seat__event=event).delete()
            event.delete()
