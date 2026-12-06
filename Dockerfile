FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DEFAULT_TIMEOUT=60 \
    PIP_RETRIES=8

# INSTALL_DEV=true adds the test tools (the development compose file sets it)
ARG INSTALL_DEV=false
# uid 1000 matches the usual host user of the development bind mount
ARG APP_UID=1000

WORKDIR /app

COPY requirements.txt requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && if [ "$INSTALL_DEV" = "true" ]; then pip install --no-cache-dir -r requirements-dev.txt; fi

COPY . .

# run without root; only the static files folder needs to be writable
RUN useradd --uid "$APP_UID" --create-home app \
    && mkdir -p staticfiles \
    && chown app:app staticfiles
USER app
