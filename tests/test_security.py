import os
import subprocess
import sys
import uuid

import pytest
from django.conf import settings
from django.contrib import admin
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from events.services import book_seat
from payments.models import Payment, WebhookEvent
from payments.services import start_payment
from users.models import User

pytestmark = pytest.mark.django_db

REFERENCE = uuid.UUID(int=0)


# ---------- permissions ----------

def test_a_view_without_its_own_permissions_requires_login():
    class Forgotten(APIView):
        def get(self, request):
            return Response({})

    response = Forgotten.as_view()(APIRequestFactory().get("/"))

    assert response.status_code == 401


@pytest.mark.parametrize("url", ["/api/events/", "/api/health/", "/api/schema/", "/api/docs/"])
def test_public_pages_stay_public(api_client, url):
    assert api_client.get(url).status_code == 200


def test_event_detail_stays_public(api_client, event):
    assert api_client.get(f"/api/events/{event.id}/").status_code == 200


def test_login_and_refresh_are_reachable_without_a_token(api_client):
    # 400 = the request reached validation instead of being refused for lacking a token
    assert api_client.post("/api/auth/login/", {}, format="json").status_code == 400
    assert api_client.post("/api/auth/refresh/", {}, format="json").status_code == 400


@pytest.mark.parametrize(
    "method,url",
    [
        ("get", "/api/auth/me/"),
        ("get", "/api/events/my-bookings/"),
        ("post", "/api/events/"),
        ("post", "/api/events/1/seats/"),
        ("post", "/api/events/seats/1/book/"),
        ("post", "/api/events/bookings/1/cancel/"),
        ("post", "/api/payments/"),
        ("post", f"/api/payments/{REFERENCE}/pay/"),
    ],
)
def test_private_endpoints_require_login(api_client, method, url):
    assert getattr(api_client, method)(url).status_code == 401


# ---------- rate limits ----------

def test_registration_is_rate_limited(api_client, monkeypatch):
    monkeypatch.setitem(ScopedRateThrottle.THROTTLE_RATES, "register", "2/min")

    codes = [api_client.post("/api/auth/register/", {}).status_code for _ in range(3)]

    assert codes == [400, 400, 429]


def test_payment_endpoints_share_a_per_user_limit(auth, attendee, attendee2, monkeypatch):
    monkeypatch.setitem(ScopedRateThrottle.THROTTLE_RATES, "payment", "2/min")
    client = auth(attendee)

    codes = [
        client.post("/api/payments/", {}, format="json").status_code,
        client.post(f"/api/payments/{REFERENCE}/pay/", {}, format="json").status_code,
        client.post("/api/payments/", {}, format="json").status_code,
    ]

    assert codes == [400, 400, 429]
    assert auth(attendee2).post("/api/payments/", {}, format="json").status_code == 400


# ---------- input handling ----------

@pytest.mark.parametrize("url", ["/api/payments/", f"/api/payments/{REFERENCE}/pay/"])
@pytest.mark.parametrize("body", [[1], "text", 5])
def test_a_body_that_is_not_an_object_is_a_400(auth, attendee, url, body):
    assert auth(attendee).post(url, body, format="json").status_code == 400


def test_registration_creates_an_attendee_even_if_a_role_is_sent(api_client):
    body = {
        "username": "newbie", "email": "newbie@test.com",
        "password": "t7#Kq2!vLp9x", "role": "organizer", "is_staff": True,
    }

    assert api_client.post("/api/auth/register/", body, format="json").status_code == 201

    user = User.objects.get(username="newbie")
    assert user.role == "attendee"
    assert not user.is_staff


def test_a_password_matching_the_username_is_rejected(api_client):
    body = {
        "username": "marwan_haddad", "email": "m@test.com", "password": "marwan_haddad1",
    }

    response = api_client.post("/api/auth/register/", body, format="json")

    assert response.status_code == 400
    assert "password" in response.json()


# ---------- pagination ----------

def test_my_bookings_are_paginated(auth, attendee, event):
    from events.models import Booking, Seat

    for i in range(23):
        seat = Seat.objects.create(event=event, label=f"M{i}", price=5)
        Booking.objects.create(user=attendee, seat=seat, status=Booking.Status.CANCELLED)

    first = auth(attendee).get("/api/events/my-bookings/").json()
    second = auth(attendee).get("/api/events/my-bookings/?page=2").json()

    assert first["count"] == 23
    assert len(first["results"]) == 20
    assert len(second["results"]) == 3
    assert not {b["id"] for b in first["results"]} & {b["id"] for b in second["results"]}


# ---------- admin ----------

@pytest.mark.parametrize("model", [Payment, WebhookEvent])
def test_payment_records_are_read_only_in_admin(admin_client, attendee, seat, model):
    booking = book_seat(attendee, seat.id)
    start_payment(attendee, booking.id)
    name = model._meta.model_name

    assert admin_client.get(f"/admin/payments/{name}/").status_code == 200
    assert admin_client.get(f"/admin/payments/{name}/add/").status_code == 403
    model_admin = admin.site._registry[model]
    assert not model_admin.has_change_permission(None)
    assert not model_admin.has_delete_permission(None)


# ---------- production settings ----------

def load_settings(**overrides):
    env = {**os.environ, "DEBUG": "False", "SECRET_KEY": "k" * 50, **overrides}
    env = {key: value for key, value in env.items() if value is not None}
    return subprocess.run(
        [sys.executable, "-c", "import config.settings"],
        cwd=settings.BASE_DIR, env=env, capture_output=True, text=True,
    )


@pytest.mark.parametrize("secret", [None, "", "dev-webhook-secret", "CHANGE_ME"])
def test_production_refuses_a_public_webhook_secret(secret):
    result = load_settings(PAYMENT_WEBHOOK_SECRET=secret)

    assert result.returncode != 0
    assert "PAYMENT_WEBHOOK_SECRET" in result.stderr


def test_production_starts_with_a_private_webhook_secret():
    result = load_settings(PAYMENT_WEBHOOK_SECRET="w" * 40)

    assert result.returncode == 0, result.stderr
