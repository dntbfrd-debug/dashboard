
import os as _tg_os
TG_API = _tg_os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
from flask import Blueprint, request, jsonify, render_template, session as fsession
from datetime import datetime, timedelta
import secrets
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.parse
import requests
from functools import wraps

from models import User, BannedHWID, Key, Session, UserToken, Employee, ShiftEntry, db
from config import (BOT_TOKEN, ADMIN_CHAT_ID, GROUP_CHAT_ID, SCHEDULE_CHAT_ID,
                    DOWNLOAD_URL, REGISTRATION_OPEN)
from utils import rate_limit
from app import (send_telegram_message, generate_token, generate_fsession_id,
                 is_hwid_banned, generate_key, get_key_type_by_price,
                 get_key_type_by_name, get_expiry_date, get_active_key_for_hwid,
                 check_key_validity_for_hwid, generate_invite_link,
                 ADMIN_CHAT_ID, GROUP_CHAT_ID, SCHEDULE_CHAT_ID, BOT_TOKEN,
                 DOWNLOAD_URL, _verify_platega_signature, cleanup_expired_key,
                 verify_telegram_webhook)

auth_bp = Blueprint('auth', __name__, url_prefix='')


# ------------------- ЭНДПОИНТЫ ДЛЯ КЛИЕНТОВ (ОБЫЧНЫЕ) -------------------


@auth_bp.route('/register', methods=['POST'])
@rate_limit(max_per_minute=5)
def register():

    if not REGISTRATION_OPEN:
        return jsonify({'error': 'Регистрация закрыта. Аккаунт создаёт администратор — напишите в поддержку.'}), 403

    data = request.json

    username = data.get('username')
    password = data.get('password')
    hwid = data.get('hwid')

    if not username or not password or not hwid:
        return jsonify({'error': 'Логин, пароль и HWID обязательны'}), 400

    if User.query.filter_by(login=username).first():
        return jsonify({'error': 'Пользователь уже существует'}), 400

    if is_hwid_banned(hwid):
        return jsonify({'error': 'Этот компьютер заблокирован. Регистрация невозможна.'}), 403

    token = generate_token()

    new_user = User(login=username, hwid=hwid, token=token)

    new_user.set_password(password)

    db.session.add(new_user)

    db.session.commit()

    return jsonify({'message': 'Регистрация успешна', 'token': token}), 200



@auth_bp.route('/login', methods=['POST'])
@rate_limit(max_per_minute=10)
def login():

    data = request.json

    username = data.get('username')
    password = data.get('password')
    hwid = data.get('hwid')

    if not username or not password or not hwid:
        return jsonify({'error': 'Логин, пароль и HWID обязательны'}), 400

    user = User.query.filter_by(login=username).first()

    if not user:

        return jsonify({'error': 'Пользователь не найден'}), 404

    if is_hwid_banned(hwid):

        return jsonify({'error': 'Этот компьютер заблокирован. Вход невозможен.'}), 403

    if user.status != 'Активен':

        return jsonify({'error': 'Аккаунт заблокирован'}), 403

    if not user.check_password(password):

        return jsonify({'error': 'Неверный пароль'}), 401

    if user.needs_hash_upgrade():
        user.set_password(password)
        db.session.flush()

    if user.hwid and user.hwid != hwid:

        return jsonify({'error': 'HWID не совпадает'}), 403

    token = generate_token()

    user.token = token

    user.last_login = datetime.utcnow()

    user.last_seen = datetime.utcnow()

    db.session.commit()

    return jsonify({'message': 'Вход выполнен', 'token': token}), 200



@auth_bp.route('/check_token', methods=['POST'])

def check_token():

    data = request.json

    token = data.get('token')

    if not token:

        return jsonify({'error': 'Токен не предоставлен'}), 400

    user = User.query.filter_by(token=token).first()

    if not user:

        return jsonify({'error': 'Токен недействителен'}), 404

    if user.status != 'Активен':

        return jsonify({'error': 'Пользователь заблокирован или удалён'}), 403

    if user.hwid and is_hwid_banned(user.hwid):

        return jsonify({'error': 'Ваш компьютер заблокирован'}), 403

    # Проверяем ключ для всех пользователей
    key = None
    if user.hwid and not user.hwid.startswith('web_'):
        # Для Telegram пользователей

        key = get_active_key_for_hwid(user.hwid)
    elif user.hwid and user.hwid.startswith('web_'):
        # Для веб-пользователей - ищем ключ по used_by (активированные) ИЛИ по purchaser_tg_id (неактивированные, только что купленные)
        # purchaser_tg_id может содержать как login так и hwid веб пользователя
        key = Key.query.filter(
            (Key.used_by == user.hwid) | (Key.used_by == user.login) | (Key.purchaser_tg_id == user.login) | (Key.purchaser_tg_id == user.hwid),
            Key.is_active == True
        ).first()
        if key and key.expires_at and key.expires_at < datetime.utcnow():
            cleanup_expired_key(key)
            key = None

    if not key:
        return jsonify({'message': 'Токен действителен', 'key': None}), 200

    user.last_seen = datetime.utcnow()
    db.session.commit()

    return jsonify({'message': 'Токен действителен', 'key': key.key}), 200


