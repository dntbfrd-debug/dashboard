from flask import Blueprint, request, jsonify, send_file
from datetime import datetime, timedelta
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.parse

from models import User, BannedHWID, Key, Session, db
from config import (BOT_TOKEN, ADMIN_CHAT_ID, DOWNLOAD_URL)
from utils import rate_limit
from app import (send_telegram_message, generate_fsession_id, is_hwid_banned,
                 generate_key, get_expiry_date, get_active_key_for_hwid,
                 BOT_TOKEN, ADMIN_CHAT_ID, DOWNLOAD_URL, cleanup_expired_key,
                 DOWNLOADS_DIR)


keys_bp = Blueprint('keys', __name__, url_prefix='')


@keys_bp.route('/activate_key', methods=['POST'])
@keys_bp.route('/api/activate_key', methods=['POST'])
@rate_limit(max_per_minute=10)
def activate_key():

    """Активация ключа (поддерживает старый и новый адрес)"""

    data = request.json

    key_str = data.get('key')

    hwid = data.get('hwid')

    telegram_id = data.get('telegram_id')

    if not key_str:

        return jsonify({'error': 'Ключ обязателен'}), 400

    key = Key.query.filter_by(key=key_str).first()

    if not key:

        return jsonify({'error': 'Ключ не найден'}), 404

    if not key.is_active:

        return jsonify({'error': 'Ключ заблокирован или деактивирован'}), 403

    if key.used_by:
        return jsonify({'error': 'Ключ уже использован'}), 403

    if key.expires_at and key.expires_at < datetime.utcnow():
        cleanup_expired_key(key)
        return jsonify({'error': 'Срок действия ключа истёк'}), 403

    if not hwid and not telegram_id:
        return jsonify({'error': 'Не указан HWID или Telegram ID'}), 400

    if hwid and is_hwid_banned(hwid):
        return jsonify({'error': 'Ваш компьютер заблокирован'}), 403

    # Атомарное обновление — защита от гонки
    bind_id = hwid or telegram_id
    updated = Key.query.filter_by(id=key.id, used_by=None).update(
        {'used_by': bind_id, 'used_at': datetime.utcnow(), 'activated_at': datetime.utcnow()},
        synchronize_session=False
    )
    if updated == 0:
        db.session.refresh(key)
        if key.used_by:
            return jsonify({'error': 'Ключ уже использован'}), 403
        return jsonify({'error': 'Не удалось активировать ключ'}), 500

    db.session.refresh(key)
    
    if not key.expires_at and key.key_type != 'permanent':
        key.expires_at = get_expiry_date(key.key_type)

    # Создаём сессию как в новой версии
    fsession_id = generate_fsession_id()
    new_session = Session(
        session_id=fsession_id,
        key_id=key.id,
        key=key_str,
        ip_address=request.remote_addr
    )
    db.session.add(new_session)
    
    db.session.commit()

    send_telegram_message(ADMIN_CHAT_ID, f"🔑 Ключ {key.key_type} активирован на {key.used_by}")

    return jsonify({
        'success': True,
        'session_id': fsession_id,
        'key_type': key.key_type,
        'expires_at': key.expires_at.isoformat() if key.expires_at else None,
        'message': 'Ключ успешно активирован'
    }), 200

@keys_bp.route('/api/check_key', methods=['POST'])
@rate_limit(max_per_minute=10)
def api_check_key():

    """Проверить ключ активации (для программы)"""

    data = request.json

    key_str = data.get('key')

    hwid = data.get('hwid')


    if not key_str:

        return jsonify({'valid': False, 'error': 'Key required'}), 400


    key = Key.query.filter_by(key=key_str).first()

    if not key:

        return jsonify({'valid': False, 'error': 'Key not found', 'blocked': False}), 200


    # Ключ заблокирован (вручную в админке)

    if not key.is_active:

        return jsonify({

            'valid': False,

            'error': 'Key is inactive',

            'blocked': True,

            'activated': key.activated_at is not None

        }), 200


    # Проверяем HWID — защита от передачи ключа другому
    if key.activated_at and key.used_by:
        if not hwid or key.used_by != hwid:
            return jsonify({
                'valid': False,
                'error': 'HWID mismatch',
                'blocked': True,
                'activated': True
            }), 200


    if key.expires_at and key.expires_at < datetime.utcnow():
        cleanup_expired_key(key)
        return jsonify({'valid': False, 'error': 'Key expired', 'blocked': False}), 200


    return jsonify({

        'valid': True,

        'key_type': key.key_type,

        'expires_at': key.expires_at.isoformat() if key.expires_at else None,

        'activated': key.activated_at is not None,

        'blocked': False

    }), 200

