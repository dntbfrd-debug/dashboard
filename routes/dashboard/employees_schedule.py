"""Дашборд сотрудников · сотрудники, аватары и график смен.

Часть бывшего routes/dashboard.py, разделённого по темам 01.10.2026.
"""
from flask import request, jsonify, send_file
from datetime import datetime
import os
import uuid

from models import Employee, ShiftEntry, db
from utils import rate_limit
from app import basedir

from . import dashboard_bp, dashboard_auth_required


@dashboard_bp.route('/api/dashboard/employees', methods=['GET'])
@dashboard_auth_required
def api_get_employees(user):
    employees = Employee.query.filter_by(is_active=True).order_by(Employee.id).all()
    return jsonify([e.to_dict() for e in employees])


@dashboard_bp.route('/api/dashboard/employees', methods=['POST'])
@dashboard_auth_required
def api_add_employee(user):
    if user.role != 'admin':
        return jsonify({'error': 'Только админ может добавлять сотрудников'}), 403
    data = request.json
    name = data.get('name')
    if not name or not name.strip():
        return jsonify({'error': 'Имя сотрудника обязательно'}), 400

    existing = Employee.query.filter_by(name=name.strip()).first()
    if existing:
        return jsonify({'error': 'Сотрудник уже существует'}), 400

    emp = Employee(name=name.strip())
    db.session.add(emp)
    db.session.commit()
    return jsonify({'success': True, 'employee': emp.to_dict()}), 201


@dashboard_bp.route('/api/dashboard/employees/<int:emp_id>', methods=['DELETE'])
@dashboard_auth_required
def api_delete_employee(user, emp_id):
    if user.role != 'admin':
        return jsonify({'error': 'Только админ может удалять сотрудников'}), 403
    emp = Employee.query.get_or_404(emp_id)
    ShiftEntry.query.filter_by(employee_id=emp.id).delete()
    db.session.delete(emp)
    db.session.commit()
    return jsonify({'success': True})


@dashboard_bp.route('/api/dashboard/employees/<int:emp_id>/avatar', methods=['POST'])
@dashboard_auth_required
def api_upload_avatar(user, emp_id):
    emp = Employee.query.get_or_404(emp_id)
    file = request.files.get('avatar')
    if not file or not file.filename:
        return jsonify({'error': 'Файл не выбран'}), 400
    import uuid
    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else 'jpg'
    if ext not in ('jpg', 'jpeg', 'png', 'webp'):
        ext = 'jpg'
    safe_name = f"av_{emp_id}_{uuid.uuid4().hex[:6]}.{ext}"
    base_dir = os.path.join(basedir, 'static', 'avatars')
    os.makedirs(base_dir, exist_ok=True)
    if emp.avatar:
        old = os.path.join(base_dir, emp.avatar)
        if os.path.exists(old):
            os.remove(old)
    file.save(os.path.join(base_dir, safe_name))
    emp.avatar = safe_name
    db.session.commit()
    return jsonify({'success': True, 'avatar': safe_name})


@dashboard_bp.route('/api/dashboard/employees/avatar-img')
def api_get_avatar():
    fn = request.args.get('file', '')
    if not fn: return '', 404
    fn = os.path.basename(fn)
    base_dir = os.path.join(basedir, 'static', 'avatars')
    fp = os.path.join(base_dir, fn)
    if not os.path.exists(fp): return '', 404
    if not os.path.realpath(fp).startswith(os.path.realpath(base_dir)): return '', 403
    return send_file(fp, mimetype='image/jpeg')


@dashboard_bp.route('/api/dashboard/schedule', methods=['GET'])
@dashboard_auth_required
def api_get_schedule(user):
    year = request.args.get('year', type=int, default=datetime.utcnow().year)
    month = request.args.get('month', type=int, default=datetime.utcnow().month)

    if month < 1 or month > 12:
        return jsonify({'error': 'Некорректный месяц'}), 400

    shifts = ShiftEntry.query.filter(
        db.extract('year', ShiftEntry.date) == year,
        db.extract('month', ShiftEntry.date) == month
    ).all()

    return jsonify([s.to_dict() for s in shifts])


@dashboard_bp.route('/api/dashboard/schedule', methods=['POST'])
@rate_limit(max_per_minute=60)
@dashboard_auth_required
def api_save_schedule(user):
    data = request.json
    employee_id = data.get('employee_id')
    date_str = data.get('date')
    shift_type = data.get('shift_type')  # 'full', 'half', or None/'' to clear

    if not employee_id or not date_str:
        return jsonify({'error': 'employee_id и date обязательны'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты (нужен ГГГГ-ММ-ДД)'}), 400

    emp = Employee.query.get(employee_id)
    if not emp:
        return jsonify({'error': 'Сотрудник не найден'}), 404

    shift = ShiftEntry.query.filter_by(employee_id=employee_id, date=date_obj).first()

    if not shift_type or shift_type == '':
        if shift:
            db.session.delete(shift)
    else:
        if shift_type not in ('full', 'half'):
            return jsonify({'error': 'shift_type должен быть full, half или пустым'}), 400
        if shift:
            shift.shift_type = shift_type
            shift.updated_at = datetime.utcnow()
            shift.updated_by = user.id
        else:
            shift = ShiftEntry(
                employee_id=employee_id,
                date=date_obj,
                shift_type=shift_type,
                updated_by=user.id
            )
            db.session.add(shift)

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({'error': 'Конфликт сохранения, попробуйте ещё раз'}), 409
    return jsonify({'success': True})


@dashboard_bp.route('/api/dashboard/summary', methods=['GET'])
@dashboard_auth_required
def api_dashboard_summary(user):
    year = request.args.get('year', type=int, default=datetime.utcnow().year)
    month = request.args.get('month', type=int, default=datetime.utcnow().month)

    if month < 1 or month > 12:
        return jsonify({'error': 'Некорректный месяц'}), 400

    employees = Employee.query.filter_by(is_active=True).all()
    emp_ids = [e.id for e in employees]
    first_day = datetime(year, month, 1).date()
    if month == 12:
        last_day = datetime(year + 1, 1, 1).date()
    else:
        last_day = datetime(year, month + 1, 1).date()
    
    all_shifts = ShiftEntry.query.filter(
        ShiftEntry.employee_id.in_(emp_ids),
        ShiftEntry.date >= first_day,
        ShiftEntry.date < last_day
    ).all()
    
    shifts_by_emp = {}
    for s in all_shifts:
        shifts_by_emp.setdefault(s.employee_id, []).append(s)

    result = []
    for emp in employees:
        shifts = shifts_by_emp.get(emp.id, [])
        full_count = sum(1 for s in shifts if s.shift_type == 'full')
        half_count = sum(1 for s in shifts if s.shift_type == 'half')
        total = full_count + half_count * 0.5
        result.append({
            'employee_id': emp.id,
            'employee_name': emp.name,
            'full_days': full_count,
            'half_days': half_count,
            'total_days': total,
        })
    return jsonify(result)


