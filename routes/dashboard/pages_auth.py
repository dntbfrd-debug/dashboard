"""Дашборд сотрудников · вход и профиль.

Часть бывшего routes/dashboard.py, разделённого по темам 01.10.2026.
Общая часть — blueprint и проверка токена — в соседнем __init__.py.
"""
from flask import request, jsonify, render_template
from datetime import datetime
import secrets

from models import User, Employee, UserToken, db
from utils import rate_limit
from config import REGISTRATION_OPEN

from . import dashboard_bp, dashboard_auth_required


@dashboard_bp.route('/dashboard/login')
def dashboard_login():
    return render_template('dashboard_login.html', registration_open=REGISTRATION_OPEN)


@dashboard_bp.route('/dashboard')
def dashboard_page():
    return render_template('dashboard_v5.html')


@dashboard_bp.route('/api/dashboard/register', methods=['POST'])
@rate_limit(max_per_minute=5)
def api_dashboard_register():
    if not REGISTRATION_OPEN:
        return jsonify({'error': 'Регистрация закрыта. Аккаунт сотрудника заводит администратор.'}), 403
    data = request.json
    name = data.get('name', '').strip()
    password = data.get('password', '').strip()

    if not name or not password:
        return jsonify({'error': 'Имя и пароль обязательны'}), 400
    if len(password) < 3:
        return jsonify({'error': 'Пароль должен быть минимум 3 символа'}), 400

    if User.query.filter_by(login=name).first():
        return jsonify({'error': 'Пользователь с таким именем уже существует'}), 400

    token = secrets.token_urlsafe(32)
    hwid = 'web_dashboard_' + secrets.token_hex(8)
    user = User(login=name, hwid=hwid, token=token, role='worker')
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    existing_emp = Employee.query.filter_by(name=name).first()
    if not existing_emp:
        emp = Employee(name=name, user_id=user.id)
        db.session.add(emp)

    db.session.commit()
    return jsonify({'success': True}), 201


@dashboard_bp.route('/api/dashboard/me', methods=['GET'])
@dashboard_auth_required
def api_dashboard_me(user):
    emp = Employee.query.filter_by(name=user.login).first()
    return jsonify({
        'login': user.login,
        'role': user.role or 'worker',
        'employee_id': emp.id if emp else None,
        'avatar': emp.avatar if emp else None,
    })


@dashboard_bp.route('/api/dashboard/change-password', methods=['POST'])
@dashboard_auth_required
def api_change_password(user):
    data = request.json
    old_pw = data.get('old_password', '')
    new_pw = data.get('new_password', '')

    if not old_pw or not new_pw:
        return jsonify({'error': 'Оба поля обязательны'}), 400
    if len(new_pw) < 3:
        return jsonify({'error': 'Новый пароль должен быть минимум 3 символа'}), 400
    if not user.check_password(old_pw):
        return jsonify({'error': 'Неверный старый пароль'}), 400

    user.set_password(new_pw)
    db.session.commit()
    return jsonify({'success': True})


@dashboard_bp.route('/api/dashboard/login', methods=['POST'])
@rate_limit(max_per_minute=10)
def api_dashboard_login():
    data = request.json
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({'error': 'Логин и пароль обязательны'}), 400

    user = User.query.filter_by(login=username).first()
    if not user:
        return jsonify({'error': 'Пользователь не найден'}), 404
    if user.status != 'Активен':
        return jsonify({'error': 'Аккаунт заблокирован'}), 403
    if not user.check_password(password):
        return jsonify({'error': 'Неверный пароль'}), 401

    if user.needs_hash_upgrade():
        user.set_password(password)
        db.session.flush()
        print(f'[PASS UPGRADE] {user.login}: SHA256 -> pbkdf2')

    token = secrets.token_urlsafe(32)
    ut = UserToken(user_id=user.id, token=token)
    db.session.add(ut)
    user.last_login = datetime.utcnow()
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f'[LOGIN COMMIT ERROR] {e}')
        return jsonify({'error': 'Ошибка сервера'}), 500

    return jsonify({'success': True, 'token': token, 'login': user.login})


