import logging
import threading
from datetime import timedelta
from unittest.mock import patch

import pytest
from django.db import connection
from django.utils import timezone

from events.models import Booking, Event, Seat
from events.services import book_seat, cancel_booking, expire_holds
from payments.gateways import FakeGateway
from payments.models import Payment
from payments.services import (
    PaymentAlreadySubmitted,
    process_webhook,
    start_payment,
    submit_payment,
)
from users.models import User

pytestmark = pytest.mark.django_db

CARD = {"card_number": FakeGateway.SUCCESS}
GATEWAY_TASK = "payments.gateways.deliver_fake_webhook"
EMAIL_TASK = "payments.services.send_booking_confirmation"


@pytest.fixture
def payment(attendee, seat):
    booking = book_seat(attendee, seat.id)
    return start_payment(attendee, booking.id)


def pay(client, payment):
    return client.post(f"/api/payments/{payment.reference}/pay/", CARD, format="json")


def lapse_hold(payment):
    Booking.objects.filter(id=payment.booking_id).update(
        hold_expires_at=timezone.now() - timedelta(seconds=1)
    )


def booking_of(payment):
    return Booking.objects.get(id=payment.booking_id)


# ---------- submitting a payment ----------

def test_a_payment_is_sent_to_the_gateway_only_once(auth, attendee, payment):
    with patch(GATEWAY_TASK) as task:
        first = pay(auth(attendee), payment)
        second = pay(auth(attendee), payment)

    assert first.status_code == 202
    assert second.status_code == 409
    assert "already" in second.json()["detail"]
    assert task.apply_async.call_count == 1


def test_a_failed_submission_can_be_retried(auth, attendee, payment):
    with patch(GATEWAY_TASK) as task:
        task.apply_async.side_effect = ConnectionError("broker down")
        failed = pay(auth(attendee), payment)

        task.apply_async.side_effect = None
        retried = pay(auth(attendee), payment)

    assert failed.status_code == 503
    assert retried.status_code == 202


def test_cannot_pay_after_the_booking_was_cancelled(auth, attendee, payment):
    cancel_booking(attendee, payment.booking_id)

    with patch(GATEWAY_TASK) as task:
        response = pay(auth(attendee), payment)

    assert response.status_code == 409
    task.apply_async.assert_not_called()


def test_cannot_pay_after_the_hold_lapsed(auth, attendee, payment):
    lapse_hold(payment)

    with patch(GATEWAY_TASK) as task:
        response = pay(auth(attendee), payment)

    assert response.status_code == 409
    task.apply_async.assert_not_called()


def test_starting_a_payment_twice_returns_the_same_one(attendee, payment):
    assert start_payment(attendee, payment.booking_id).id == payment.id
    assert Payment.objects.count() == 1


# ---------- webhook ----------

def test_success_after_the_hold_lapsed_but_before_the_sweep_needs_a_refund(payment):
    lapse_hold(payment)

    with patch(EMAIL_TASK) as email:
        result = process_webhook("evt_late", str(payment.reference), "succeeded")

    payment.refresh_from_db()
    assert result == "refund_required"
    assert payment.status == Payment.Status.REFUND_REQUIRED
    assert booking_of(payment).status == Booking.Status.EXPIRED
    email.delay.assert_not_called()


def test_success_after_cancellation_needs_a_refund(attendee, payment):
    cancel_booking(attendee, payment.booking_id)

    result = process_webhook("evt_c", str(payment.reference), "succeeded")

    assert result == "refund_required"
    assert booking_of(payment).status == Booking.Status.CANCELLED


def test_success_for_a_failed_payment_is_ignored_and_logged(payment, caplog):
    process_webhook("evt_f", str(payment.reference), "failed")

    with caplog.at_level(logging.WARNING, logger="payments.services"):
        result = process_webhook("evt_s", str(payment.reference), "succeeded")

    assert result == "ignored"
    assert "webhook_success_on_closed_payment" in caplog.messages


