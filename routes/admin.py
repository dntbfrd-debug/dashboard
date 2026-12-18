from flask import Blueprint, request, jsonify, render_template, redirect, url_for, session as fsession
from datetime import datetime
import secrets

from models import User, BannedHWID, Key, Session, Employee, ShiftEntry, db
from app import (send_telegram_message, generate_key, get_expiry_date, ADMIN_CHAT_ID)
from utils import rate_limit

admin_bp = Blueprint('admin', __name__)


# ------------------- АДМИН-АВТОРИЗАЦИЯ -------------------
@admin_bp.route('/admin/login', methods=['GET', 'POST'])
@rate_limit(max_per_minute=5)
def admin_login():
    if request.method == 'GET':
        return render_template('admin_login.html')

    data = request.json
    password = data.get('password')

    from config import ADMIN_PASSWORD
    if password == ADMIN_PASSWORD:
        fsession['admin_id'] = 1
        fsession.permanent = True
        return jsonify({'success': True})

    return jsonify({'error': 'Неверный пароль'}), 401


@admin_bp.route('/admin/logout')
def admin_logout():
    fsession.pop('admin_id', None)
    return redirect(url_for('admin.admin_panel'))


# ------------------- АДМИН-ПАНЕЛЬ (ПОЛЬЗОВАТЕЛИ) -------------------


@admin_bp.route('/admin')
def admin_panel():
    if 'admin_id' not in fsession:
        return redirect(url_for('admin.admin_login'))

    users = User.query.all()

    banned_hwids = BannedHWID.query.all()

    employees = Employee.query.all()

    
    # Получаем все активированные ключи с HWID

    activated_keys = Key.query.filter(Key.used_by.isnot(None), Key.used_by != 'activated').all()

    
    # Создаём словарь {user_id: hwid} для ключей с purchaser_tg_id

    key_hwids = {}

    for k in activated_keys:

        if k.purchaser_tg_id:

            key_hwids[k.purchaser_tg_id] = k.used_by

    
    return render_template('admin.html', users=users, banned_hwids=banned_hwids, key_hwids=key_hwids, employees=employees)



@admin_bp.route('/admin/block/<int:user_id>', methods=['POST'])
@admin_bp.route('/admin/user/<int:user_id>/block', methods=['POST'])
def block_user(user_id):
    if 'admin_id' not in fsession:
        return "Доступ запрещён", 403

    user = User.query.get_or_404(user_id)

    if user.hwid:

        existing = BannedHWID.query.filter_by(hwid=user.hwid).first()

        if not existing:

            banned = BannedHWID(hwid=user.hwid)

            db.session.add(banned)

    user.status = 'Заблокирован'

    db.session.commit()

    return redirect(url_for('admin.admin_panel'))



@admin_bp.route('/admin/unblock/<int:user_id>', methods=['POST'])
@admin_bp.route('/admin/user/<int:user_id>/unblock', methods=['POST'])
def unblock_user(user_id):
    if 'admin_id' not in fsession:
        return "Доступ запрещён", 403

    user = User.query.get_or_404(user_id)

    if user.hwid:

        banned = BannedHWID.query.filter_by(hwid=user.hwid).first()

        if banned:

            db.session.delete(banned)

    user.status = 'Активен'

    db.session.commit()

    return redirect(url_for('admin.admin_panel'))



@admin_bp.route('/admin/reset_hwid/<int:user_id>', methods=['POST'])
@admin_bp.route('/admin/user/<int:user_id>/reset_hwid', methods=['POST'])
def reset_hwid(user_id):

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    user = User.query.get_or_404(user_id)

    user.hwid = None

    db.session.commit()

    return redirect(url_for('admin.admin_panel'))



@admin_bp.route('/admin/set_role/<int:user_id>', methods=['POST'])
def admin_set_role(user_id):
    if 'admin_id' not in fsession:
        return redirect(url_for('admin.admin_login'))
    role = request.form.get('role', 'worker')
    if role not in ('admin', 'worker'):
        return redirect(url_for('admin.admin_panel'))
    user = User.query.get_or_404(user_id)
    user.role = role
    db.session.commit()
    return redirect(url_for('admin.admin_panel'))


@admin_bp.route('/admin/delete/<int:user_id>', methods=['POST'])
@admin_bp.route('/admin/user/<int:user_id>/delete', methods=['POST'])
def delete_user(user_id):
    if 'admin_id' not in fsession:
        return "Доступ запрещён", 403

    user = User.query.get_or_404(user_id)
    if not user:
        return "Пользователь не найден", 404

    from models import UserToken, Employee, Key
    UserToken.query.filter_by(user_id=user.id).delete()
    Employee.query.filter_by(user_id=user.id).update({Employee.user_id: None})
    Key.query.filter_by(user_id=user.id).update({Key.user_id: None})

    db.session.delete(user)
    db.session.commit()

    return redirect(url_for('admin.admin_panel'))



@admin_bp.route('/admin/unban_hwid/<int:ban_id>', methods=['POST'])
def unban_hwid(ban_id):

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    banned = BannedHWID.query.get_or_404(ban_id)

    db.session.delete(banned)

    db.session.commit()

    return redirect(url_for('admin.admin_panel'))


# ------------------- АДМИН-ПАНЕЛЬ (КЛЮЧИ) -------------------


