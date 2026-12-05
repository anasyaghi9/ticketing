import re
from collections.abc import Mapping

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from config.schema import DetailSerializer

from .models import Payment
from .services import (
    BookingNotPayable,
    PaymentAlreadySubmitted,
    PaymentNotPending,
    PaymentSubmissionFailed,
    submit_payment,
)


class PayView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment"

    @extend_schema(
        request=inline_serializer("PayRequest", {"card_number": serializers.RegexField(
            r"^\d{13,19}$",
            help_text="Test card 4242424242424242 succeeds; any other card is declined.",
        )}),
        responses={
            202: inline_serializer("PayAccepted", {"status": serializers.CharField()}),
            400: None,
            404: DetailSerializer,
            409: DetailSerializer,
            429: DetailSerializer,
            503: DetailSerializer,
        },
    )
    def post(self, request, reference):
        data = request.data if isinstance(request.data, Mapping) else {}
        card_number = data.get("card_number")
        if not isinstance(card_number, str) or not re.fullmatch(r"\d{13,19}", card_number):
            return Response(
                {"card_number": ["Enter 13 to 19 digits."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            submit_payment(request.user, reference, card_number)
        except Payment.DoesNotExist:
            return Response(
                {"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND
            )
        except (PaymentNotPending, BookingNotPayable, PaymentAlreadySubmitted) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)
        except PaymentSubmissionFailed as exc:
            return Response(
                {"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        return Response({"status": "processing"}, status=status.HTTP_202_ACCEPTED)
