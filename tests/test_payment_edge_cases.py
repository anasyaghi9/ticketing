"""Webhook outcomes beyond the happy path.

A success confirms only a booking that is still pending, inside its hold and not yet
paid. Any other money received becomes refund_required. A payment already recorded as
succeeded or refund_required is never changed again.
"""
import logging
import threading
from datetime import timedelta
from unittest.mock import patch

import pytest
from django.db import connection, transaction
from django.utils import timezone

from events.models import Booking, Event, Seat
from events.services import PaidBookingNotCancellable, book_seat, cancel_booking
from payments.models import Payment, WebhookEvent
from payments.services import (
    BookingNotPayable,
    process_webhook,
    start_payment,
    submit_payment,
)
from users.models import User

pytestmark = pytest.mark.django_db

EMAIL_TASK = "payments.services.send_booking_confirmation"
GATEWAY_TASK = "payments.gateways.deliver_fake_webhook"


@pytest.fixture
def payment(attendee, seat):
    booking = book_seat(attendee, seat.id)
    return start_payment(attendee, booking.id)


def deliver(payment, event_id, outcome="succeeded"):
    return process_webhook(event_id, str(payment.reference), outcome)


def state(payment):
    payment.refresh_from_db()
    booking = Booking.objects.get(id=payment.booking_id)
    return payment.status, booking.status


def lapse_hold(payment):
    Booking.objects.filter(id=payment.booking_id).update(
        hold_expires_at=timezone.now() - timedelta(seconds=1)
    )


# ---------- 1. failed, then successful, while the hold is valid ----------

def test_a_success_after_a_failure_confirms_a_live_hold(
    payment, django_capture_on_commit_callbacks, caplog
):
    deliver(payment, "evt_declined", "failed")

    with patch(EMAIL_TASK) as email, caplog.at_level(logging.WARNING, "payments.services"):
        with django_capture_on_commit_callbacks(execute=True):
            result = deliver(payment, "evt_success")

    assert result == "confirmed"
    assert state(payment) == ("succeeded", "confirmed")
    assert email.delay.call_count == 1
    assert "webhook_success_after_failure" in caplog.messages


def test_after_that_confirmation_the_newer_payment_cannot_be_charged(attendee, payment):
    deliver(payment, "evt_declined", "failed")
    newer = start_payment(attendee, payment.booking_id)
    deliver(payment, "evt_success")

    with patch(GATEWAY_TASK) as gateway, pytest.raises(BookingNotPayable):
        submit_payment(attendee, newer.reference, "4242424242424242")

    gateway.apply_async.assert_not_called()


# ---------- 2. a second successful payment for a paid booking ----------

@pytest.mark.parametrize("first", ["older", "newer"])
@pytest.mark.parametrize("late", [False, True])
def test_a_second_successful_payment_needs_a_refund(
    attendee, payment, first, late, django_capture_on_commit_callbacks
):
    deliver(payment, "evt_declined", "failed")
    newer = start_payment(attendee, payment.booking_id)
    winner, loser = (payment, newer) if first == "older" else (newer, payment)
    expiry = Booking.objects.get(id=payment.booking_id).hold_expires_at

    with patch(EMAIL_TASK) as email, django_capture_on_commit_callbacks(execute=True):
        assert deliver(winner, "evt_first") == "confirmed"
        booking_before = Booking.objects.filter(id=payment.booking_id).values().get()
        moment = expiry + timedelta(hours=1) if late else timezone.now()
        with patch("django.utils.timezone.now", return_value=moment):
            assert deliver(loser, "evt_second") == "refund_required"

    assert state(winner) == ("succeeded", "confirmed")
    assert state(loser) == ("refund_required", "confirmed")
    assert Booking.objects.filter(id=payment.booking_id).values().get() == booking_before
    assert email.delay.call_count == 1


def test_a_booking_with_a_successful_payment_is_never_confirmed_again(attendee, payment):
    # only reachable through a manual edit that put a paid booking back to pending
    deliver(payment, "evt_declined", "failed")
    newer = start_payment(attendee, payment.booking_id)
    Payment.objects.filter(id=payment.id).update(status=Payment.Status.SUCCEEDED)

    assert deliver(newer, "evt_second") == "refund_required"
    assert state(newer) == ("refund_required", "pending")


# ---------- cancelled bookings ----------

@pytest.mark.parametrize("declined_first", [False, True])
def test_money_for_a_cancelled_booking_needs_a_refund_at_once(
    attendee, attendee2, seat, payment, declined_first
):
    if declined_first:
        deliver(payment, "evt_declined", "failed")
    cancel_booking(attendee, payment.booking_id)

    assert deliver(payment, "evt_success") == "refund_required"

    assert state(payment) == ("refund_required", "cancelled")
    assert book_seat(attendee2, seat.id).status == Booking.Status.PENDING


# ---------- 3 and 4. redelivery and new events for settled payments ----------

