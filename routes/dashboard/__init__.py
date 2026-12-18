"""Дашборд сотрудников — общая часть: blueprint и проверка токена.

Раньше весь дашборд лежал одним файлом routes/dashboard.py (1127 строк).
01.10.2026 он разделён по темам на модули рядом:
  pages_auth.py          вход и профиль — страница, регистрация, вход, смена пароля
  employees_schedule.py  сотрудники, аватары, график смен, сводка
  revenue_purchase.py    выручка, погода, закуп (парсинг и отправка в TG/VK)
  arrivals.py            приход продукции и фотографии
  chat_special.py        чат смены, скриншот графика, праздники и больничные
  revisions.py           лист ревизии
Обработчики подключаются в конце файла: им нужен blueprint, объявленный выше.
"""
from flask import Blueprint, request, jsonify
from functools import wraps

from models import User, UserToken

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='')


def dashboard_auth_required(f):
    """Декоратор: проверяет токен в заголовке Authorization"""
    @wraps(f)
    def wrapped(*args, **kwargs):
        auth = request.headers.get('Authorization', '')
        if not auth.startswith('Bearer '):
            return jsonify({'error': 'Требуется авторизация'}), 401
        token = auth[7:]
        user = User.query.filter_by(token=token).first()
        if not user or user.status != 'Активен' or not user.is_token_valid():
            ut = UserToken.query.filter_by(token=token).first()
            if not ut or not ut.is_valid():
                return jsonify({'error': 'Недействительный токен'}), 401
            user = ut.user
            if user.status != 'Активен':
                return jsonify({'error': 'Недействительный токен'}), 401
        return f(user=user, *args, **kwargs)
    return wrapped


# --- маршруты: импорт в конце, иначе круговые ссылки (модули берут blueprint отсюда) ---
from . import (  # noqa: E402,F401
    pages_auth,
    employees_schedule,
    revenue_purchase,
    arrivals,
    chat_special,
    revisions,
)
