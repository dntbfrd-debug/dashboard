
import os as _tg_os
TG_API = _tg_os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
"""Дашборд сотрудников · выручка, погода и закуп.

Часть бывшего routes/dashboard.py, разделённого по темам 01.10.2026.
Закуп: разбор текста, отправка в Telegram и VK.
"""
from flask import request, jsonify
from datetime import datetime
import json
import os
import requests

from models import DailyRevenue, DailyNote, db
from utils import rate_limit
from app import BOT_TOKEN, GROUP_CHAT_ID, VK_API_TOKEN, VK_USER_ID, send_vk_message

from . import dashboard_bp, dashboard_auth_required


# ==================== DASHBOARD — ВЫРУЧКА И ЗАРПЛАТА ====================


@dashboard_bp.route('/api/dashboard/revenue', methods=['GET'])
@dashboard_auth_required
def api_get_revenue(user):
    year = request.args.get('year', type=int, default=datetime.utcnow().year)
    month = request.args.get('month', type=int, default=datetime.utcnow().month)
    if month < 1 or month > 12:
        return jsonify({'error': 'Некорректный месяц'}), 400

    revenues = DailyRevenue.query.filter(
        db.extract('year', DailyRevenue.date) == year,
        db.extract('month', DailyRevenue.date) == month
    ).all()
    return jsonify([r.to_dict() for r in revenues])


@dashboard_bp.route('/api/dashboard/weather')
@rate_limit(max_per_minute=20)
def api_weather():
    try:
        url = 'https://api.open-meteo.com/v1/forecast'
        params = {
            'latitude': 45.009,
            'longitude': 39.055,
            'current_weather': 'true',
            'hourly': 'temperature_2m,precipitation_probability,weathercode',
            'timezone': 'auto'
        }
        r = requests.get(url, params=params, timeout=15)
        data = r.json()
        return jsonify(data)
    except Exception as e:
        print(f"[WEATHER ERROR] {type(e).__name__}: {e}")
        return jsonify({'error': str(e), 'type': type(e).__name__}), 502

