"""Staff cannot change bookings or payments around the rules the services enforce."""
from unittest.mock import patch

import pytest

from events.models import Booking
from events.services import book_seat
from payments.models import Payment
from payments.services import process_webhook, start_payment

pytestmark = pytest.mark.django_db


@pytest.fixture
def paid_booking(attendee, seat):
    payment = start_payment(attendee, book_seat(attendee, seat.id).id)
    with patch("payments.services.send_booking_confirmation"):
        process_webhook("evt_paid", str(payment.reference), "succeeded")
    return Booking.objects.get(id=payment.booking_id)


def url(name, *args):
    from django.urls import reverse

    return reverse(f"admin:events_booking_{name}", args=args)


def test_staff_can_read_bookings(admin_client, paid_booking):
    assert admin_client.get(url("changelist")).status_code == 200
    assert admin_client.get(url("change", paid_booking.id)).status_code == 200


def test_staff_cannot_add_a_booking(admin_client, attendee, seat):
    assert admin_client.get(url("add")).status_code == 403
    response = admin_client.post(
        url("add"), {"user": attendee.id, "seat": seat.id, "status": "confirmed"}
    )

    assert response.status_code == 403
    assert not Booking.objects.exists()


@pytest.mark.parametrize("new_status", ["cancelled", "expired", "pending"])
def test_staff_cannot_change_a_paid_booking(admin_client, paid_booking, new_status):
    response = admin_client.post(
        url("change", paid_booking.id),
        {"user": paid_booking.user_id, "seat": paid_booking.seat_id, "status": new_status},
    )

    assert response.status_code == 403
    paid_booking.refresh_from_db()
    assert paid_booking.status == Booking.Status.CONFIRMED


def test_staff_cannot_delete_bookings_one_by_one_or_in_bulk(admin_client, paid_booking):
    assert admin_client.post(url("delete", paid_booking.id), {"post": "yes"}).status_code == 403
    admin_client.post(
        url("changelist"),
        {"action": "delete_selected", "_selected_action": [paid_booking.id], "post": "yes"},
    )

    assert Booking.objects.filter(id=paid_booking.id, status="confirmed").exists()
    assert Payment.objects.filter(booking=paid_booking, status="succeeded").exists()
