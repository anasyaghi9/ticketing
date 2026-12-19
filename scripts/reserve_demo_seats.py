"""Marks about 40% of the seats of the demo events as already booked, so the seat map looks lived in.

Run it inside the web container (it only adds rows, never deletes):
    python manage.py shell < scripts/reserve_demo_seats.py

Only events owned by "demo_organizer" (see seed_demo.py) are touched. The bookings belong to the
user "demo_attendee", which has no usable password. They are confirmed bookings with no payment record.
Safe to run twice: it only adds what is missing to reach 40% per event.
To release the seats, cancel those bookings in the admin (Bookings, filter by user demo_attendee).
"""
from django.db import transaction

from events.models import Booking, Event, Seat
from users.models import User

SHARE = 0.40

attendee, created = User.objects.get_or_create(
    username="demo_attendee",
    defaults={"email": "demo-attendee@example.com", "role": User.Role.ATTENDEE},
)
if created:
    attendee.set_unusable_password()
    attendee.save()

active = [Booking.Status.PENDING, Booking.Status.CONFIRMED]
total_added = 0
for ev in Event.objects.filter(organizer__username="demo_organizer").order_by("id"):
    seats = list(Seat.objects.filter(event=ev).order_by("id"))
    taken_ids = set(Booking.objects.filter(seat__event=ev, status__in=active).values_list("seat_id", flat=True))
    target = round(len(seats) * SHARE)
    need = target - len(taken_ids)
    free = [s for s in seats if s.id not in taken_ids]
    if need <= 0 or not free:
        print(f"{ev.title}: {len(taken_ids)}/{len(seats)} already booked")
        continue
    need = min(need, len(free))
    picks = [free[int(i * len(free) / need)] for i in range(need)]  # spread across the map
    with transaction.atomic():
        Booking.objects.bulk_create(
            Booking(user=attendee, seat=s, status=Booking.Status.CONFIRMED) for s in picks
        )
    total_added += need
    print(f"{ev.title}: +{need} -> {len(taken_ids) + need}/{len(seats)} booked")
print(f"bookings added: {total_added}")
