import threading
from datetime import timedelta

import pytest
from django.db import connection, transaction
from django.utils import timezone

from events.models import Booking, Event, Seat
from events.services import book_seat
from events.tasks import release_expired_holds
from payments.models import Payment
from payments.services import start_payment
from users.models import User

URL = "/api/payments/"


@pytest.fixture
def booking(attendee, seat):
    return book_seat(attendee, seat.id)


def test_start_payment_returns_the_payment_with_the_seat_price(auth, attendee, booking):
    response = auth(attendee).post(URL, {"booking_id": booking.id}, format="json")

    assert response.status_code == 201
    assert response.json()["amount"] == "20.00"
    assert response.json()["status"] == "pending"


def test_cannot_start_a_payment_for_someone_elses_booking(auth, attendee2, booking):
    response = auth(attendee2).post(URL, {"booking_id": booking.id}, format="json")

    assert response.status_code == 404
    assert not Payment.objects.exists()


def test_cannot_start_a_payment_for_a_lapsed_hold(auth, attendee, booking):
    Booking.objects.filter(id=booking.id).update(
        hold_expires_at=timezone.now() - timedelta(seconds=1)
    )

    response = auth(attendee).post(URL, {"booking_id": booking.id}, format="json")

    assert response.status_code == 409


@pytest.mark.parametrize("value", [None, "1", True, 1.5])
def test_booking_id_must_be_an_integer(auth, attendee, value):
    response = auth(attendee).post(URL, {"booking_id": value}, format="json")

    assert response.status_code == 400


def test_the_expiry_task_releases_lapsed_holds(booking):
    Booking.objects.filter(id=booking.id).update(
        hold_expires_at=timezone.now() - timedelta(seconds=1)
    )

    assert release_expired_holds() == "expired 1 holds"


@pytest.mark.django_db(transaction=True)
def test_starting_a_payment_does_not_lock_the_seat():
    """book_seat locks seat then booking, so start_payment must not take the seat after the booking."""
    organizer = User.objects.create_user("o", "o@test.com", "pass12345", role="organizer")
    user = User.objects.create_user("b", "b@test.com", "pass12345")
    event = Event.objects.create(
        organizer=organizer, title="Lock", venue="Hall",
        starts_at=timezone.now() + timedelta(days=30),
    )
    seat = Seat.objects.create(event=event, label="A1", price=10)
    booking = book_seat(user, seat.id)

    def start():
        try:
            start_payment(user, booking.id)
        finally:
            connection.close()

    thread = threading.Thread(target=start)
    with transaction.atomic():
        Seat.objects.select_for_update().get(id=seat.id)
        thread.start()
        thread.join(timeout=10)
        blocked = thread.is_alive()
    thread.join(timeout=10)

    assert not blocked