def test_a_broker_outage_does_not_undo_or_fail_a_confirmation(
    payment, django_capture_on_commit_callbacks
):
    with patch(EMAIL_TASK) as email:
        email.delay.side_effect = ConnectionError("broker down")
        with django_capture_on_commit_callbacks(execute=True):
            result = process_webhook("evt_b", str(payment.reference), "succeeded")

    assert result == "confirmed"
    assert booking_of(payment).status == Booking.Status.CONFIRMED


# ---------- cancelling a paid booking (no refund policy yet) ----------

def test_cancelling_a_paid_booking_is_logged_and_keeps_the_payment_record(
    attendee, payment, caplog
):
    process_webhook("evt_p", str(payment.reference), "succeeded")

    with caplog.at_level(logging.WARNING, logger="events.services"):
        cancel_booking(attendee, payment.booking_id)

    payment.refresh_from_db()
    assert "paid_booking_cancelled" in caplog.messages
    assert payment.status == Payment.Status.SUCCEEDED
    assert booking_of(payment).status == Booking.Status.CANCELLED


# ---------- races (real transactions, real threads) ----------

def make_pending_booking():
    organizer = User.objects.create_user("o", "o@test.com", "pass12345", role="organizer")
    user = User.objects.create_user("b", "b@test.com", "pass12345")
    event = Event.objects.create(
        organizer=organizer, title="Race", venue="Hall",
        starts_at=timezone.now() + timedelta(days=30),
    )
    seat = Seat.objects.create(event=event, label="A1", price=10)
    return user, book_seat(user, seat.id)


def run_together(*calls):
    results = [None] * len(calls)
    barrier = threading.Barrier(len(calls))

    def worker(index, call):
        try:
            barrier.wait()
            results[index] = call()
        except Exception as exc:
            results[index] = exc
        finally:
            connection.close()

    threads = [threading.Thread(target=worker, args=item) for item in enumerate(calls)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert not any(thread.is_alive() for thread in threads)
    return results


@pytest.mark.django_db(transaction=True)
def test_parallel_starts_create_one_payment():
    user, booking = make_pending_booking()

    results = run_together(*[lambda: start_payment(user, booking.id).id] * 8)

    assert len(set(results)) == 1
    assert Payment.objects.count() == 1


@pytest.mark.django_db(transaction=True)
def test_parallel_submissions_charge_once():
    user, booking = make_pending_booking()
    payment = start_payment(user, booking.id)

    with patch(GATEWAY_TASK) as task:
        results = run_together(
            *[lambda: submit_payment(user, payment.reference, FakeGateway.SUCCESS)] * 8
        )

    rejected = [r for r in results if isinstance(r, PaymentAlreadySubmitted)]
    assert len(rejected) == 7
    assert task.apply_async.call_count == 1


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("attempt", range(5))
def test_webhook_racing_cancellation_ends_consistent(attempt):
    user, booking = make_pending_booking()
    payment = start_payment(user, booking.id)

    with patch(EMAIL_TASK):
        results = run_together(
            lambda: process_webhook("evt_r", str(payment.reference), "succeeded"),
            lambda: cancel_booking(user, booking.id).status,
        )

    booking.refresh_from_db()
    payment.refresh_from_db()
    assert not any(isinstance(r, Exception) for r in results), results
    assert booking.status == Booking.Status.CANCELLED
    # webhook first: paid then cancelled. Cancellation first: money needs returning.
    assert payment.status in (Payment.Status.SUCCEEDED, Payment.Status.REFUND_REQUIRED)


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("attempt", range(5))
def test_webhook_racing_the_expiry_job_never_confirms_a_lapsed_hold(attempt):
    user, booking = make_pending_booking()
    payment = start_payment(user, booking.id)
    lapse_hold(payment)

    with patch(EMAIL_TASK):
        results = run_together(
            lambda: process_webhook("evt_e", str(payment.reference), "succeeded"),
            expire_holds,
        )

    booking.refresh_from_db()
    payment.refresh_from_db()
    assert not any(isinstance(r, Exception) for r in results), results
    assert booking.status == Booking.Status.EXPIRED
    assert payment.status == Payment.Status.REFUND_REQUIRED
