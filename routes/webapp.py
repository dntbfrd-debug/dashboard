from flask import Blueprint, request, jsonify, render_template
from datetime import datetime
import secrets

from models import User, db
from utils import rate_limit
from config import REGISTRATION_OPEN
from app import generate_token

webapp_bp = Blueprint('webapp', __name__)


@webapp_bp.route('/webapp')

def webapp():

    return render_template('webapp.html')



@webapp_bp.route('/site')

def site():

    payment = request.args.get('payment')
    order_id = request.args.get('order_id')
    user = request.args.get('user')

    return render_template('site.html', payment=payment, order_id=order_id, user=user, registration_open=REGISTRATION_OPEN)


@webapp_bp.route('/terms')

def terms():

    return render_template('terms_site.html', back_url='/webapp', terms_url='/terms', privacy_url='/privacy')


@webapp_bp.route('/privacy')

def privacy():

    return render_template('privacy_site.html', back_url='/webapp', terms_url='/terms', privacy_url='/privacy')


# Алиасы старых URL страниц правил для САЙТА (site.html ссылается на *_site.html)
@webapp_bp.route('/terms_site.html')
def terms_site_alias():
    return render_template('terms_site.html', back_url='/site', terms_url='/terms_site.html', privacy_url='/privacy_site.html')


@webapp_bp.route('/privacy_site.html')
def privacy_site_alias():
    return render_template('privacy_site.html', back_url='/site', terms_url='/terms_site.html', privacy_url='/privacy_site.html')



# ===== API ДЛЯ САЙТА (БЕЗ HWID) =====

@webapp_bp.route('/api/site_register', methods=['POST'])
@rate_limit(max_per_minute=5)
def site_register():

    """Упрощённая регистрация для сайта"""

    if not REGISTRATION_OPEN:
        return jsonify({'error': 'Регистрация закрыта. Аккаунт создаёт администратор — напишите в поддержку.'}), 403

    data = request.json

    username = data.get('username')
    password = data.get('password')


    if not username or not password:

        return jsonify({'error': 'Логин и пароль обязательны'}), 400


    if User.query.filter_by(login=username).first():

        return jsonify({'error': 'Пользователь уже существует'}), 400


    # Генерируем уникальный HWID для веба

    hwid = 'web_' + secrets.token_hex(8)

    token = generate_token()


    new_user = User(login=username, hwid=hwid, token=token)

    new_user.set_password(password)


    db.session.add(new_user)

    db.session.commit()

    return jsonify({'success': True, 'token': token, 'login': new_user.login}), 200


@webapp_bp.route('/api/site_login', methods=['POST'])
@rate_limit(max_per_minute=10)
def site_login():

    """Упрощённый вход для сайта"""


    data = request.json


    username = data.get('username')
    password = data.get('password')
    hwid = data.get('hwid')  # Опционально - для привязки устройства


    if not username or not password:


        return jsonify({'error': 'Логин и пароль обязательны'}), 400



    user = User.query.filter_by(login=username).first()


    if not user:


        return jsonify({'error': 'Пользователь не найден'}), 404



    if user.status != 'Активен':


        return jsonify({'error': 'Аккаунт заблокирован'}), 403



    if not user.check_password(password):


        return jsonify({'error': 'Неверный пароль'}), 401


    # Обновляем HWID если прислан (web_)
    if hwid and not user.hwid:


        user.hwid = hwid


    token = generate_token()


    user.token = token


    user.last_login = datetime.utcnow()


    db.session.commit()


    return jsonify({'success': True, 'token': token}), 200