# ------------------- API ДЛЯ МИНИ-ПРИЛОЖЕНИЯ -------------------


@auth_bp.route('/api/auth', methods=['POST'])
def auth():
    data = request.json
    init_data = data.get('initData')
    if not init_data:
        return jsonify({'error': 'No initData'}), 400

    params = urllib.parse.parse_qs(init_data)
    received_hash = params.get('hash', [''])[0]
    if not received_hash:
        return jsonify({'error': 'No hash in initData'}), 400

    check_list = sorted(
        f"{k}={v[0]}" for k, v in params.items() if k != 'hash'
    )
    data_check_string = "\n".join(check_list)
    secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    expected_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_hash, received_hash):
        return jsonify({'error': 'Invalid initData signature'}), 403

    # Свежесть initData (безопасность, 28.09.2026). Подпись не стареет: перехваченную или
    # засветившуюся в логах/истории initData можно было предъявлять сколько угодно долго.
    # 24 часа — окно Telegram; мини-апп открывается заново на каждый вход, так что это не мешает.
    try:
        auth_date = int(params.get('auth_date', ['0'])[0])
    except (TypeError, ValueError):
        auth_date = 0
    if auth_date <= 0 or time.time() - auth_date > 86400:
        return jsonify({'error': 'initData expired'}), 403

    user_str = params.get('user', [''])[0]
    if user_str:
        user_info = json.loads(user_str)
        telegram_id = str(user_info.get('id'))
        return jsonify({'telegram_id': telegram_id})

    return jsonify({'error': 'No user data'}), 400



@auth_bp.route('/api/check_hwid', methods=['POST'])
@rate_limit(max_per_minute=10)
def api_check_hwid():

    try:
        data = request.json

        if not data:
            return jsonify({'error': 'Некорректные данные запроса'}), 400

        hwid = data.get('hwid')

        if not hwid:

            return jsonify({'error': 'HWID required'}), 400

        key = Key.query.filter_by(used_by=hwid, is_active=True).first()

        if not key:

            return jsonify({'valid': False, 'error': 'No active key'}), 200

        if key.expires_at and key.expires_at < datetime.utcnow():
            cleanup_expired_key(key)
            return jsonify({'valid': False, 'error': 'Key expired'}), 200

        return jsonify({

            'valid': True,

            'key_type': key.key_type,

            'expires_at': key.expires_at.isoformat() if key.expires_at else None,

        }), 200
        
    except Exception as e:
        import sys
        sys.stderr.write(f"Ошибка в api_check_hwid: {e}\n")
        return jsonify({'error': 'Внутренняя ошибка сервера'}), 500






@auth_bp.route('/api/check_fsession', methods=['POST'])
@auth_bp.route('/api/check_session', methods=['POST'])

def api_check_fsession():

    try:
        data = request.json

        if not data:
            return jsonify({'error': 'Некорректные данные запроса'}), 400

        # Поддержка как fsession_id, так и session_id для обратной совместимости
        fsession_id = data.get('fsession_id') or data.get('session_id')

        hwid = data.get('hwid')

        
        if not fsession_id:

            return jsonify({'valid': False, 'error': 'Session ID required'}), 400

        
        fsession_obj = Session.query.filter_by(session_id=fsession_id, is_active=True).first()

        if not fsession_obj:

            return jsonify({'valid': False, 'error': 'Session not found', 'blocked': False}), 200

        
        # Проверяем что ключ ещё валиден

        key = db.session.get(Key, fsession_obj.key_id)

        if not key:

            fsession_obj.is_active = False

            db.session.commit()

            return jsonify({'valid': False, 'error': 'Key deleted', 'blocked': True}), 200

        
        # Ключ заблокирован в админке

        if not key.is_active:

            fsession_obj.is_active = False

            db.session.commit()

            return jsonify({

                'valid': False,

                'error': 'Key is no longer active',

                'blocked': True,

                'activated': key.activated_at is not None

            }), 200

        
        if key.expires_at and key.expires_at < datetime.utcnow():
            cleanup_expired_key(key)
            return jsonify({'valid': False, 'error': 'Key expired', 'blocked': False}), 200

        
        # Проверяем HWID (защита от копирования)

        if hwid and key.used_by and key.used_by != hwid and key.used_by != "activated":

            return jsonify({'valid': False, 'error': 'HWID mismatch', 'blocked': False}), 403

        
        # Обновляем last_seen

        fsession_obj.last_seen = datetime.utcnow()

        db.session.commit()

        
        return jsonify({

            'valid': True,

            'key_type': key.key_type,

            'expires_at': key.expires_at.isoformat() if key.expires_at else None,

            'activated': key.activated_at is not None,

            'blocked': False

        }), 200
        
    except Exception as e:
        import sys
        sys.stderr.write(f"Ошибка в api_check_fsession: {e}\n")
        return jsonify({'error': 'Внутренняя ошибка сервера'}), 500


