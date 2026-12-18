import sys
import os
from datetime import datetime

basedir = '/app'
sys.path.insert(0, basedir)
os.chdir(basedir)

# Устанавливаем значения по умолчанию
for varname in ("BOT_TOKEN", "ADMIN_CHAT_ID", "GROUP_CHAT_ID", "SECRET_KEY",
                 "ADMIN_PASSWORD", "SELECTEL_ACCESS_KEY", "SELECTEL_SECRET_KEY",
                 "PLATEGA_MERCHANT_ID", "PLATEGA_SECRET", "VK_API_TOKEN", "VK_USER_ID"):
    os.environ.setdefault(varname, os.environ.get(varname, ""))


from models import db, Key, Session
from app import app

with app.app_context():
    db.create_all()
    expired_keys = Key.query.filter(
        Key.expires_at != None,
        Key.expires_at < datetime.utcnow()
    ).all()
    if expired_keys:
        for key in expired_keys:
            Session.query.filter_by(key_id=key.id).delete()
            db.session.delete(key)
        db.session.commit()

from app import app as application
