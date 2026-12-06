import json
from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from events.models import Booking, Event, Seat
from events.services import book_seat
from payments.models import Payment
from payments.services import start_payment
from users.models import User

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize("command", ["load_prepare", "seed_perf"])
def test_data_commands_refuse_to_run_without_debug(settings, command):
    settings.DEBUG = False
    keeper = User.objects.create_user("lt_real", "real@test.com", "pass12345")

    with pytest.raises(CommandError):
        call_command(command, stdout=StringIO())

    assert User.objects.filter(id=keeper.id).exists()
    assert not Event.objects.exists()


def test_load_prepare_creates_its_data_and_cleans_it_up(settings, tmp_path, event):
    settings.DEBUG = True
    out = tmp_path / "tokens.json"

    call_command("load_prepare", users=3, seats=2, out=str(out), stdout=StringIO())

    data = json.loads(out.read_text())
    assert (len(data["tokens"]), len(data["seat_ids"])) == (3, 2)

    call_command("load_prepare", clean=True, out=str(out), stdout=StringIO())

    assert not out.exists()
    assert not User.objects.filter(username__startswith="lt_").exists()
    assert list(Event.objects.all()) == [event]


def test_load_prepare_only_replaces_its_own_accounts(settings, tmp_path):
    settings.DEBUG = True
    out = str(tmp_path / "tokens.json")
    keeper = User.objects.create_user("lt_real", "real@test.com", "pass12345")
    lookalike = User.objects.create_user("lt_7_admin", "l@test.com", "pass12345")

    call_command("load_prepare", users=2, seats=1, out=out, stdout=StringIO())
    call_command("load_prepare", users=2, seats=1, out=out, stdout=StringIO())

    assert User.objects.filter(id__in=[keeper.id, lookalike.id]).count() == 2
    assert User.objects.filter(username__regex=r"^lt_[0-9]+$").count() == 2
    assert Event.objects.filter(title="LOADTEST").count() == 1


def test_load_prepare_never_deletes_payments(settings, tmp_path):
    settings.DEBUG = True
    out = str(tmp_path / "tokens.json")
    call_command("load_prepare", users=1, seats=1, out=out, stdout=StringIO())
    user = User.objects.get(username="lt_0")
    payment = start_payment(user, book_seat(user, Seat.objects.get().id).id)

    with pytest.raises(CommandError, match="payments"):
        call_command("load_prepare", clean=True, out=out, stdout=StringIO())

    assert Payment.objects.filter(id=payment.id).exists()
    assert Booking.objects.filter(id=payment.booking_id).exists()
    assert User.objects.filter(username="lt_0").exists()
    assert Event.objects.filter(title="LOADTEST").exists()