@admin_bp.route('/admin/keys')
def admin_keys():

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    # Очищаем просроченные ключи при просмотре админки
    expired_keys = Key.query.filter(
        Key.expires_at != None,
        Key.expires_at < datetime.utcnow()
    ).all()
    for key in expired_keys:
        Session.query.filter_by(key_id=key.id).delete()
        db.session.delete(key)
    if expired_keys:
        db.session.commit()

    page = request.args.get('page', 1, type=int)
    per_page = 50
    pagination = Key.query.order_by(Key.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return render_template('admin_keys.html', keys=pagination.items, now=datetime.utcnow(),
                           page=page, total_pages=pagination.pages)



@admin_bp.route('/admin/key/block/<int:key_id>', methods=['POST'])
def block_key(key_id):

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    key = Key.query.get_or_404(key_id)

    key.is_active = False

    db.session.commit()

    return redirect(url_for('admin.admin_keys'))



@admin_bp.route('/admin/key/unblock/<int:key_id>', methods=['POST'])
def unblock_key(key_id):

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    key = Key.query.get_or_404(key_id)

    key.is_active = True

    
    # Восстанавливаем все сессии этого ключа

    fsessions = Session.query.filter_by(key_id=key.id, is_active=False).all()

    for s in fsessions:

        s.is_active = True

    
    db.session.commit()

    return redirect(url_for('admin.admin_keys'))



@admin_bp.route('/admin/key/delete/<int:key_id>', methods=['POST'])
def delete_key(key_id):

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    key = Key.query.get_or_404(key_id)

    
    # Удаляем все сессии этого ключа (чтобы избежать ошибки FK)

    fsessions = Session.query.filter_by(key_id=key.id).all()

    for s in fsessions:

        db.session.delete(s)

    db.session.commit()

    
    db.session.delete(key)

    db.session.commit()

    return redirect(url_for('admin.admin_keys'))



@admin_bp.route('/admin/key/reset_activation/<int:key_id>', methods=['POST'])
def reset_activation(key_id):

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    key = Key.query.get_or_404(key_id)

    key.activated_at = None

    key.used_by = None

    key.used_at = None

    db.session.commit()

    send_telegram_message(ADMIN_CHAT_ID, f"🔄 Активация ключа {key.key} сброшена")

    return redirect(url_for('admin.admin_keys'))



@admin_bp.route('/admin/generate_gift_key', methods=['POST'])
def generate_gift_key():

    if 'admin_id' not in fsession:

        return "Доступ запрещён", 403

    key_type = request.form.get('key_type')

    if key_type not in ['test', '2m', '30d', '180d', '365d', 'permanent']:

        return "Неверный тип ключа", 400

    key_str = generate_key(key_type, source='admin_gift')

    new_key = Key(

        key=key_str,

        key_type=key_type,

        source='admin_gift',

        is_active=True,

        expires_at=get_expiry_date(key_type)

    )

    db.session.add(new_key)

    db.session.commit()

    send_telegram_message(ADMIN_CHAT_ID, f"🎁 Создан подарочный ключ {key_type}: {key_str}")

    return redirect(url_for('admin.admin_keys'))


# Очистка просроченных ключей
@admin_bp.route('/api/cleanup_expired', methods=['POST'])
def api_cleanup_expired():
    if 'admin_id' not in fsession:
        return jsonify({'error': 'Unauthorized'}), 403
    expired_keys = Key.query.filter(
        Key.expires_at != None,
        Key.expires_at < datetime.utcnow()
    ).all()
    count = 0
    for key in expired_keys:
        Session.query.filter_by(key_id=key.id).delete()
        db.session.delete(key)
        count += 1
    db.session.commit()
    return jsonify({'deleted': count}), 200


# ==================== УПРАВЛЕНИЕ СОТРУДНИКАМИ (АДМИНКА) ====================


@admin_bp.route('/admin/add_employee', methods=['POST'])
def admin_add_employee():
    if 'admin_id' not in fsession:
        return redirect(url_for('admin.admin_login'))
    name = request.form.get('name', '').strip()
    if name:
        existing = Employee.query.filter_by(name=name).first()
        if not existing:
            emp = Employee(name=name)
            db.session.add(emp)
            db.session.commit()
    return redirect(url_for('admin.admin_panel'))


@admin_bp.route('/admin/delete_employee/<int:emp_id>', methods=['POST'])
def admin_delete_employee(emp_id):
    if 'admin_id' not in fsession:
        return redirect(url_for('admin.admin_login'))
    emp = Employee.query.get_or_404(emp_id)
    ShiftEntry.query.filter_by(employee_id=emp.id).delete()
    db.session.delete(emp)
    db.session.commit()
    return redirect(url_for('admin.admin_panel'))


@admin_bp.route('/admin/create_worker', methods=['POST'])
def admin_create_worker():
    if 'admin_id' not in fsession:
        return redirect(url_for('admin.admin_login'))
    login = request.form.get('login', '').strip()
    password = request.form.get('password', '').strip()
    if not login or not password:
        return redirect(url_for('admin.admin_keys'))
    if User.query.filter_by(login=login).first():
        return redirect(url_for('admin.admin_keys'))
    token = secrets.token_urlsafe(32)
    hwid = 'web_dashboard_' + secrets.token_hex(8)
    user = User(login=login, hwid=hwid, token=token)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return redirect(url_for('admin.admin_keys'))
