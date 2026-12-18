
import os as _tg_os
TG_API = _tg_os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
"""Дашборд сотрудников · приход продукции и фотографии.

Часть бывшего routes/dashboard.py, разделённого по темам 01.10.2026.
"""
from flask import request, jsonify, send_file
from datetime import datetime
import json
import os
import uuid
import requests

from models import ArrivalNote, ArrivalPhoto, db
from utils import rate_limit
from app import basedir, BOT_TOKEN, GROUP_CHAT_ID, VK_API_TOKEN, VK_USER_ID, send_vk_message, upload_vk_photo

from . import dashboard_bp, dashboard_auth_required


# ── Arrivals (Приход продукции) ──

@dashboard_bp.route('/api/dashboard/arrivals', methods=['GET'])
@dashboard_auth_required
def api_get_arrivals(user):
    date_str = request.args.get('date')
    if date_str:
        try:
            date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            return jsonify({'error': 'Неверный формат даты'}), 400
        note = ArrivalNote.query.filter_by(date=date_obj).first()
        return jsonify(note.to_dict() if note else {'date': date_str, 'text': '', 'photo_count': 0})

    year = request.args.get('year', type=int, default=datetime.utcnow().year)
    month = request.args.get('month', type=int, default=datetime.utcnow().month)
    notes = ArrivalNote.query.filter(
        db.extract('year', ArrivalNote.date) == year,
        db.extract('month', ArrivalNote.date) == month
    ).order_by(ArrivalNote.date.asc()).all()
    return jsonify([n.to_dict() for n in notes])


@dashboard_bp.route('/api/dashboard/arrivals', methods=['POST'])
@rate_limit(max_per_minute=30)
@dashboard_auth_required
def api_save_arrival(user):
    data = request.json
    date_str = data.get('date')
    text = data.get('text', '')

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    note = ArrivalNote.query.filter_by(date=date_obj).first()
    if note:
        note.text = text
        note.updated_at = datetime.utcnow()
    else:
        note = ArrivalNote(date=date_obj, text=text, created_by=user.id)
        db.session.add(note)

    db.session.commit()
    return jsonify(note.to_dict())


@dashboard_bp.route('/api/dashboard/arrivals/photos', methods=['POST'])
@dashboard_auth_required
def api_upload_arrival_photo(user):
    date_str = request.form.get('date')
    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    file = request.files.get('photo')
    if not file or not file.filename:
        return jsonify({'error': 'Файл не загружен'}), 400

    import uuid
    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else 'jpg'
    if ext not in ('jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'):
        ext = 'jpg'
    safe_name = f"{uuid.uuid4().hex}.{ext}"

    base_dir = os.path.join(basedir, 'static', 'arrivals', date_str)
    os.makedirs(base_dir, exist_ok=True)
    filepath = os.path.join(base_dir, safe_name)
    file.save(filepath)

    note = ArrivalNote.query.filter_by(date=date_obj).first()
    if not note:
        note = ArrivalNote(date=date_obj, text='', created_by=user.id)
        db.session.add(note)
        db.session.flush()

    photo = ArrivalPhoto(arrival_id=note.id, filename=safe_name)
    db.session.add(photo)
    db.session.commit()

    return jsonify({
        'success': True,
        'filename': safe_name,
        'date': date_str,
        'photo_count': note.photos.count(),
    })