@pytest.mark.parametrize("outcome", ["succeeded", "failed"])
@pytest.mark.parametrize("settled", ["succeeded", "refund_required"])
def test_a_settled_payment_is_never_changed(payment, settled, outcome):
    if settled == "refund_required":
        lapse_hold(payment)
    deliver(payment, "evt_first")
    before = state(payment)

    assert deliver(payment, "evt_first", outcome) == "duplicate"
    assert deliver(payment, "evt_new", outcome) == "ignored"
    assert deliver(payment, "evt_new", outcome) == "duplicate"

    assert state(payment) == before
    assert before[0] == settled


@pytest.mark.parametrize("settled", ["succeeded", "refund_required"])
def test_a_failure_for_a_settled_payment_is_ignored_and_logged(payment, settled, caplog):
    if settled == "refund_required":
        lapse_hold(payment)
    deliver(payment, "evt_money")
    before = state(payment)

    with caplog.at_level(logging.WARNING, logger="payments.services"):
        result = deliver(payment, "evt_contradiction", "failed")

    assert result == "ignored"
    assert state(payment) == before
    assert "webhook_failure_on_settled_payment" in caplog.messages


def test_a_repeated_failure_is_ignored_without_a_warning(payment, caplog):
    deliver(payment, "evt_1", "failed")

    with caplog.at_level(logging.WARNING, logger="payments.services"):
        assert deliver(payment, "evt_2", "failed") == "ignored"

    assert "webhook_failure_on_settled_payment" not in caplog.messages


def test_a_second_failure_for_a_failed_payment_is_ignored(payment):
    deliver(payment, "evt_1", "failed")

    assert deliver(payment, "evt_2", "failed") == "ignored"
    assert state(payment) == ("failed", "pending")


# ---------- real concurrency ----------

def make_payment():
    organizer = User.objects.create_user("o", "o@test.com", "pass12345", role="organizer")
    user = User.objects.create_user("b", "b@test.com", "pass12345")
    event = Event.objects.create(
        organizer=organizer, title="Race", venue="Hall",
        starts_at=timezone.now() + timedelta(days=30),
    )
    seat = Seat.objects.create(event=event, label="A1", price=10)
    return user, start_payment(user, book_seat(user, seat.id).id)


def in_thread(call, results):
    def target():
        try:
            results.append(call())
        except Exception as exc:
            results.append(exc)
        finally:
            connection.close()

    return threading.Thread(target=target)


def run_together(calls):
    results, barrier = [], threading.Barrier(len(calls))
    threads = [in_thread(lambda c=c: (barrier.wait(), c())[1], results) for c in calls]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert not any(thread.is_alive() for thread in threads)
    return results


@pytest.mark.django_db(transaction=True)
def test_the_same_event_delivered_concurrently_is_processed_once():
    _, payment = make_payment()

    with patch(EMAIL_TASK) as email:
        results = run_together([lambda: deliver(payment, "evt_same")] * 8)

    assert sorted(results) == ["confirmed"] + ["duplicate"] * 7
    assert WebhookEvent.objects.count() == 1
    assert email.delay.call_count == 1


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("attempt", range(5))
def test_two_payments_succeeding_together_confirm_once(attempt):
    user, older = make_payment()
    deliver(older, "evt_declined", "failed")
    newer = start_payment(user, older.booking_id)

    with patch(EMAIL_TASK) as email:
        results = run_together(
            [lambda: deliver(older, "evt_a"), lambda: deliver(newer, "evt_b")]
        )

    assert sorted(results) == ["confirmed", "refund_required"]
    assert sorted(Payment.objects.values_list("status", flat=True)) == [
        "refund_required", "succeeded",
    ]
    assert email.delay.call_count == 1


@pytest.mark.django_db(transaction=True)
def test_a_cancellation_waiting_behind_a_payment_is_refused(wait_until_blocked):
    user, payment = make_payment()
    results = []
    thread = in_thread(lambda: cancel_booking(user, payment.booking_id), results)

    with patch(EMAIL_TASK), transaction.atomic():
        assert deliver(payment, "evt_first") == "confirmed"  # locks held until commit
        thread.start()
        wait_until_blocked(thread)
    thread.join(timeout=10)

    assert isinstance(results[0], PaidBookingNotCancellable), results
    assert state(payment) == ("succeeded", "confirmed")


@pytest.mark.django_db(transaction=True)
def test_a_payment_waiting_behind_a_cancellation_needs_a_refund(wait_until_blocked):
    user, payment = make_payment()
    results = []
    thread = in_thread(lambda: deliver(payment, "evt_second"), results)

    with transaction.atomic():
        cancel_booking(user, payment.booking_id)
        thread.start()
        wait_until_blocked(thread)
    thread.join(timeout=10)

    assert results == ["refund_required"]
    assert state(payment) == ("refund_required", "cancelled")
