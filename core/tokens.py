"""Генерация и проверка токенов, ключей доступа и HWID."""
import secrets
import uuid
from datetime import datetime, timedelta

from models import BannedHWID, Key, Session, db


def generate_token():
    return secrets.token_urlsafe(32)


def generate_fsession_id():
    return secrets.token_hex(32)


def is_hwid_banned(hwid):
    if not hwid:
        return False
    return BannedHWID.query.filter_by(hwid=hwid).first() is not None


def generate_key(key_type, source='tribute'):
    return str(uuid.uuid4()).replace('-', '')[:16].upper()


def get_key_type_by_price(price_kopecks):
    mapping = {
        70000: '30d',
        370000: '180d',
        770000: '365d',
        1000000: 'permanent'
    }
    return mapping.get(price_kopecks)


def get_key_type_by_name(name):
    mapping = {
        'ну затестить чисто': '30d',
        'работяга': '180d',
        'ПАПА': '365d',
        'че?реально?': 'permanent'
    }
    return mapping.get(name)


def get_expiry_date(key_type):
    if key_type == 'test':
        return datetime.utcnow() + timedelta(days=1)
    elif key_type == '2m':
        return datetime.utcnow() + timedelta(minutes=2)
    elif key_type == '30d':
        return datetime.utcnow() + timedelta(days=30)
    elif key_type == '180d':
        return datetime.utcnow() + timedelta(days=180)
    elif key_type == '365d':
        return datetime.utcnow() + timedelta(days=365)
    else:
        return None


def get_active_key_for_hwid(hwid):
    if not hwid:
        return None
    return Key.query.filter_by(used_by=hwid, is_active=True).first()


def check_key_validity_for_hwid(hwid):
    key = get_active_key_for_hwid(hwid)
    if not key:
        return False
    if key.expires_at and key.expires_at < datetime.utcnow():
        # Удаляем связанные сессии
        fsessions = Session.query.filter_by(key_id=key.id).all()
        for s in fsessions:
            db.session.delete(s)
        # Удаляем ключ
        db.session.delete(key)
        db.session.commit()
        return False
    return True


def cleanup_expired_key(key):
    Session.query.filter_by(key_id=key.id).delete()
    db.session.delete(key)
    db.session.commit()