def _init_data_telegram_id(init_data):
    """telegram_id из ПОДПИСАННОЙ initData Telegram. None — если подписи нет или она неверна.

    Нужен, чтобы чужой запрос не мог назваться любым telegram_id (см. get_key_by_telegram).
    Алгоритм тот же, что в routes/auth.py:auth: HMAC-SHA256 на ключе HMAC('WebAppData', BOT_TOKEN).
    """
    if not init_data:
        return None
    try:
        params = urllib.parse.parse_qs(init_data)
        received = params.get('hash', [''])[0]
        if not received:
            return None
        check_list = sorted(f'{k}={v[0]}' for k, v in params.items() if k != 'hash')
        secret_key = hmac.new(b'WebAppData', BOT_TOKEN.encode(), hashlib.sha256).digest()
        expected = hmac.new(secret_key, '\n'.join(check_list).encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, received):
            return None
        # Свежесть: подпись не стареет, поэтому перехваченную initData нельзя принимать вечно.
        auth_date = int(params.get('auth_date', ['0'])[0])
        if auth_date <= 0 or time.time() - auth_date > 86400:
            return None
        user = json.loads(params.get('user', ['{}'])[0])
    except Exception:
        return None
    uid = user.get('id')
    return str(uid) if uid else None


@keys_bp.route('/api/get_key_by_telegram', methods=['POST'])
@rate_limit(max_per_minute=10)
def get_key_by_telegram():
    data = request.json or {}

    # telegram_id берём ТОЛЬКО из подписанной initData Telegram. Раньше он брался из запроса:
    # один POST с чужим id отдавал чужой рабочий ключ (и без лимита — можно было перебирать).
    telegram_id = _init_data_telegram_id(data.get('initData'))

    if not telegram_id:

        return jsonify({'error': 'Требуется подписанная initData Telegram'}), 403

    key = Key.query.filter_by(used_by=telegram_id, is_active=True).first()

    if not key:

        key = Key.query.filter_by(purchaser_tg_id=telegram_id, is_active=True).first()

    if key:

        return jsonify({

            'key': key.key,

            'key_type': key.key_type,

            'expires_at': key.expires_at.isoformat() if key.expires_at else None,

        }), 200

    else:

        return jsonify({'error': 'No key found'}), 404


# ------------------- СКАЧИВАНИЕ ПРОГРАММЫ -------------------


@keys_bp.route('/download/<key>')
def download_program(key):
    key_obj = Key.query.filter_by(key=key).first()

    if not key_obj:

        return "❌ Ключ не найден", 404


    if not key_obj.is_active:

        return "❌ Ключ заблокирован", 403


    if key_obj.expires_at and key_obj.expires_at < datetime.utcnow():
        cleanup_expired_key(key_obj)
        return "Ключ истёк", 403

    updated = Key.query.filter_by(id=key_obj.id).filter(Key.download_count < 3).update(
        {'download_count': Key.download_count + 1}, synchronize_session=False
    )
    if updated == 0:
        return "Лимит скачиваний исчерпан. Обратитесь в поддержку", 400
    db.session.refresh(key_obj)


    exe_name = 'snbldsetup.exe'
    exe_path = os.path.join(DOWNLOADS_DIR, exe_name)

    if not os.path.exists(exe_path):
        return 'Программа не найдена на сервере. Обратитесь к администратору.', 500

    try:
        return send_file(
            exe_path,
            mimetype='application/octet-stream',
            as_attachment=True,
            download_name=exe_name
        )
    except Exception as e:
        sys.stderr.write(f"Ошибка отдачи файла: {e}\n")
        return "Ошибка при подготовке файла к скачиванию", 500

