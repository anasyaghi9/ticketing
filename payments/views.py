import hashlib
import hmac
import json
import logging
from collections.abc import Mapping

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle, ScopedRateThrottle
from rest_framework.views import APIView

from config.schema import DetailSerializer
from events.models import Booking

from .models import Payment
from .serializers import PaymentSerializer
from .services import (
    BookingNotPayable,
    process_webhook,
    start_payment,
)


logger = logging.getLogger(__name__)


class StartPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment"

    @extend_schema(
        request=inline_serializer("StartPaymentRequest", {"booking_id": serializers.IntegerField()}),
        responses={
            201: PaymentSerializer,
            400: None,
            404: DetailSerializer,
            409: DetailSerializer,
            429: DetailSerializer,
        },
    )
    def post(self, request):
        data = request.data if isinstance(request.data, Mapping) else {}
        booking_id = data.get("booking_id")

        if not isinstance(booking_id, int) or isinstance(booking_id, bool):
            return Response(
                {"booking_id": ["An integer is required."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            payment = start_payment(request.user, booking_id)
        except Booking.DoesNotExist:
            return Response(
                {"detail": "Booking not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        except BookingNotPayable:
            return Response(
                {"detail": "Booking cannot be paid."},
                status=status.HTTP_409_CONFLICT,
            )

        return Response(
            PaymentSerializer(payment).data,
            status=status.HTTP_201_CREATED,
        )


class PaymentWebhookView(APIView):
    # the gateway has no JWT: it proves itself with a signature instead
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        description=(
            "Called by the payment gateway only; a frontend must not call this. "
            "Send the HMAC-SHA256 of the raw body in X-Signature. "
            "A success confirms only a booking that is pending, inside its 10-minute hold "
            "and not yet paid, even if the same payment was first reported as failed. "
            "Any other money received becomes refund_required; an expired booking is never "
            "confirmed, even if the seat is free. A repeated event_id answers duplicate. A "
            "new event for a succeeded or refund_required payment, or a failure for a "
            "payment that is not pending, answers ignored. "
            "Result status: confirmed, failed, refund_required, duplicate or ignored."
        ),
        parameters=[OpenApiParameter("X-Signature", str, OpenApiParameter.HEADER, required=True)],
        request=inline_serializer(
            "WebhookRequest",
            {
                "event_id": serializers.CharField(max_length=100),
                "reference": serializers.UUIDField(),
                "outcome": serializers.ChoiceField(choices=["succeeded", "failed"]),
            },
        ),
        responses={
            200: inline_serializer("WebhookResult", {"status": serializers.CharField()}),
            400: DetailSerializer,
            401: DetailSerializer,
            404: DetailSerializer,
        },
        auth=[],
    )
    def post(self, request):
        raw = request.body  # must be read before request.data is touched
        signature = request.headers.get("X-Signature", "")
        expected = hmac.new(
            settings.PAYMENT_WEBHOOK_SECRET.encode(),
            raw,
            hashlib.sha256,
        ).hexdigest()

        if not hmac.compare_digest(
            signature.encode(),
            expected.encode(),
        ):
            # never log the signature itself, only who sent it
            logger.warning(
                "webhook_invalid_signature",
                extra={
                    "fields": {
                        "ip": BaseThrottle().get_ident(request),
                    }
                },
            )

            return Response(
                {"detail": "Invalid signature."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            data = json.loads(raw)
            event_id = data["event_id"]
            reference = data["reference"]
            outcome = data["outcome"]
        except (ValueError, KeyError, TypeError):
            logger.warning("webhook_malformed_payload")
            return Response(
                {"detail": "Malformed payload."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        valid = (
            isinstance(event_id, str)
            and 0 < len(event_id) <= 100
            and "\x00" not in event_id  # PostgreSQL can't store it
            and isinstance(reference, str)
            and outcome in ("succeeded", "failed")
        )
        if not valid:
            logger.warning("webhook_malformed_payload")
            return Response(
                {"detail": "Malformed payload."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            result = process_webhook(event_id, reference, outcome)
        except (Payment.DoesNotExist, DjangoValidationError):
            logger.warning(
                "webhook_unknown_reference",
                extra={"fields": {"event_id": event_id}},
            )
            return Response(
                {"detail": "Payment not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({"status": result})