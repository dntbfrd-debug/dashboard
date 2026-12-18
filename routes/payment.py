
import os as _tg_os
TG_API = _tg_os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
from flask import Blueprint, request, jsonify
from datetime import datetime, timedelta
import json
import os
import secrets
import sys
import uuid
import urllib.parse
import requests

from models import User, Key, Session, db
from config import (PLATEGA_MERCHANT_ID, PLATEGA_SECRET, PLATEGA_API_URL,
                    BOT_TOKEN, ADMIN_CHAT_ID, GROUP_CHAT_ID)
from utils import rate_limit
from app import (send_telegram_message, generate_key, get_expiry_date,
                 ADMIN_CHAT_ID, _verify_platega_signature, cleanup_expired_key)
import logging
logger = logging.getLogger(__name__)

payment_bp = Blueprint('payment', __name__, url_prefix='')

# Сумма → срок подписки. ЕДИНСТВЕННЫЙ источник истины: клиентское поле subscription_type
# не принимаем на веру — иначе за платёж 1 ₽ выдавался вечный ключ (10 000 ₽).
AMOUNT_TO_TYPE = {1: 'test', 700: '30d', 3700: '180d', 7700: '365d', 10000: 'permanent'}



@payment_bp.route('/api/create_payment', methods=['POST'])
@rate_limit(max_per_minute=10)
def create_payment():

    """Создание платежа через Platega (СБП)"""

    data = request.json


    telegram_id = data.get('telegram_id')
    username = data.get('username')
    user_login = None
    
    # Для веб-версии - получаем user по username
    if not telegram_id and username:
        user = User.query.filter_by(login=username).first()
        if user:
            user_login = user.login
            if user.telegram_id:
                telegram_id = user.telegram_id
            else:

                telegram_id = user.hwid
    
    if not telegram_id and not user_login:
        return jsonify({'error': 'telegram_id or username required'}), 400

    amount = data.get('amount')
    try:
        amount = int(amount)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid amount'}), 400
    # Срок подписки выводим ТОЛЬКО из суммы (см. AMOUNT_TO_TYPE). Клиентское поле
    # subscription_type игнорируем: через него за 1 ₽ выдавался ключ на 365 дней/навсегда.
    subscription_type = AMOUNT_TO_TYPE.get(amount)
    if data.get('subscription_type') and data.get('subscription_type') != subscription_type:
        logger.warning('create_payment: клиент просил %s за %s руб — выдаю %s',
                       data.get('subscription_type'), amount, subscription_type)
    
    payment_method = 2
    pm = data.get('payment_method')
    if pm:
        try:
            payment_method = int(pm)
        except:
            pass
    
    if not amount or amount not in [1, 700, 3700, 7700, 10000]:
        return jsonify({'error': 'Invalid amount'}), 400

    if payment_method not in [2, 13]:
        payment_method = 2

    order_id = str(uuid.uuid4())

    description_map = {
        1: 'Тестовый платеж SNBLD (1₽)',
        700: 'Подписка SNBLD на 30 дней',
        3700: 'Подписка SNBLD на 180 дней',
        7700: 'Подписка SNBLD на 365 дней',
        10000: 'Подписка SNBLD навсегда'
    }

    return_url = f"https://snbld.ru/site?payment=success&order_id={order_id}&user={urllib.parse.quote(user_login or '')}"
    failed_url = f"https://snbld.ru/site?payment=failed&order_id={order_id}&user={urllib.parse.quote(user_login or '')}"

    payload_data = json.dumps({
        'telegram_id': telegram_id,
        'user_login': user_login,
        'subscription_type': subscription_type,
        'order_id': order_id,
        'amount': amount
    })

    try:
        response = requests.post(
            f'{PLATEGA_API_URL}/transaction/process',
            headers={
                'Content-Type': 'application/json',
                'X-MerchantId': PLATEGA_MERCHANT_ID,
                'X-Secret': PLATEGA_SECRET
            },
            json={
                'paymentMethod': payment_method,
                'paymentDetails': {
                    'amount': amount,
                    'currency': 'RUB'
                },
                'description': description_map.get(amount, 'Подписка SNBLD'),
                'return': return_url,
                'failedUrl': failed_url,
                'payload': payload_data
            },
            timeout=10
        )

        result = response.json()

        if result.get('transactionId'):
            return jsonify({
                'success': True,
                'payment_url': result.get('redirect'),
                'transaction_id': result.get('transactionId'),
                'order_id': order_id
            }), 200
        else:
            return jsonify({'error': 'Payment creation failed'}), 400

    except Exception as e:
        sys.stderr.write(f"Platega payment error: {e}\n")
        return jsonify({'error': 'Payment service unavailable'}), 503



