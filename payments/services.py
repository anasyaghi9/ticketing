import logging
from django.db import transaction
from django.utils import timezone

from events.models import Booking

from .gateways import get_gateway
from .models import Payment, WebhookEvent
from .tasks import send_booking_confirmation

logger = logging.getLogger(__name__)


class BookingNotPayable(Exception):
    pass


class PaymentNotPending(Exception):
    pass


class PaymentAlreadySubmitted(Exception):
    pass


class PaymentSubmissionFailed(Exception):
    pass


def _hold_is_alive(booking):
    return (
        booking.status == Booking.Status.PENDING
        and booking.hold_expires_at is not None
        and booking.hold_expires_at > timezone.now()
    )


def _lock_booking_and_payment(**lookup):
    """Lock the booking first, then the payment. Every caller must use this order."""
    booking_id = Payment.objects.values_list("booking_id", flat=True).get(**lookup)
    booking = Booking.objects.select_for_update().get(pk=booking_id)
    payment = Payment.objects.select_for_update().get(**lookup)
    return booking, payment


@transaction.atomic
def start_payment(user, booking_id):
    booking = (
        Booking.objects.select_for_update(of=("self",))  # not the joined seat row
        .select_related("seat")
        .get(id=booking_id, user=user)
    )

    if not _hold_is_alive(booking):
        raise BookingNotPayable("Booking cannot be paid.")

    existing = Payment.objects.filter(
        booking=booking,
        status=Payment.Status.PENDING,
    ).first()
    if existing:
        return existing

    payment = Payment.objects.create(
        booking=booking,
        amount=booking.seat.price,
    )

    logger.info(
        "payment_started",
        extra={
            "fields": {
                "payment_id": payment.id,
                "booking_id": booking.id,
                "user_id": user.id,
            }
        },
    )
    return payment


@transaction.atomic
def _claim_for_submission(user, reference):
    booking, payment = _lock_booking_and_payment(
        reference=reference, booking__user=user
    )
    if payment.status != Payment.Status.PENDING:
        raise PaymentNotPending("Payment is not pending.")
    if not _hold_is_alive(booking):
        raise BookingNotPayable("Booking cannot be paid.")
    if payment.submitted_at is not None:
        raise PaymentAlreadySubmitted("Payment is already being processed.")

    payment.submitted_at = timezone.now()
    payment.save(update_fields=["submitted_at"])
    return payment


def submit_payment(user, reference, card_number):
    """Hand a pending payment to the gateway, at most once.

    The claim is committed before the gateway is called, so no lock is held
    during the call and a concurrent request sees the payment as submitted.
    """
    payment = _claim_for_submission(user, reference)
    try:
        get_gateway().charge(payment, card_number)
    except Exception as exc:
        Payment.objects.filter(pk=payment.pk, status=Payment.Status.PENDING).update(
            submitted_at=None
        )
        logger.exception(
            "payment_submission_failed", extra={"fields": {"payment_id": payment.id}}
        )
        raise PaymentSubmissionFailed("Payment could not be submitted.") from exc
    return payment


def _warn_about_webhook(message, event_id, payment):
    logger.warning(
        message,
        extra={
            "fields": {
                "event_id": event_id,
                "payment_id": payment.id,
                "payment_status": payment.status,
            }
        },
    )


def _apply_success(booking, payment):
    """Record money received for a payment. The caller holds both row locks.

    Confirms only a booking that is pending, inside its hold and not yet paid.
    Anything else means the money has to be returned.
    """
    hold_is_alive = _hold_is_alive(booking)  # read the clock once
    already_paid = booking.payments.filter(status=Payment.Status.SUCCEEDED).exists()

    if hold_is_alive and not already_paid:
        booking.status = Booking.Status.CONFIRMED
        booking.hold_expires_at = None
        booking.save(update_fields=["status", "hold_expires_at"])
        payment.status = Payment.Status.SUCCEEDED
        # queue the email only after the transaction really committed
        # robust: a broker outage must not fail a webhook that already committed
        transaction.on_commit(
            lambda: send_booking_confirmation.delay(booking.id), robust=True
        )
        result = "confirmed"
    else:
        if booking.status == Booking.Status.PENDING and not hold_is_alive:
            # the hold ran out before the expiry job got to it
            booking.status = Booking.Status.EXPIRED
            booking.save(update_fields=["status"])
        payment.status = Payment.Status.REFUND_REQUIRED
        result = "refund_required"

    payment.save(update_fields=["status"])
    return result


@transaction.atomic
def process_webhook(event_id, reference, outcome):
    # 1) idempotency: have we seen this event_id before?
    _, created = WebhookEvent.objects.get_or_create(event_id=event_id)
    if not created:
        logger.info(
            "webhook_duplicate",
            extra={"fields": {"event_id": event_id}},
        )
        return "duplicate"

    # 2) lock booking and payment so concurrent webhooks and cancellations queue up
    booking, payment = _lock_booking_and_payment(reference=reference)

    if outcome == "failed":
        if payment.status == Payment.Status.PENDING:
            payment.status = Payment.Status.FAILED
            payment.save(update_fields=["status"])
            result = "failed"
        else:
            result = "ignored"
            if payment.status in (Payment.Status.SUCCEEDED, Payment.Status.REFUND_REQUIRED):
                # the gateway contradicts itself: money was recorded, now "failed"
                _warn_about_webhook("webhook_failure_on_settled_payment", event_id, payment)

    elif payment.status in (Payment.Status.SUCCEEDED, Payment.Status.REFUND_REQUIRED):
        # this money is already accounted for: never change a settled payment
        result = "ignored"
        _warn_about_webhook("webhook_success_on_closed_payment", event_id, payment)

    else:
        if payment.status == Payment.Status.FAILED:
            _warn_about_webhook("webhook_success_after_failure", event_id, payment)
        result = _apply_success(booking, payment)

    level = (
        logging.WARNING
        if result == "refund_required"
        else logging.INFO
    )

    logger.log(
        level,
        "webhook_processed",
        extra={
            "fields": {
                "event_id": event_id,
                "payment_id": payment.id,
                "booking_id": payment.booking_id,
                "result": result,
            }
        },
    )

    return result