
import os as _tg_os
TG_API = _tg_os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
"""Дашборд сотрудников · чат смены, скриншот графика, праздники и больничные.

Часть бывшего routes/dashboard.py, разделённого по темам 01.10.2026.
"""
from flask import request, jsonify
from datetime import datetime, timedelta
import os
import requests

from models import Employee, SpecialDay, ChatMessage, db
from utils import rate_limit
from app import BOT_TOKEN, GROUP_CHAT_ID, SCHEDULE_CHAT_ID

from . import dashboard_bp, dashboard_auth_required


# ── Chat (дашборд-чатик, сообщения живут 12 часов) ──

@dashboard_bp.route('/api/dashboard/chat', methods=['GET'])
@dashboard_auth_required
def api_get_chat(user):
    cutoff = datetime.utcnow() - timedelta(hours=12)
    messages = ChatMessage.query.filter(ChatMessage.created_at >= cutoff)\
        .order_by(ChatMessage.created_at.asc()).all()
    return jsonify([m.to_dict() for m in messages])


@dashboard_bp.route('/api/dashboard/chat', methods=['POST'])
@rate_limit(max_per_minute=20)
@dashboard_auth_required
def api_send_chat(user):
    data = request.json
    text = (data.get('text') or '').strip()
    if not text:
        return jsonify({'error': 'Пустое сообщение'}), 400
    if len(text) > 500:
        return jsonify({'error': 'Максимум 500 символов'}), 400

    emp = Employee.query.filter_by(name=user.login).first()
    if not emp:
        return jsonify({'error': 'Сотрудник не найден'}), 404

    msg = ChatMessage(employee_id=emp.id, text=text)
    db.session.add(msg)
    db.session.commit()

    # Удаляем старые (>12ч) заодно
    cutoff = datetime.utcnow() - timedelta(hours=12)
    ChatMessage.query.filter(ChatMessage.created_at < cutoff).delete()
    db.session.commit()

    return jsonify(msg.to_dict())


# ── Schedule Screenshot ──

@dashboard_bp.route('/api/dashboard/schedule/send', methods=['POST'])
@dashboard_auth_required
def api_send_schedule_screenshot(user):
    if 'image' not in request.files:
        return jsonify({'error': 'Нет изображения'}), 400

    file = request.files['image']
    bot_token = os.environ.get('BOT_TOKEN', '')
    chat_id = os.environ.get('SCHEDULE_CHAT_ID', os.environ.get('GROUP_CHAT_ID', ''))

    if not bot_token or not chat_id:
        return jsonify({'error': 'Telegram не настроен'}), 500

    try:
        img_bytes = file.read()
        r = requests.post(
            f'{TG_API}/bot{bot_token}/sendPhoto',
            data={'chat_id': chat_id, 'caption': f'📅 График смен — отправил: {user.login}'},
            files={'photo': (file.filename or 'schedule.png', img_bytes, file.content_type or 'image/png')},
            timeout=30,
        )
        if not r.json().get('ok'):
            err = r.json().get('description', str(r.text))
            print(f'[TG SCHEDULE SCREENSHOT ERROR] {err}')
            return jsonify({'error': err}), 502
    except Exception as e:
        print(f'[TG SCHEDULE SCREENSHOT ERROR] {type(e).__name__}: {e}')
        return jsonify({'error': str(e)}), 502

    return jsonify({'success': True})


# ── Special Days (праздники/больничные/отпуска) ──

@dashboard_bp.route('/api/dashboard/special-days', methods=['GET'])
@dashboard_auth_required
def api_get_special_days(user):
    year = request.args.get('year', type=int, default=datetime.utcnow().year)
    month = request.args.get('month', type=int, default=datetime.utcnow().month)
    days = SpecialDay.query.filter(
        db.extract('year', SpecialDay.date) == year,
        db.extract('month', SpecialDay.date) == month
    ).all()
    return jsonify([d.to_dict() for d in days])


@dashboard_bp.route('/api/dashboard/special-days', methods=['POST'])
@dashboard_auth_required
def api_set_special_day(user):
    if user.role != 'admin':
        return jsonify({'error': 'Только админ'}), 403

    data = request.json
    date_str = data.get('date')
    day_type = data.get('day_type', 'holiday')
    emp_id = data.get('employee_id')

    if not date_str or day_type not in ('holiday', 'sick', 'vacation'):
        return jsonify({'error': 'Неверные данные'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    existing = SpecialDay.query.filter_by(date=date_obj, employee_id=emp_id).first()
    if existing:
        if existing.day_type == day_type:
            # Удаляем если тот же тип (toggle off)
            db.session.delete(existing)
            db.session.commit()
            return jsonify({'success': True, 'removed': True})
        existing.day_type = day_type
    else:
        sd = SpecialDay(date=date_obj, day_type=day_type, employee_id=emp_id)
        db.session.add(sd)

    db.session.commit()
    return jsonify({'success': True})

