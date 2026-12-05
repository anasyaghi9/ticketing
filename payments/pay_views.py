import re

from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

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

    def post(self, request, reference):
        card_number = request.data.get("card_number")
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