@payment_bp.route('/api/payment_callback', methods=['POST', 'GET'])
def payment_callback():
    """Webhook для уведомлений от Platega о статусе платежа"""

    try:
        if request.method == 'GET':
            data = dict(request.args)
            signature = request.args.get('X-Signature', '')
        else:
            data = request.json or dict(request.form)
            signature = request.headers.get('X-Signature', '')

        transaction_id = data.get('id') or data.get('transactionId')
        status = data.get('status')

        if not _verify_platega_signature(data, signature):
            logger.warning("Неверная подпись webhook: transaction=%s", transaction_id)
            return jsonify({'error': 'Invalid signature'}), 401

        logger.debug("Получен callback: transaction=%s, status=%s", transaction_id, status)

        existing_key = Key.query.filter_by(source='platega_payment').filter(Key.key.contains(transaction_id[:8])).first()
        if existing_key:
            logger.debug("Duplicate callback игнорирован: %s", transaction_id)
            return jsonify({'status': 'ok'}), 200

        user_login = None
        telegram_id = None
        subscription_type = None

        if status == 'CONFIRMED' and transaction_id:
            try:
                logger.debug("Запрашиваем детали транзакции %s из Platega API", transaction_id)
                tx_response = requests.get(
                    f'{PLATEGA_API_URL}/transaction/{transaction_id}',
                    headers={
                        'X-MerchantId': PLATEGA_MERCHANT_ID,
                        'X-Secret': PLATEGA_SECRET
                    },
                    timeout=10
                )

                if tx_response.status_code != 200:
                    sys.stderr.write(f"[PAYMENT ERROR] Ошибка API: {tx_response.status_code}\n")
                    send_telegram_message(ADMIN_CHAT_ID, f"⚠️ Ошибка получения транзакции Platega: {transaction_id}\nКод: {tx_response.status_code}")
                    return jsonify({'error': 'Transaction fetch failed'}), 500

                tx_data = tx_response.json()
                payload = tx_data.get('payload')

                if payload:
                    payload_data = json.loads(payload) if isinstance(payload, str) else payload
                    user_login = payload_data.get('user_login')
                    telegram_id = payload_data.get('telegram_id')
                    subscription_type = payload_data.get('subscription_type')
                    # Подстраховка: даже если payload старый или подделан, срок берём из суммы.
                    try:
                        _amt = int(payload_data.get('amount'))
                    except (TypeError, ValueError):
                        _amt = None
                    _derived = AMOUNT_TO_TYPE.get(_amt)
                    if _derived:
                        if subscription_type and subscription_type != _derived:
                            logger.warning('payment_callback: в payload тип %s, а по сумме %s руб — беру %s',
                                           subscription_type, _amt, _derived)
                        subscription_type = _derived
                    logger.debug("[PAYMENT] Получен payload: tg={telegram_id}, login={user_login}, type={subscription_type}\n")

            except Exception as e:
                sys.stderr.write(f"[PAYMENT ERROR] Не удалось получить транзакцию: {e}\n")
                send_telegram_message(ADMIN_CHAT_ID, f"⚠️ Ошибка получения транзакции Platega: {transaction_id}\n{e}")
                return jsonify({'error': 'Transaction fetch failed'}), 500

        if status == 'CONFIRMED':
            key_type = subscription_type or '30d'
            sys.stdout.write(f"[PAYMENT OK] transaction_id={transaction_id}, user_login={user_login}, telegram_id={telegram_id}, key_type={key_type}\n")
            

            actual_telegram_id = None
            user = None

            if user_login:
                user = User.query.filter_by(login=user_login).first()
                if user:
                    logger.debug("[PAYMENT] Найден пользователь по логину: {user_login}, id={user.id}\n")
                    if user.telegram_id:
                        actual_telegram_id = user.telegram_id
                else:
                    sys.stderr.write(f"[PAYMENT ERROR] Пользователь не найден: {user_login}\n")

            if not actual_telegram_id and telegram_id and str(telegram_id) and not str(telegram_id).startswith('web_'):
                actual_telegram_id = telegram_id
                logger.debug("[PAYMENT] Используем прямой telegram_id: {telegram_id}\n")

            if not user_login and not actual_telegram_id:
                sys.stderr.write(f"[PAYMENT ERROR] Не удалось определить получателя для transaction={transaction_id}\n")
                send_telegram_message(ADMIN_CHAT_ID, f"⚠️ Ошибка: не определён получатель\nTransaction: {transaction_id}")
                return jsonify({'error': 'No recipient'}), 400

            key_str = generate_key(key_type, source=f'platega_payment_{transaction_id}')

            expires_at = None
            if key_type != 'permanent':
                days_map = {'test': 1, '30d': 30, '180d': 180, '365d': 365}
                expires_at = datetime.utcnow() + timedelta(days=days_map.get(key_type, 30))

            user_hwid = None
            if user_login and user:
                if not user.hwid:
                    user.hwid = 'web_' + secrets.token_hex(8)
                    db.session.commit()
                user_hwid = user.hwid

            new_key = Key(
                key=key_str,
                key_type=key_type,
                source='platega_payment',
                purchaser_tg_id=actual_telegram_id or str(telegram_id) or user_login,
                used_by=None,
                user_id=user.id if user else None,
                is_active=True,
                activated_at=None,
                expires_at=expires_at
            )

            db.session.add(new_key)
            db.session.commit()

            try:
                if actual_telegram_id:
                    user_msg = f"✅ Оплата успешна!\n\n🔑 Ваш ключ: <code>{key_str}</code>\n📅 Подписка: {key_type}\n\n⏱ Отсчёт дней начнётся после того как вы введёте этот ключ в программу.\n\nКлюч уже виден в вашем личном кабинете."
                    webapp_url = f"https://snbld.ru/webapp"
                    reply_markup = {"inline_keyboard": [[{"text": "📱 Открыть личный кабинет", "url": webapp_url}]]}
                    url = f"{TG_API}/bot{BOT_TOKEN}/sendMessage"
                    requests.post(url, json={
                        "chat_id": actual_telegram_id,
                        "text": user_msg,
                        "parse_mode": "HTML",
                        "reply_markup": reply_markup
                    }, timeout=10)
                elif user_login:
                    sys.stdout.write(f"Web payment: {user_login} получил ключ {key_str}\n")
            except Exception as e:
                sys.stderr.write(f"Error отправки сообщения: {e}\n")

            send_telegram_message(ADMIN_CHAT_ID, f"✅ Оплата Platega!\nTG: {actual_telegram_id or 'N/A'}\nЛогин: {user_login or 'N/A'}\nКлюч: {key_str}\nТип: {key_type}")

            sys.stdout.write(f"[PAYMENT SUCCESS] Ключ создан и сохранен: {key_str}\n")
            

            return jsonify({'status': 'ok'}), 200

        elif status == 'CANCELED':
            send_telegram_message(ADMIN_CHAT_ID, f"❌ Платёж отменён\nID: {transaction_id}")

        return jsonify({'status': 'ok'}), 200

    except Exception as e:
        sys.stderr.write(f"Callback error: {e}\n")
        import traceback
        traceback.print_exc()
        send_telegram_message(ADMIN_CHAT_ID, f"🔥 Ошибка в callback Platega:\n{str(e)}")
        return jsonify({'error': str(e)}), 500
