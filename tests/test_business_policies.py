"""Confirmed business policies (2026-12-05).

1. A paid booking cannot be cancelled.
2. A successful payment received after the 10-minute hold has run out never confirms
   the booking; the payment becomes refund_required, even if the seat is still free.
"""
import hashlib
import hmac
import json
import threading
from datetime import timedelta
from unittest.mock import patch

import pytest
from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone

from events.models import Booking, Event, Seat
from events.services import (
    BookingNotCancellable,
    PaidBookingNotCancellable,
    book_seat,
    cancel_booking,
    expire_holds,
)
from payments.models import Payment, WebhookEvent
from payments.services import process_webhook, start_payment
from users.models import User

pytestmark = pytest.mark.django_db

EMAIL_TASK = "payments.services.send_booking_confirmation"


@pytest.fixture
def payment(attendee, seat):
    booking = book_seat(attendee, seat.id)
    return start_payment(attendee, booking.id)


def deliver(payment, event_id, outcome="succeeded"):
    return process_webhook(event_id, str(payment.reference), outcome)


def booking_of(payment):
    return Booking.objects.get(id=payment.booking_id)


def status_of(payment):
    payment.refresh_from_db()
    return payment.status


def lapse_hold(payment, swept=False):
    Booking.objects.filter(id=payment.booking_id).update(
        hold_expires_at=timezone.now() - timedelta(seconds=1)
    )
    if swept:
        expire_holds()


def seat_is_available(client, seat):
    seats = client.get(f"/api/events/{seat.event_id}/").json()["seats"]
    return next(s["is_available"] for s in seats if s["id"] == seat.id)


def snapshot():
    return (
        list(Booking.objects.order_by("id").values()),
        list(Payment.objects.order_by("id").values()),
        list(WebhookEvent.objects.order_by("id").values()),
    )


# ---------- policy 1: paid bookings cannot be cancelled ----------

def test_api_refuses_to_cancel_a_paid_booking_and_changes_nothing(
    auth, attendee, attendee2, seat, payment
):
    deliver(payment, "evt_paid")
    before = snapshot()
    client = auth(attendee)

    for _ in range(2):  # a retry gets the same answer
        response = client.post(f"/api/events/bookings/{payment.booking_id}/cancel/")
        assert response.status_code == 409
        assert response.json() == {"detail": "Paid bookings cannot be cancelled."}

    assert snapshot() == before
    assert not seat_is_available(client, seat)
    rival = auth(attendee2).post(f"/api/events/seats/{seat.id}/book/")
    assert rival.status_code == 409


@pytest.mark.parametrize("status", [Booking.Status.CONFIRMED, Booking.Status.PENDING])
def test_either_a_confirmed_booking_or_a_successful_payment_counts_as_paid(
    attendee, payment, status
):
    # states the normal flow doesn't produce separately (for example an admin edit)
    if status == Booking.Status.PENDING:
        Payment.objects.filter(id=payment.id).update(status=Payment.Status.SUCCEEDED)
    else:
        Booking.objects.filter(id=payment.booking_id).update(status=status)

    with pytest.raises(PaidBookingNotCancellable):
        cancel_booking(attendee, payment.booking_id)

    assert booking_of(payment).status == status


def test_someone_elses_paid_booking_still_looks_missing(auth, attendee2, payment):
    deliver(payment, "evt_paid")

    response = auth(attendee2).post(f"/api/events/bookings/{payment.booking_id}/cancel/")

    assert response.status_code == 404


@pytest.mark.parametrize("outcome", [None, "failed"])
def test_an_unpaid_booking_can_still_be_cancelled(auth, attendee, seat, payment, outcome):
    if outcome:
        deliver(payment, "evt_declined", outcome)

    response = auth(attendee).post(f"/api/events/bookings/{payment.booking_id}/cancel/")

    assert response.status_code == 200
    assert seat_is_available(auth(attendee), seat)


def test_a_closed_booking_keeps_its_own_error(attendee, payment):
    cancel_booking(attendee, payment.booking_id)

    with pytest.raises(BookingNotCancellable) as caught:
        cancel_booking(attendee, payment.booking_id)

    assert not isinstance(caught.value, PaidBookingNotCancellable)


# ---------- policy 2: timing ----------

@pytest.mark.parametrize(
    "offset,expected",
    [
        (timedelta(microseconds=-1), "confirmed"),
        (timedelta(0), "refund_required"),
        (timedelta(microseconds=1), "refund_required"),
        (timedelta(days=2), "refund_required"),
    ],
)
def test_the_hold_expiry_instant_is_the_cut_off(payment, offset, expected):
    moment = booking_of(payment).hold_expires_at + offset

    with patch(EMAIL_TASK), patch("django.utils.timezone.now", return_value=moment):
        result = deliver(payment, "evt_edge")

    assert result == expected
    assert (booking_of(payment).status == Booking.Status.CONFIRMED) == (expected == "confirmed")


@pytest.mark.parametrize("swept", [False, True])
def test_late_success_on_a_free_seat_needs_a_refund_and_leaves_it_free(
    auth, attendee2, seat, payment, swept, django_capture_on_commit_callbacks
):
    lapse_hold(payment, swept)

    with patch(EMAIL_TASK) as email:
        with django_capture_on_commit_callbacks(execute=True):
            result = deliver(payment, "evt_late")

    assert result == "refund_required"
    assert status_of(payment) == Payment.Status.REFUND_REQUIRED
    assert booking_of(payment).status == Booking.Status.EXPIRED
    email.delay.assert_not_called()
    assert seat_is_available(auth(attendee2), seat)
    assert auth(attendee2).post(f"/api/events/seats/{seat.id}/book/").status_code == 201


