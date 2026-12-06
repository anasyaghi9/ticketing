from django.contrib import admin

from config.admin import ReadOnlyAdmin

from .models import Booking, Event, Seat

admin.site.register(Event)
admin.site.register(Seat)


@admin.register(Booking)
class BookingAdmin(ReadOnlyAdmin):
    # Bookings change only through the booking and payment services: they hold the
    # locks and the rules (limits, paid bookings are final, pending payments).
    list_display = ("id", "user", "seat", "status", "hold_expires_at", "created_at")
    list_filter = ("status",)
    list_select_related = ("user", "seat__event")
    search_fields = ("user__username", "user__email", "seat__event__title")
