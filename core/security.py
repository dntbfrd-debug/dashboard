"""Проверка подписи платежей и секрета Telegram-вебхука."""
import hashlib
import hmac
import json
import os

from flask import request

from .settings import PLATEGA_SECRET


def _verify_platega_signature(data: dict, signature: str) -> bool:
    if not signature:
        return False
    payload = json.dumps(data, sort_keys=True)
    expected = hmac.new(
        PLATEGA_SECRET.encode(),
        payload.encode(),
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(signature, expected)


def verify_telegram_webhook():
    secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token', '')
    expected = os.environ.get('TG_WEBHOOK_SECRET', '')
    if not expected or not secret:
        return False
    return hmac.compare_digest(secret, expected)
