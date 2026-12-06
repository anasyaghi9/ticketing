from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from events.models import Booking, Event


@pytest.mark.django_db(transaction=True)
def test_race_test_command_passes_and_cleans_up(settings):
    settings.DEBUG = True
    out = StringIO()

    call_command("race_test", stdout=out)

    assert "PASSED" in out.getvalue()
    assert not Event.objects.exists()
    assert not Booking.objects.exists()


def test_race_test_refuses_to_run_without_debug(settings):
    settings.DEBUG = False

    with pytest.raises(CommandError, match="production"):
        call_command("race_test")
