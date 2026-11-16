import os

from .base import *  # noqa: F401,F403

DEBUG = False

ALLOWED_HOSTS = [h.strip() for h in os.environ['ALLOWED_HOSTS'].split(',') if h.strip()]

if SECRET_KEY.startswith('django-insecure-'):
    raise RuntimeError('SECRET_KEY must be set via the environment in production.')

# Security hardening
# https://docs.djangoproject.com/en/6.0/topics/security/
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'

SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

# Render (and most free PaaS hosts) terminate TLS at their own edge proxy
# and forward requests to the app over plain HTTP, adding this header to
# say the original request was HTTPS. Without this, SECURE_SSL_REDIRECT
# above sees every request as "insecure" and redirect-loops forever.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

STATIC_ROOT = BASE_DIR / 'staticfiles'
STATIC_URL = 'static/'

# Serve Django admin's own static files (CSS/JS) directly from gunicorn via
# WhiteNoise — no separate static file host needed for a single free backend
# service. Added here (not base.py) so the `whitenoise` package is only a
# production dependency, not required in the local dev venv.
MIDDLEWARE = list(MIDDLEWARE)
MIDDLEWARE.insert(1, 'whitenoise.middleware.WhiteNoiseMiddleware')

STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}
