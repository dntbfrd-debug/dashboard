import sys
import os
from datetime import datetime

basedir = '/home/s/snbld/snbld.beget.tech/myapp'
sys.path.insert(0, basedir)
os.chdir(basedir)

# Устанавливаем значения по умолчанию
for varname in ("BOT_TOKEN", "ADMIN_CHAT_ID", "GROUP_CHAT_ID", "SECRET_KEY",
                 "ADMIN_PASSWORD", "SELECTEL_ACCESS_KEY", "SELECTEL_SECRET_KEY",
                 "PLATEGA_MERCHANT_ID", "PLATEGA_SECRET", "VK_API_TOKEN", "VK_USER_ID"):
    os.environ.setdefault(varname, os.environ.get(varname, ""))

# OPENCODE_GO_API_KEY set via .htaccess SetEnv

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



# === SHARED STATIC ROUTES ===
from flask import redirect, request, send_file

@app.route('/')
def index():
    host = request.host
    if 'torostore' in host:
        return redirect('/stone/')
    return redirect('/dashboard')

@app.route('/font-inter-400')
def font_inter():
    return send_file(os.path.join(basedir, 'static', 'inter-400.ttf'), mimetype='font/ttf')

@app.route('/font-unbounded-400')
def font_unbounded():
    return send_file(os.path.join(basedir, 'static', 'unbounded-400.ttf'), mimetype='font/ttf')

@app.route('/font-blackops')
def font_blackops():
    return send_file(os.path.join(basedir, 'static', 'blackops.ttf'), mimetype='font/ttf')

@app.route('/font-saira')
def font_saira():
    return send_file(os.path.join(basedir, 'static', 'saira_stencil_one.ttf'), mimetype='font/ttf')

@app.route('/font-gi-stencil')
def font_gi():
    return send_file(os.path.join(basedir, 'static', 'gi_stencil_condensed_italic.ttf'), mimetype='font/ttf')

@app.route('/font-onest-400')
def font_onest_400():
    return send_file(os.path.join(basedir, 'static', 'onest-400.ttf'), mimetype='font/ttf')

@app.route('/font-onest-500')
def font_onest_500():
    return send_file(os.path.join(basedir, 'static', 'onest-500.ttf'), mimetype='font/ttf')

@app.route('/font-onest-600')
def font_onest_600():
    return send_file(os.path.join(basedir, 'static', 'onest-600.ttf'), mimetype='font/ttf')

@app.route('/font-onest-700')
def font_onest_700():
    return send_file(os.path.join(basedir, 'static', 'onest-700.ttf'), mimetype='font/ttf')

@app.route('/font-jetbrains-400')
def font_jb_400():
    return send_file(os.path.join(basedir, 'static', 'jetbrains-400.ttf'), mimetype='font/ttf')

@app.route('/font-jetbrains-500')
def font_jb_500():
    return send_file(os.path.join(basedir, 'static', 'jetbrains-500.ttf'), mimetype='font/ttf')

@app.route('/font-jetbrains-700')
def font_jb_700():
    return send_file(os.path.join(basedir, 'static', 'jetbrains-700.ttf'), mimetype='font/ttf')

@app.route('/font-russo-one')
def font_russo():
    return send_file(os.path.join(basedir, 'static', 'russo_one.ttf'), mimetype='font/ttf')

@app.route('/font-airport')
def font_airport():
    return send_file(os.path.join(basedir, 'static', 'airport.otf'), mimetype='font/otf')

@app.route('/favicon.ico')
def favicon_ico():
    fp = os.path.join(basedir, 'static', 'favicon.png')
    return send_file(fp, mimetype='image/x-icon')

@app.route('/stone-favicon')
def stone_favicon():
    fp = os.path.join(basedir, 'static', 'favicon.png')
    if os.path.exists(fp):
        return send_file(fp, mimetype='image/png')
    return send_file(os.path.join(basedir, 'static', 'bull_logo.jpg'), mimetype='image/jpeg')

@app.route('/brand-logo')
def brand_logo():
    return send_file(os.path.join(basedir, 'static', 'brand_logo.webp'), mimetype='image/webp')

@app.route('/toro-logo')
def toro_logo():
    return send_file(os.path.join(basedir, 'static', 'toro_logo.webp'), mimetype='image/webp')

@app.route('/si-bg')
def si_bg():
    return send_file(os.path.join(basedir, 'static', 'si_bg.webp'), mimetype='image/webp')

@app.route('/si-<path:filename>')
def si_image(filename):
    for ext in ['.jpg', '.webp', '.png', '']:
        fp = os.path.join(basedir, 'static', 'stone_imgs', f'{filename}{ext}')
        if os.path.exists(fp):
            return send_file(fp)
    base = filename.rsplit('_', 1)[0] if '_' in filename else filename
    for ext in ['.jpg', '.webp', '.png', '']:
        fp = os.path.join(basedir, 'static', 'stone_imgs', f'{base}{ext}')
        if os.path.exists(fp):
            return send_file(fp)
    return '', 404

@app.route('/privacy')
def privacy():
    return send_file(os.path.join(basedir, 'privacy.html'))

@app.route('/terms')
def terms():
    return send_file(os.path.join(basedir, 'terms.html'))

application = app