@dashboard_bp.route('/api/dashboard/revenue', methods=['POST'])
@rate_limit(max_per_minute=30)
@dashboard_auth_required
def api_set_revenue(user):
    data = request.json
    date_str = data.get('date')
    amount = data.get('amount')

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400
    if amount is None:
        return jsonify({'error': 'amount обязателен'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    try:
        amount = float(amount)
    except (ValueError, TypeError):
        return jsonify({'error': 'amount должен быть числом'}), 400
    rev = DailyRevenue.query.filter_by(date=date_obj).first()
    if rev:
        rev.amount = amount
        rev.last_edited_by = user.id
        rev.updated_at = datetime.utcnow()
    else:
        rev = DailyRevenue(date=date_obj, amount=amount, entered_by=user.id)
        db.session.add(rev)

    db.session.commit()
    return jsonify({'success': True, 'date': date_str, 'amount': amount})


@dashboard_bp.route('/api/dashboard/purchase', methods=['GET'])
@dashboard_auth_required
def api_get_purchase(user):
    date_str = request.args.get('date')
    year = request.args.get('year', type=int)
    month = request.args.get('month', type=int)

    if year and month:
        notes = DailyNote.query.filter(
            db.extract('year', DailyNote.date) == year,
            db.extract('month', DailyNote.date) == month
        ).all()
        return jsonify([n.to_dict() for n in notes])

    if not date_str:
        date_obj = datetime.utcnow().date()
    else:
        try:
            date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            return jsonify({'error': 'Неверный формат даты'}), 400

    note = DailyNote.query.filter_by(date=date_obj).first()
    return jsonify(note.to_dict() if note else {'date': date_obj.isoformat(), 'text': ''})


@dashboard_bp.route('/api/dashboard/purchase', methods=['POST'])
@rate_limit(max_per_minute=30)
@dashboard_auth_required
def api_save_purchase(user):
    data = request.json
    date_str = data.get('date')
    text = data.get('text', '')

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:

        return jsonify({'error': 'Неверный формат даты'}), 400

    note = DailyNote.query.filter_by(date=date_obj).first()
    if note:
        note.text = text
        note.last_edited_by = user.id
        note.updated_at = datetime.utcnow()
    else:
        note = DailyNote(date=date_obj, text=text, created_by=user.id, last_edited_by=user.id)
        db.session.add(note)

    db.session.commit()
    return jsonify({'success': True, 'date': date_str, 'text': text})


@dashboard_bp.route('/api/dashboard/purchase/parse', methods=['POST'])
@rate_limit(max_per_minute=5)
@dashboard_auth_required
def api_parse_purchase(user):
    data = request.json
    raw_text = (data.get('text') or '').strip()
    if not raw_text:
        return jsonify({'error': 'Пустой текст'}), 400

    ds_key = os.environ.get('DEEPSEEK_API_KEY')
    if not ds_key:
        return jsonify({'error': 'API-ключ DeepSeek не настроен'}), 500

    try:
        resp = requests.post(
            'https://api.deepseek.com/chat/completions',
            headers={
                'Authorization': f'Bearer {ds_key}',
                'Content-Type': 'application/json',
            },
            json={
                'model': 'deepseek-chat',
                'messages': [
                    {
                        'role': 'system',
                        'content': (
                            'Ты помощник для составления списков. Из текста (голосового или набранного) '
                            'выдели товары и количества. Верни ПРОНУМЕРОВАННЫЙ СПИСОК, '
                            'каждый товар с новой строки в формате: "1. Название товара — 2 шт". '
                            'Если количество не указано — пиши "1 шт". '
                            'Убирай лишние слова (вводные фразы, междометия). '
                            'Если текст не содержит товаров — верни "Товары не найдены". '
                            'НЕ пиши ничего кроме списка.'
                        ),
                    },
                    {'role': 'user', 'content': raw_text},
                ],
                'max_tokens': 600,
                'temperature': 0.1,
            },
            timeout=20,
        )
        if resp.status_code != 200:
            err_msg = f'DeepSeek: HTTP {resp.status_code} - {resp.text[:200]}'
            with open('/home/s/snbld/snbld.сервер.tech/tmp/parse_error.log', 'a') as f:
                f.write(f'{datetime.utcnow()} | {err_msg}\n')
            return jsonify({'error': err_msg}), 502
        body = resp.json()
        parsed = body['choices'][0]['message']['content'].strip()
        if not parsed:
            err_msg = f'Empty response from AI: {json.dumps(body, ensure_ascii=False)[:300]}'
            with open('/home/s/snbld/snbld.сервер.tech/tmp/parse_error.log', 'a') as f:
                f.write(f'{datetime.utcnow()} | {err_msg}\n')
            return jsonify({'error': 'Пустой ответ от нейросети'}), 502
    except requests.exceptions.Timeout:
        err_msg = 'DeepSeek: таймаут запроса'
        with open('/home/s/snbld/snbld.сервер.tech/tmp/parse_error.log', 'a') as f:
            f.write(f'{datetime.utcnow()} | {err_msg}\n')
        return jsonify({'error': err_msg}), 502
    except Exception as e:
        err_msg = f'DeepSeek: {type(e).__name__}: {e}'
        with open('/home/s/snbld/snbld.сервер.tech/tmp/parse_error.log', 'a') as f:
            f.write(f'{datetime.utcnow()} | {err_msg}\n')
        return jsonify({'error': f'Ошибка парсинга: {type(e).__name__}'}), 502

    return jsonify({'success': True, 'text': parsed})


@dashboard_bp.route('/api/dashboard/purchase/send', methods=['POST'])
@dashboard_auth_required
def api_send_purchase_tg(user):
    data = request.json
    date_str = data.get('date', '')
    text = (data.get('text') or '').strip()

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400
    if not text:
        return jsonify({'error': 'Пустой текст закупа'}), 400

    bot_token = os.environ.get('BOT_TOKEN', '')
    chat_id = os.environ.get('GROUP_CHAT_ID', '')
    if not bot_token or not chat_id:
        return jsonify({'error': 'Telegram не настроен'}), 500

    # Сохраняем в БД если ещё нет
    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        note = DailyNote.query.filter_by(date=date_obj).first()
        if note:
            note.text = text
            note.updated_at = datetime.utcnow()
        else:
            note = DailyNote(date=date_obj, text=text, created_by=user.id)
            db.session.add(note)
        db.session.commit()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    # Формируем сообщение
    msg = f'🛒 Закуп на {date_str}\n\n{text}\n\nОт: {user.login}'

    # Отправляем
    try:
        r = requests.post(
            f'{TG_API}/bot{bot_token}/sendMessage',
            json={'chat_id': chat_id, 'text': msg},
            timeout=10,
        )
        r.raise_for_status()
    except Exception as e:
        print(f'[TG SEND ERROR] {type(e).__name__}: {e}')
        return jsonify({'error': f'Ошибка отправки: {str(e)}'}), 502

    return jsonify({'success': True, 'date': date_str})


@dashboard_bp.route('/api/dashboard/purchase/send-vk', methods=['POST'])
@dashboard_auth_required
def api_send_purchase_vk(user):
    data = request.json
    date_str = data.get('date', '')
    text = (data.get('text') or '').strip()

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400
    if not text:
        return jsonify({'error': 'Пустой текст закупа'}), 400

    vk_token = os.environ.get('VK_API_TOKEN', VK_API_TOKEN)
    vk_user_id = os.environ.get('VK_USER_ID', VK_USER_ID)
    if not vk_token or not vk_user_id:
        return jsonify({'error': 'VK не настроен'}), 500

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        note = DailyNote.query.filter_by(date=date_obj).first()
        if note:
            note.text = text
            note.updated_at = datetime.utcnow()
        else:
            note = DailyNote(date=date_obj, text=text, created_by=user.id)
            db.session.add(note)
        db.session.commit()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    msg = f'🛒 Закуп на {date_str}\n\n{text}\n\nОт: {user.login}'

    result = send_vk_message(vk_user_id, msg)
    if result is None:
        return jsonify({'error': 'Ошибка отправки в VK'}), 502

    return jsonify({'success': True, 'date': date_str})


