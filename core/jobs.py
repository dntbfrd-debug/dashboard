"""Фоновые задачи SNBLD: напоминание о сменах и ежедневный бэкап БД."""
import glob
import os
import shutil
import sys
import threading
import time
from datetime import datetime, timedelta

from models import Employee, Key, Session, ShiftEntry, SystemFlag, db

from .messaging import send_telegram_message
from .settings import SCHEDULE_CHAT_ID, basedir


def daily_reminder(app):
    while True:
        now = datetime.now()
        target = now.replace(hour=21, minute=0, second=0, microsecond=0)
        if now >= target:
            target += timedelta(days=1)
        wait = (target - now).total_seconds()
        time.sleep(wait)
        try:
            with app.app_context():
                today = datetime.now().date()
                shifts = ShiftEntry.query.filter(
                    ShiftEntry.date == today, ShiftEntry.shift_type == 'full').all()
                if shifts:
                    names = []
                    for s in shifts:
                        emp = Employee.query.get(s.employee_id)
                        if emp:
                            names.append(emp.name)
                    if names:
                        flag = SystemFlag.query.filter_by(
                            key=f'reminder_{today.isoformat()}').first()
                        if not flag:
                            db.session.add(SystemFlag(
                                key=f'reminder_{today.isoformat()}', value='sent'))
                            db.session.commit()
                            msg = ('🔔 ' + ', '.join(names) +
                                   ' — сегодня на смене!\n'
                                   'Не забудьте указать выручку и закуп в дашборде')
                            send_telegram_message(SCHEDULE_CHAT_ID, msg)
                expired_keys = Key.query.filter(
                    Key.expires_at != None,
                    Key.expires_at < datetime.utcnow()
                ).all()
                for key in expired_keys:
                    Session.query.filter_by(key_id=key.id).delete()
                    db.session.delete(key)
                if expired_keys:
                    db.session.commit()
                db.session.remove()
        except Exception as e:
            sys.stderr.write(f"[REMINDER ERROR] {e}\n")


def daily_backup():
    while True:
        now = datetime.now()
        target = now.replace(hour=4, minute=0, second=0, microsecond=0)
        if now >= target:
            target += timedelta(days=1)
        wait = (target - now).total_seconds()
        time.sleep(wait)
        try:
            bak_dir = os.path.join(basedir, 'backups')
            os.makedirs(bak_dir, exist_ok=True)
            db_path = os.path.join(basedir, 'users.db')
            stamp = datetime.now().strftime('%Y%m%d')
            bak_path = os.path.join(bak_dir, f'users_{stamp}.db')
            shutil.copy2(db_path, bak_path)
            sys.stderr.write(f"[BACKUP] Saved {bak_path}\n")
            # Ротация: храним только последние 30 копий
            all_baks = sorted(glob.glob(os.path.join(bak_dir, 'users_*.db')))
            while len(all_baks) > 30:
                old = all_baks.pop(0)
                os.remove(old)
                sys.stderr.write(f"[BACKUP] Removed old {old}\n")
        except Exception as e:
            sys.stderr.write(f"[BACKUP ERROR] {e}\n")


def start_background_jobs(app):
    """Запускает оба цикла daemon-потоками при старте приложения."""
    threading.Thread(target=daily_reminder, args=(app,), daemon=True).start()
    threading.Thread(target=daily_backup, daemon=True).start()
