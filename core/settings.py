"""Константы и настройки SNBLD, общие для всех модулей."""
import os

from config import (PLATEGA_SECRET, PLATEGA_MERCHANT_ID, PLATEGA_API_URL,
                    BOT_TOKEN, ADMIN_CHAT_ID, GROUP_CHAT_ID, DOWNLOAD_URL,
                    SCHEDULE_CHAT_ID, VK_API_TOKEN, VK_USER_ID)

basedir = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))
TG_API = os.environ.get('TG_API_BASE', 'https://api.telegram.org').rstrip('/')
DOWNLOAD_URL = DOWNLOAD_URL or 'https://snbld.ru/webapp'
DOWNLOADS_DIR = os.path.join(basedir, 'downloads')
CORS_ORIGINS = ['https://snbld.ru', 'https://snbld.сервер.tech', 'https://torrostore.ru']