@dashboard_bp.route('/api/dashboard/arrivals/photos', methods=['DELETE'])
@dashboard_auth_required
def api_delete_arrival_photo(user):
    date_str = request.args.get('date', '')
    filename = request.args.get('file', '')
    if not date_str or not filename:
        return jsonify({'error': 'date и file обязательны'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    photo = ArrivalPhoto.query.filter_by(filename=filename).first()
    if not photo:
        return jsonify({'error': 'Фото не найдено'}), 404

    base_dir = os.path.join(basedir, 'static', 'arrivals', date_str)
    filepath = os.path.join(base_dir, filename)
    if os.path.exists(filepath):
        os.remove(filepath)

    db.session.delete(photo)
    db.session.commit()

    note = ArrivalNote.query.filter_by(date=date_obj).first()
    return jsonify({
        'success': True,
        'photo_count': note.photos.count() if note else 0,
    })


@dashboard_bp.route('/api/dashboard/arrivals/photo')
@dashboard_auth_required
def api_get_arrival_photo(user):
    date_str = request.args.get('date', '')
    filename = request.args.get('file', '')
    if not date_str or not filename:
        return '', 404
    safe_date = os.path.basename(date_str)
    safe_file = os.path.basename(filename)
    base_dir = os.path.join(basedir, 'static', 'arrivals', safe_date)
    filepath = os.path.join(base_dir, safe_file)
    real_base = os.path.realpath(os.path.join(basedir, 'static', 'arrivals'))
    if not os.path.realpath(filepath).startswith(real_base):
        return '', 403
    if not os.path.exists(filepath):
        return '', 404
    return send_file(filepath)


@dashboard_bp.route('/api/dashboard/arrivals/send', methods=['POST'])
@dashboard_auth_required
def api_send_arrival_tg(user):
    data = request.json
    date_str = data.get('date', '')
    text = (data.get('text') or '').strip()

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400
    if not text:
        return jsonify({'error': 'Пустой текст прихода'}), 400

    bot_token = os.environ.get('BOT_TOKEN', '')
    chat_id = os.environ.get('GROUP_CHAT_ID', '')
    if not bot_token or not chat_id:
        return jsonify({'error': 'Telegram не настроен'}), 500

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        note = ArrivalNote.query.filter_by(date=date_obj).first()
        if note:
            note.text = text
            note.updated_at = datetime.utcnow()
        else:
            note = ArrivalNote(date=date_obj, text=text, created_by=user.id)
            db.session.add(note)
        db.session.commit()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    msg = f'📦 Приход на {date_str}\n\n{text}\n\nОт: {user.login}'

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

    # Отправляем фото
    photos_sent = 0
    if note:
        base_dir = os.path.join(basedir, 'static', 'arrivals', date_str)
        for p in note.photos.order_by(ArrivalPhoto.id).all():
            filepath = os.path.join(base_dir, p.filename)
            if not os.path.exists(filepath):
                continue
            try:
                with open(filepath, 'rb') as f:
                    r = requests.post(
                        f'{TG_API}/bot{bot_token}/sendPhoto',
                        data={'chat_id': chat_id},
                        files={'photo': (p.filename, f)},
                        timeout=30,
                    )
                    r.raise_for_status()
                photos_sent += 1
            except Exception as e:
                print(f'[TG PHOTO ERROR] {p.filename}: {e}')

    return jsonify({'success': True, 'date': date_str, 'photos_sent': photos_sent})


@dashboard_bp.route('/api/dashboard/arrivals/send-vk', methods=['POST'])
@dashboard_auth_required
def api_send_arrival_vk(user):
    data = request.json
    date_str = data.get('date', '')
    text = (data.get('text') or '').strip()

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400
    if not text:
        return jsonify({'error': 'Пустой текст прихода'}), 400

    vk_token = os.environ.get('VK_API_TOKEN', VK_API_TOKEN)
    vk_user_id = os.environ.get('VK_USER_ID', VK_USER_ID)
    if not vk_token or not vk_user_id:
        return jsonify({'error': 'VK не настроен'}), 500

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        note = ArrivalNote.query.filter_by(date=date_obj).first()
        if note:
            note.text = text
            note.updated_at = datetime.utcnow()
        else:
            note = ArrivalNote(date=date_obj, text=text, created_by=user.id)
            db.session.add(note)
        db.session.commit()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    msg = f'📦 Приход на {date_str}\n\n{text}\n\nОт: {user.login}'

    result = send_vk_message(vk_user_id, msg)
    if result is None:
        return jsonify({'error': 'Ошибка отправки в VK'}), 502

    photos_sent = 0
    if note:
        base_dir = os.path.join(basedir, 'static', 'arrivals', date_str)
        for p in note.photos.order_by(ArrivalPhoto.id).all():
            filepath = os.path.join(base_dir, p.filename)
            if not os.path.exists(filepath):
                continue
            try:
                attachment = upload_vk_photo(filepath)
                if attachment:
                    send_vk_message(vk_user_id, '', attachment=attachment)
                    photos_sent += 1
                else:
                    print(f'[VK PHOTO ERROR] {p.filename}: upload failed')
            except Exception as e:
                print(f'[VK PHOTO ERROR] {p.filename}: {e}')

    return jsonify({'success': True, 'date': date_str, 'photos_sent': photos_sent})


