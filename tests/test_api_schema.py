import json

import pytest
from django.conf import settings

pytestmark = pytest.mark.django_db


def operations(schema):
    return {
        (path, method): sorted(operation["responses"])
        for path, methods in schema["paths"].items()
        for method, operation in methods.items()
    }


def test_committed_openapi_file_matches_the_code(api_client):
    live = api_client.get("/api/schema/?format=json").json()
    committed = json.loads((settings.BASE_DIR / "docs" / "openapi.json").read_text())

    hint = "regenerate: python manage.py spectacular --format openapi-json --file docs/openapi.json"
    assert operations(committed) == operations(live), hint
    assert committed["components"]["schemas"] == live["components"]["schemas"], hint
