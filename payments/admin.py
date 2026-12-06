from django.contrib import admin

from config.admin import ReadOnlyAdmin

from .models import Payment, WebhookEvent


@admin.register(Payment)
class PaymentAdmin(ReadOnlyAdmin):
    list_display = (
        "reference", "booking_id", "booking_status", "amount",
        "status", "submitted_at", "created_at",
    )
    # status + booking status finds refunds due and paid-then-cancelled bookings
    list_filter = ("status", "booking__status")
    list_select_related = ("booking",)
    search_fields = ("reference__iexact", "booking__user__username", "booking__user__email")

    @admin.display(description="Booking status", ordering="booking__status")
    def booking_status(self, obj):
        return obj.booking.get_status_display()


@admin.register(WebhookEvent)
class WebhookEventAdmin(ReadOnlyAdmin):
    list_display = ("event_id", "received_at")
    search_fields = ("event_id",)