# ==================== API ОТПРАВКИ ЛОГОВ ====================

@auth_bp.route('/api/upload_logs', methods=['POST', 'OPTIONS'])
@rate_limit(max_per_minute=5)
def api_upload_logs():
    try:
        if request.method == 'OPTIONS':
            resp = jsonify({'success': True})
            resp.headers['Access-Control-Allow-Origin'] = '*'
            resp.headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
            resp.headers['Access-Control-Allow-Headers'] = '*'
            return resp, 200

        zip_file = None
        if 'logs' in request.files:
            zip_file = request.files['logs']
        if 'log' in request.files:
            zip_file = request.files['log']
        if 'file' in request.files:
            zip_file = request.files['file']

        if not zip_file or zip_file.filename == '':
            send_telegram_message(ADMIN_CHAT_ID, f"Ошибка логов: request.files = {list(request.files.keys())}, form = {list(request.form.keys())}")
            return jsonify({'success': False, 'message': 'Не найден файл в запросе'}), 400

        user_key = request.form.get('user_key', '')
        version = request.form.get('version', '')

        import tempfile
        tmp_file = tempfile.NamedTemporaryFile(suffix='.zip', delete=False)
        zip_file.save(tmp_file)
        tmp_file.close()

        url = f"{TG_API}/bot{BOT_TOKEN}/sendDocument"
        with open(tmp_file.name, 'rb') as f:
            safe_user_key = user_key[:4] if user_key else 'anon'
            files = {'document': (f'snbld_logs_{safe_user_key}_{version}.zip', f, 'application/zip')}
            data = {
                'chat_id': ADMIN_CHAT_ID,
                'caption': f"Логи SNBLD\nВерсия: {version}\nКлюч: {safe_user_key}...\nIP: {request.remote_addr}\n{datetime.now().strftime('%d.%m.%Y %H:%M')}"
            }
            try:
                requests.post(url, files=files, data=data, timeout=15)
            except Exception as e:
                sys.stderr.write(f"Ошибка отправки логов в Telegram: {e}\n")

        try:
            os.unlink(tmp_file.name)
        except Exception:
            pass

        return jsonify({'success': True, 'message': 'Логи приняты'}), 200

    except Exception as e:
        sys.stderr.write(f"Ошибка в upload_logs: {e}\n")
        return jsonify({'success': False, 'message': 'Ошибка сервера'}), 500


# ==================== ПОЛУЧЕНИЕ ТОКЕНОВ ====================


@auth_bp.route('/api/get_tokens', methods=['POST'])
@rate_limit(max_per_minute=10)
def api_get_tokens():
    try:
        data = request.json
        if not data:
            return jsonify({'error': 'Некорректные данные запроса'}), 400

        session_id = data.get('fsession_id') or data.get('session_id')
        key_str = data.get('key')

        key = None
        if session_id:
            fsession_obj = Session.query.filter_by(session_id=session_id, is_active=True).first()
            if fsession_obj:
                key = db.session.get(Key, fsession_obj.key_id)
        elif key_str:
            key = Key.query.filter_by(key=key_str, is_active=True).first()

        if not key:
            return jsonify({'error': 'Ключ не найден или неактивен'}), 404
        if not key.activated_at:
            return jsonify({'error': 'Ключ не активирован'}), 403
        if key.expires_at and key.expires_at < datetime.utcnow():
            cleanup_expired_key(key)
            return jsonify({'error': 'Ключ истёк'}), 403

        return jsonify({'tokens': {}, 'expires_in': 3600}), 200

    except Exception as e:
        sys.stderr.write(f"Ошибка в api_get_tokens: {e}\n")
        return jsonify({'error': str(e)}), 500
