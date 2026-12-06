from django.contrib import admin


class ReadOnlyAdmin(admin.ModelAdmin):
    """Records written only by the application, whose rules staff must not bypass.

    There is no add, change or delete (so no bulk delete action either). Staff can
    still search, filter and open a record to read it.
    """

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
