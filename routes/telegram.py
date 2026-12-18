
import os as _tg_os
TG_API = _tg_os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
from flask import Blueprint, request, jsonify
import os
import requests

from config import (BOT_TOKEN, ADMIN_CHAT_ID)
from app import verify_telegram_webhook

telegram_bp = Blueprint('telegram', __name__, url_prefix='')


# ------------------- ВЕБХУК БОТА -------------------


@telegram_bp.route('/telegram_webhook', methods=['POST'])
def telegram_webhook():
    secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token', '')
    if not verify_telegram_webhook() and os.environ.get('TG_WEBHOOK_SECRET'):
        return 'Unauthorized', 403

    data = request.get_json()

    if not data:

        return "OK", 200


    if 'message' in data:

        message = data['message']

        chat_id = message['chat']['id']

        text = message.get('text', '')

        if text.startswith('/start'):

            parts = text.split(maxsplit=1)

            args = parts[1] if len(parts) > 1 else ''

            if args and args.startswith('bind_'):

                hwid = args[5:]

                webapp_url = f"https://snbld.ru/webapp?hwid={hwid}&action=bind"

                reply_markup = {

                    "inline_keyboard": [[{

                        "text": "Привязать компьютер",

                        "web_app": {"url": webapp_url}

                    }]]

                }

                url = f"{TG_API}/bot{BOT_TOKEN}/sendMessage"

                payload = {

                    "chat_id": chat_id,

                    "text": "Нажмите кнопку, чтобы привязать компьютер к вашей подписке.",

                    "reply_markup": reply_markup

                }

                requests.post(url, json=payload, timeout=5)

            elif args == 'buy':

                # Покупка подписки через личные сообщения

                url = f"{TG_API}/bot{BOT_TOKEN}/sendMessage"

                payload = {

                    "chat_id": chat_id,

                    "text": (

                        "💳 <b>Покупка подписки</b>\n\n"

                        "Напишите мне для покупки:\n"


                        "👤 @rtmnklvch\n\n"

                        "Я рассчитаю стоимость и выставлю счёт!\n\n"

                        "💰 Цены:\n"

                        "• 30 дней — 700₽\n"

                        "• 180 дней — 3700₽\n"

                        "• 365 дней — 7700₽\n"

                        "• Навсегда — 10000₽"

                    ),

                    "parse_mode": "HTML"

                }

                requests.post(url, json=payload, timeout=5)

            else:

                reply_markup = {

                    "inline_keyboard": [[{

                        "text": "Личный кабинет",

                        "web_app": {"url": "https://snbld.ru/webapp"}

                    }]]

                }

                url = f"{TG_API}/bot{BOT_TOKEN}/sendMessage"

                payload = {

                    "chat_id": chat_id,

                    "text": "Добро пожаловать! Нажмите кнопку, чтобы открыть личный кабинет.",

                    "reply_markup": reply_markup

                }

                requests.post(url, json=payload, timeout=5)


    return "OK", 200
