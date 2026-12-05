"""Shapes used only to describe the API in the OpenAPI schema."""
from rest_framework import serializers


class DetailSerializer(serializers.Serializer):
    detail = serializers.CharField()
