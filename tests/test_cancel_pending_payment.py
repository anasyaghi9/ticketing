"""A submitted payment without a result blocks cancellation; a definitive result settles it.

A slow or missing callback is never read as a failure, so the booking stays blocked
until the hold runs out or the gateway answers.
"""
import threading
from datetime import timedelta
from unittest.mock import patch

import pytest
from django.db import connection, transaction
from django.utils import timezone

from events.models import Booking, Event, Seat
from events.services import (
    BookingNotCancellable,
    PaidBookingNotCancellable,
    PaymentInProgress,
    book_seat,
    cancel_booking,
    expire_holds,
)
from payments.models import Payment
from payments.services import (
    BookingNotPayable,
    PaymentSubmissionFailed,
    process_webhook,
    start_payment,
    submit_payment,
)
from users.models import User

pytestmark = pytest.mark.django_db

GATEWAY_TASK = "payments.gateways.deliver_fake_webhook"
EMAIL_TASK = "payments.services.send_booking_confirmation"
CARD = "4242424242424242"
CANCEL = "/api/events/bookings/{}/cancel/"


@pytest.fixture
def payment(attendee, seat):
    return start_payment(attendee, book_seat(attendee, seat.id).id)


@pytest.fixture
def submitted(attendee, payment):
    with patch(GATEWAY_TASK):
        submit_payment(attendee, payment.reference, CARD)
    payment.refresh_from_db()
    return payment


def snapshot(payment):
    return (
        Booking.objects.filter(id=payment.booking_id).values().get(),
        Payment.objects.filter(id=payment.id).values().get(),
    )


def test_a_submitted_payment_without_a_result_blocks_cancellation(attendee, submitted):
    before = snapshot(submitted)

    with pytest.raises(PaymentInProgress):
        cancel_booking(attendee, submitted.booking_id)

    assert snapshot(submitted) == before


def test_the_api_explains_why(auth, attendee, submitted):
    response = auth(attendee).post(CANCEL.format(submitted.booking_id))

    assert response.status_code == 409
    assert response.json() == {"detail": "A payment for this booking is still being processed."}


def test_a_payment_that_was_only_started_does_not_block(attendee, payment):
    assert payment.submitted_at is None

    assert cancel_booking(attendee, payment.booking_id).status == Booking.Status.CANCELLED


def test_a_definitive_failure_allows_cancellation(auth, attendee, seat, submitted):
    process_webhook("evt_declined", str(submitted.reference), "failed")

    response = auth(attendee).post(CANCEL.format(submitted.booking_id))

    assert response.status_code == 200
    assert Payment.objects.get(id=submitted.id).status == Payment.Status.FAILED


def test_a_submission_the_gateway_never_accepted_does_not_block(attendee, payment):
    with patch(GATEWAY_TASK) as task:
        task.apply_async.side_effect = ConnectionError("broker down")
        with pytest.raises(PaymentSubmissionFailed):
            submit_payment(attendee, payment.reference, CARD)

    assert cancel_booking(attendee, payment.booking_id).status == Booking.Status.CANCELLED


def test_a_paid_booking_keeps_its_own_error(attendee, submitted):
    with patch(EMAIL_TASK):
        process_webhook("evt_paid", str(submitted.reference), "succeeded")

    with pytest.raises(PaidBookingNotCancellable):
        cancel_booking(attendee, submitted.booking_id)


def test_someone_elses_booking_still_looks_missing(auth, attendee2, submitted):
    assert auth(attendee2).post(CANCEL.format(submitted.booking_id)).status_code == 404


def test_a_closed_booking_keeps_the_generic_error(attendee, submitted):
    Booking.objects.filter(id=submitted.booking_id).update(status=Booking.Status.EXPIRED)

    with pytest.raises(BookingNotCancellable) as caught:
        cancel_booking(attendee, submitted.booking_id)

    assert not isinstance(caught.value, PaymentInProgress)


def test_a_missing_callback_is_not_turned_into_a_failure(attendee, submitted):
    Booking.objects.filter(id=submitted.booking_id).update(
        hold_expires_at=timezone.now() - timedelta(minutes=1)
    )

    expire_holds()

    assert Booking.objects.get(id=submitted.booking_id).status == Booking.Status.EXPIRED
    assert Payment.objects.get(id=submitted.id).status == Payment.Status.PENDING
    # the callback arrives much later: the money is owed back, nothing is confirmed
    assert process_webhook("evt_late", str(submitted.reference), "succeeded") == "refund_required"
    assert Booking.objects.get(id=submitted.booking_id).status == Booking.Status.EXPIRED


def test_a_blocked_booking_can_still_be_paid_in_time(attendee, submitted):
    with pytest.raises(PaymentInProgress):
        cancel_booking(attendee, submitted.booking_id)

    with patch(EMAIL_TASK):
        assert process_webhook("evt_paid", str(submitted.reference), "succeeded") == "confirmed"

    assert Booking.objects.get(id=submitted.booking_id).status == Booking.Status.CONFIRMED


# ---------- races (real transactions, real threads) ----------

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


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("attempt", range(8))
def test_submitting_a_card_racing_a_cancellation_never_charges_a_cancelled_booking(attempt):
    user, payment = make_payment()
    results, barrier = [], threading.Barrier(2)

    def together(call):
        def run():
            barrier.wait()
            return call()
        return run

    with patch(GATEWAY_TASK) as gateway:
        threads = [
            in_thread(together(lambda: submit_payment(user, payment.reference, CARD)), results),
            in_thread(together(lambda: cancel_booking(user, payment.booking_id)), results),
        ]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=30)

    booking = Booking.objects.get(id=payment.booking_id)
    if gateway.apply_async.call_count:  # the card was handed over first: no cancellation
        assert booking.status == Booking.Status.PENDING
        assert any(isinstance(r, PaymentInProgress) for r in results), results
    else:  # cancelled first: nothing was charged
        assert booking.status == Booking.Status.CANCELLED
        assert any(isinstance(r, BookingNotPayable) for r in results), results
    assert gateway.apply_async.call_count <= 1


@pytest.mark.django_db(transaction=True)
def test_a_cancellation_waiting_behind_a_failure_callback_goes_through(wait_until_blocked):
    user, payment = make_payment()
    Payment.objects.filter(id=payment.id).update(submitted_at=timezone.now())
    results = []
    thread = in_thread(lambda: cancel_booking(user, payment.booking_id), results)

    with transaction.atomic():
        assert process_webhook("evt_declined", str(payment.reference), "failed") == "failed"
        thread.start()
        wait_until_blocked(thread)  # the cancellation waits for the callback's locks
    thread.join(timeout=10)

    assert [r.status for r in results] == [Booking.Status.CANCELLED]


@pytest.mark.django_db(transaction=True)
def test_a_cancellation_waiting_behind_a_claim_is_refused(wait_until_blocked):
    from payments.services import _claim_for_submission

    user, payment = make_payment()
    results = []
    thread = in_thread(lambda: cancel_booking(user, payment.booking_id), results)

    with transaction.atomic():
        _claim_for_submission(user, payment.reference)  # locks the booking until commit
        thread.start()
        wait_until_blocked(thread)
    thread.join(timeout=10)

    assert isinstance(results[0], PaymentInProgress), results
    assert Booking.objects.get(id=payment.booking_id).status == Booking.Status.PENDING
