"""HTTP-хуки приложения."""
from flask import request


def add_no_cache(response):
    if request.path.startswith('/dashboard'):
        response.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate, max-age=0'
        response.headers['Pragma'] = 'no-cache'
        response.headers['Expires'] = '0'
    return response
