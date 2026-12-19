"""Adds a few demo events with seats so a fresh database is not empty.

Run it inside the web container, never with deletes:
    python manage.py shell < scripts/seed_demo.py

Safe to run twice: events that already exist (same title, same organizer) are skipped.
All demo events belong to the user "demo_organizer", which has no usable password,
so nobody can sign in as it. To remove the demo data, delete that user in the admin
(only works while none of its seats has a booking).
"""
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from events.models import Event, Seat
from users.models import User

DEMO = [
    ("Symphony Under the Stars", "Riverside Amphitheatre", 6, "An open-air night with the city orchestra. Bring a blanket.", "ABCDE", 12, "120.00"),
    ("Neon Nights Music Festival", "Harbor Arena", 12, "Two stages, live bands and DJs until midnight.", "ABCDEF", 14, "85.00"),
    ("Dev Summit 2027", "Convention Center", 20, "A day of talks and workshops for builders and product teams.", "ABCD", 12, "75.00"),
    ("City Derby: Blue vs Gold", "National Stadium", 26, "The biggest match of the season.", "ABCDEFG", 14, "30.00"),
    ("Hamlet at the Grand Theatre", "Grand Theatre", 33, "A new staging of the classic play.", "ABCDE", 10, "60.00"),
    ("Stand-up Comedy Night", "The Comedy Cellar", 40, "Four comedians, one unforgettable evening.", "ABC", 10, "35.00"),
    ("Startup Founders Forum", "Innovation Hub", 52, "Meet founders and investors. Panels and networking.", "ABCD", 10, "50.00"),
    ("Spring Marathon and Fun Run", "Corniche Park", 64, "Full marathon, 10K and a family fun run.", "ABC", 16, "20.00"),
]

organizer, created = User.objects.get_or_create(
    username="demo_organizer",
    defaults={"email": "demo-organizer@example.com", "role": User.Role.ORGANIZER},
)
if created:
    organizer.set_unusable_password()
    organizer.save()

now = timezone.now().replace(minute=0, second=0, microsecond=0)
added = skipped = 0
for title, venue, days, desc, rows, per_row, price in DEMO:
    if Event.objects.filter(organizer=organizer, title=title).exists():
        skipped += 1
        continue
    with transaction.atomic():
        ev = Event.objects.create(
            organizer=organizer, title=title, venue=venue, description=desc,
            starts_at=(now + timedelta(days=days)).replace(hour=19),
        )
        Seat.objects.bulk_create(
            Seat(event=ev, label=f"{r}{n}", price=Decimal(price))
            for r in rows for n in range(1, per_row + 1)
        )
    added += 1
print(f"demo events added: {added}, already there: {skipped}")