@pytest.mark.parametrize("rival_has_paid", [False, True])
def test_late_success_never_disturbs_the_next_holder(attendee2, seat, payment, rival_has_paid):
    lapse_hold(payment)
    rival = book_seat(attendee2, seat.id)
    rival_payment = start_payment(attendee2, rival.id)
    if rival_has_paid:
        deliver(rival_payment, "evt_rival")
    rival_before = Booking.objects.filter(id=rival.id).values().get()

    assert deliver(payment, "evt_late") == "refund_required"

    assert Booking.objects.filter(id=rival.id).values().get() == rival_before
    assert booking_of(payment).status == Booking.Status.EXPIRED


def test_the_signed_webhook_answers_refund_required(api_client, payment):
    lapse_hold(payment)
    raw = json.dumps(
        {"event_id": "evt_http", "reference": str(payment.reference), "outcome": "succeeded"}
    )
    signature = hmac.new(
        settings.PAYMENT_WEBHOOK_SECRET.encode(), raw.encode(), hashlib.sha256
    ).hexdigest()

    response = api_client.post(
        "/api/payments/webhook/", data=raw,
        content_type="application/json", HTTP_X_SIGNATURE=signature,
    )

    assert response.status_code == 200
    assert response.json() == {"status": "refund_required"}


# ---------- policy 2: a success reported after a failure ----------

@pytest.mark.parametrize(
    "state,booking_status",
    [("unswept", "expired"), ("swept", "expired"), ("cancelled_then_lapsed", "cancelled")],
)
def test_success_after_expiry_needs_a_refund_even_if_the_payment_had_failed(
    attendee, payment, state, booking_status
):
    deliver(payment, "evt_declined", "failed")
    if state == "cancelled_then_lapsed":
        cancel_booking(attendee, payment.booking_id)
    lapse_hold(payment, swept=state == "swept")

    result = deliver(payment, "evt_late")

    assert result == "refund_required"
    assert status_of(payment) == Payment.Status.REFUND_REQUIRED
    assert booking_of(payment).status == booking_status


def test_a_failure_reported_after_expiry_is_just_a_failure(payment):
    lapse_hold(payment)

    assert deliver(payment, "evt_declined", "failed") == "failed"

    assert status_of(payment) == Payment.Status.FAILED
    assert booking_of(payment).status == Booking.Status.PENDING


# ---------- policy 2: retries ----------

def test_retries_of_a_late_success_change_nothing_more(payment):
    lapse_hold(payment)
    deliver(payment, "evt_late")
    before = snapshot()

    assert deliver(payment, "evt_late") == "duplicate"
    assert snapshot() == before

    assert deliver(payment, "evt_late_again") == "ignored"
    assert status_of(payment) == Payment.Status.REFUND_REQUIRED
    assert booking_of(payment).status == Booking.Status.EXPIRED


def test_a_delivery_that_failed_in_time_and_is_retried_late_needs_a_refund(payment):
    with patch("payments.services.logger.log", side_effect=RuntimeError("crash")):
        with pytest.raises(RuntimeError):
            deliver(payment, "evt_retry")
    assert not WebhookEvent.objects.exists()  # rolled back, so the gateway retries
    assert booking_of(payment).status == Booking.Status.PENDING

    lapse_hold(payment)

    assert deliver(payment, "evt_retry") == "refund_required"


@pytest.mark.parametrize(
    "event_id,expected", [("evt_paid", "duplicate"), ("evt_paid_again", "ignored")]
)
def test_a_payment_confirmed_in_time_is_not_undone_by_later_deliveries(
    payment, event_id, expected
):
    expiry = booking_of(payment).hold_expires_at
    deliver(payment, "evt_paid")

    with patch("django.utils.timezone.now", return_value=expiry + timedelta(hours=1)):
        result = deliver(payment, event_id)

    assert result == expected
    assert status_of(payment) == Payment.Status.SUCCEEDED
    assert booking_of(payment).status == Booking.Status.CONFIRMED


# ---------- policy 2: waiting for a lock past the expiry ----------

@pytest.mark.django_db(transaction=True)
def test_a_callback_that_waits_past_the_expiry_does_not_confirm(wait_until_blocked):
    organizer = User.objects.create_user("o", "o@test.com", "pass12345", role="organizer")
    user = User.objects.create_user("b", "b@test.com", "pass12345")
    event = Event.objects.create(
        organizer=organizer, title="Wait", venue="Hall",
        starts_at=timezone.now() + timedelta(days=30),
    )
    seat = Seat.objects.create(event=event, label="A1", price=10)
    booking = book_seat(user, seat.id)
    payment = start_payment(user, booking.id)
    expiry = timezone.now() + timedelta(seconds=4)
    Booking.objects.filter(id=booking.id).update(hold_expires_at=expiry)
    results = []

    def callback():
        try:
            results.append(deliver(payment, "evt_wait"))
        finally:
            connection.close()

    thread = threading.Thread(target=callback)
    with transaction.atomic():
        Booking.objects.select_for_update().get(id=booking.id)
        thread.start()
        wait_until_blocked(thread)
        assert timezone.now() < expiry  # it started waiting while the hold was valid
        while timezone.now() <= expiry:
            thread.join(timeout=0.1)
    thread.join(timeout=10)

    assert results == ["refund_required"]
    assert booking_of(payment).status == Booking.Status.EXPIRED
