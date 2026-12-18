"""Точка входа SNBLD: сборка приложения и подключение модулей.

Логика вынесена в пакет core/, роуты — в routes/ и stone/.
Импорты ниже сохраняют старый интерфейс `from app import ...` для роутов.
"""
import os

from flask import Flask
from flask_cors import CORS

from core.settings import (ADMIN_CHAT_ID, BOT_TOKEN, CORS_ORIGINS, DOWNLOAD_URL,
                           DOWNLOADS_DIR, GROUP_CHAT_ID, SCHEDULE_CHAT_ID,
                           VK_API_TOKEN, VK_USER_ID, basedir)
from core.security import _verify_platega_signature, verify_telegram_webhook
from core.tokens import (check_key_validity_for_hwid, cleanup_expired_key,
                         generate_fsession_id, generate_key, generate_token,
                         get_active_key_for_hwid, get_expiry_date,
                         get_key_type_by_name, get_key_type_by_price,
                         is_hwid_banned)
from core.messaging import (generate_invite_link, send_telegram_message,
                            send_vk_message, upload_vk_photo)
from core.jobs import start_background_jobs
from core.hooks import add_no_cache
from models import init_db

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100 MB
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY')
if not app.config['SECRET_KEY']:
    import secrets
    app.config['SECRET_KEY'] = secrets.token_hex(32)
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SECURE'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['PERMANENT_SESSION_LIFETIME'] = 86400  # 24 hours
app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{os.path.join(basedir, "users.db")}'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

CORS(app, origins=CORS_ORIGINS)
init_db(app)

from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.webapp import webapp_bp
from routes.dashboard import dashboard_bp
from routes.static_routes import static_bp
from routes.keys import keys_bp
from routes.payment import payment_bp
from routes.telegram import telegram_bp
from stone.routes import stone_bp

for _bp in (admin_bp, auth_bp, webapp_bp, dashboard_bp, static_bp,
            keys_bp, payment_bp, telegram_bp, stone_bp):
    app.register_blueprint(_bp)

app.after_request(add_no_cache)
start_background_jobs(app)


if __name__ == '__main__':
    app.run()
