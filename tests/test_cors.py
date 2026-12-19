import pytest
from django.test import override_settings
from rest_framework.test import APIClient

ALLOWED = "https://app.example.com"


@pytest.mark.django_db
def test_preflight_allows_listed_origin_and_authorization_header():
    with override_settings(CORS_ALLOWED_ORIGINS=[ALLOWED]):
        r = APIClient().options(
            "/api/events/",
            HTTP_ORIGIN=ALLOWED,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type",
        )
    assert r.status_code == 200
    assert r["Access-Control-Allow-Origin"] == ALLOWED
    assert "authorization" in r["Access-Control-Allow-Headers"].lower()
    assert "Access-Control-Allow-Credentials" not in r


@pytest.mark.django_db
def test_unlisted_origin_gets_no_cors_headers():
    with override_settings(CORS_ALLOWED_ORIGINS=[ALLOWED]):
        r = APIClient().get("/api/events/", HTTP_ORIGIN="https://evil.example")
    assert "Access-Control-Allow-Origin" not in r


@pytest.mark.django_db
def test_no_origins_configured_means_no_cors_headers():
    with override_settings(CORS_ALLOWED_ORIGINS=[]):
        r = APIClient().get("/api/events/", HTTP_ORIGIN=ALLOWED)
    assert "Access-Control-Allow-Origin" not in r
