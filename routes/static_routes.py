from flask import Blueprint, send_file, send_from_directory, make_response, jsonify, request
import datetime
import os

from app import basedir

static_bp = Blueprint('static_routes', __name__)


@static_bp.route('/media/<path:filename>')
def media(filename):
    media_path = os.path.join(basedir, 'media')
    return send_from_directory(media_path, filename)


@static_bp.route('/favicon-img')

def favicon_img():

    logo_path = os.path.join(basedir, 'logo.png')
    return send_file(logo_path, mimetype='image/png')


@static_bp.route('/dashboard-favicon')
def dashboard_favicon():
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
        <text y="28" font-size="28">🍃</text>
    </svg>'''
    from flask import Response
    return Response(svg, mimetype='image/svg+xml')


@static_bp.route('/admin-favicon')
def admin_favicon():
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
        <text y="28" font-size="28">💀</text>
    </svg>'''
    from flask import Response
    return Response(svg, mimetype='image/svg+xml')


@static_bp.route('/logo.png')

def logo():

    return send_file(os.path.join(basedir, 'logo.png'), mimetype='image/png')


@static_bp.route('/favicon.ico')

def favicon():

    favicon_path = os.path.join(basedir, 'static', 'favicon.jpg')
    if os.path.exists(favicon_path):
        return send_file(favicon_path, mimetype='image/jpeg')
    return send_file(os.path.join(basedir, 'logo.png'), mimetype='image/x-icon')


@static_bp.route('/static/favicon.jpg')
def favicon_jpg():
    favicon_path = os.path.join(basedir, 'static', 'favicon.jpg')
    return send_file(favicon_path, mimetype='image/jpeg')


@static_bp.route('/video_bg_webm')

def serve_video_webm():

    return video_bg_webm()



@static_bp.route('/api/video/background')

def serve_api_background_webm():
    static_path = os.path.join(basedir, 'background.webm')
    
    if os.path.exists(static_path):
        response = make_response(send_file(static_path, mimetype='video/webm'))
        response.headers['Access-Control-Allow-Origin'] = '*'
        return response
    
    return 'File not found', 404



@static_bp.route('/video_bg_mp4')

def serve_video_mp4():

    return video_bg_mp4()



@static_bp.route('/static/IMG_0004.MP4')

def video_bg_mp4():

    static_path = os.path.join(basedir, 'static', 'IMG_0004.MP4')

    if os.path.exists(static_path):

        response = make_response(send_file(static_path, mimetype='video/mp4'))

        response.headers['Access-Control-Allow-Origin'] = '*'

        response.headers['Accept-Ranges'] = 'bytes'

        return response

    return "File not found", 404



@static_bp.route('/static/background.webm')

def video_bg_webm():

    # Отладочная информация

    app_dir = basedir

    
    # Попробовать разные пути

    possible_paths = [

        os.path.join(app_dir, 'static', 'background.webm'),

        os.path.join(app_dir, '..', 'static', 'background.webm'),

        os.path.join(app_dir, '../myapp/static', 'background.webm'),

        'static/background.webm',

    ]

    
    for static_path in possible_paths:

        if os.path.exists(static_path):

            print(f"Found video at: {static_path}")

            response = make_response(send_file(static_path, mimetype='video/webm'))

            response.headers['Access-Control-Allow-Origin'] = '*'

            response.headers['Accept-Ranges'] = 'bytes'

            return response

    
    # Вернуть отладочную информацию если файл не найден

    return jsonify({

        'error': 'File not found',

        'checked_paths': possible_paths,

        'app_dir': app_dir,

        'static_exists': os.path.exists(os.path.join(app_dir, 'static')),

        'static_files': os.listdir(os.path.join(app_dir, 'static')) if os.path.exists(os.path.join(app_dir, 'static')) else []

    }), 404



@static_bp.route('/api/dashboard/bg')
def dashboard_bg():
    for ext, mime in [('.png', 'image/png'), ('.webp', 'image/webp'), ('.jpg', 'image/jpeg')]:
        fp = os.path.join(basedir, 'static', 'field-flowers-the-trees' + ext)
        if os.path.exists(fp):
            return send_file(fp, mimetype=mime)
    return '', 204


@static_bp.route('/si-<path:img_id>')
def stone_image_si(img_id):
    for ext in ['.jpg', '.jpeg', '.png', '.webp']:
        fp = os.path.join(basedir, 'static', 'stone_imgs', f'{img_id}{ext}')
        if os.path.exists(fp):
            mt = 'image/jpeg' if ext in ['.jpg','.jpeg'] else ('image/png' if ext=='.png' else 'image/webp')
            return send_file(fp, mimetype=mt)
    return '', 404


@static_bp.route('/stone-favicon')
def stone_favicon():
    fp = os.path.join(basedir, 'static', 'favicon.png')
    if os.path.exists(fp):
        return send_file(fp, mimetype='image/png')
    return send_file(os.path.join(basedir, 'static', 'bull_logo.jpg'), mimetype='image/jpeg')


@static_bp.route('/brand-logo')
def brand_logo():
    fp = os.path.join(basedir, 'static', 'brand_logo.webp')
    if not os.path.exists(fp):
        fp = os.path.join(basedir, 'static', 'brand_logo.png')
    if not os.path.exists(fp):
        return '', 404
    import mimetypes
    mt = mimetypes.guess_type(fp)[0] or 'image/png'
    return send_file(fp, mimetype=mt)


@static_bp.route('/bull-logo')
def bull_logo():
    return send_file(os.path.join(basedir, 'static', 'bull_logo.jpg'), mimetype='image/jpeg')


@static_bp.route('/si-bg')
def si_bg():
    return send_file(os.path.join(basedir, 'static', 'si_bg.webp'), mimetype='image/webp')


@static_bp.route('/toro-logo')
def toro_logo():
    return send_file(os.path.join(basedir, 'static', 'toro_logo.webp'), mimetype='image/webp')


@static_bp.route('/font-saira')
def font_saira():
    return send_file(os.path.join(basedir, 'static', 'saira_stencil_one.ttf'), mimetype='font/ttf')


@static_bp.route('/font-gi-stencil')
def font_gi_stencil():
    return send_file(os.path.join(basedir, 'static', 'gi_stencil_condensed_italic.ttf'), mimetype='font/ttf')


@static_bp.route('/font-onest-400')
def font_onest_400():
    return send_file(os.path.join(basedir, 'static', 'onest-400.ttf'), mimetype='font/ttf')

@static_bp.route('/font-onest-500')
def font_onest_500():
    return send_file(os.path.join(basedir, 'static', 'onest-500.ttf'), mimetype='font/ttf')

@static_bp.route('/font-onest-600')
def font_onest_600():
    return send_file(os.path.join(basedir, 'static', 'onest-600.ttf'), mimetype='font/ttf')

@static_bp.route('/font-onest-700')
def font_onest_700():
    return send_file(os.path.join(basedir, 'static', 'onest-700.ttf'), mimetype='font/ttf')

@static_bp.route('/font-jetbrains-400')
def font_jetbrains_400():
    return send_file(os.path.join(basedir, 'static', 'jetbrains-400.ttf'), mimetype='font/ttf')

@static_bp.route('/font-jetbrains-500')
def font_jetbrains_500():
    return send_file(os.path.join(basedir, 'static', 'jetbrains-500.ttf'), mimetype='font/ttf')

@static_bp.route('/font-jetbrains-700')
def font_jetbrains_700():
    return send_file(os.path.join(basedir, 'static', 'jetbrains-700.ttf'), mimetype='font/ttf')


@static_bp.route('/robots')
@static_bp.route('/robots.txt')
def robots():
    # До 29.09.2026 здесь был robots «каменного» магазина: Host: torostore.ru и Sitemap
    # на чужой домен. Яндекс читал этот файл по 40+ раз в сутки и считал главным зеркалом
    # torostore.ru, из-за чего snbld.ru выпадал из индекса. Свойство Host устарело (2018),
    # а каталог /stone/ — копия torostore (canonical там же) — закрыт от обхода.
    return (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /dashboard\n"
        "Disallow: /dashboard/\n"
        "Disallow: /admin\n"
        "Disallow: /admin/\n"
        "Disallow: /api/\n"
        "Disallow: /login\n"
        "Disallow: /webapp\n"
        "Disallow: /stone/\n"
        "Disallow: /downloads/\n"
        "Disallow: /media/\n"
        "Clean-param: v\n"
        "Sitemap: https://snbld.ru/sitemap.xml\n",
        200,
        {'Content-Type': 'text/plain; charset=utf-8'},
    )


@static_bp.route('/sitemap.xml')
def sitemap_xml():
    """Карта сайта snbld.ru: визитка в корне + портал Resvap."""
    today = datetime.date.today().isoformat()
    urls = [
        ('https://snbld.ru/', '1.0', 'weekly'),
        ('https://snbld.ru/site', '0.9', 'monthly'),
    ]
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    for loc, prio, freq in urls:
        xml += '  <url>\n'
        xml += f'    <loc>{loc}</loc>\n'
        xml += f'    <lastmod>{today}</lastmod>\n'
        xml += f'    <changefreq>{freq}</changefreq>\n'
        xml += f'    <priority>{prio}</priority>\n'
        xml += '  </url>\n'
    xml += '</urlset>'
    return xml, 200, {'Content-Type': 'application/xml; charset=utf-8'}


@static_bp.route('/downloads/download_update.php')
def download_update_php():
    """Replaces сервер's download_update.php (PHP) for serving update zips."""
    import re as _re
    filename = request.args.get('file', '')
    if not _re.fullmatch(r'update_\d+\.\d+\.\d+\.zip', filename):
        return 'File not found', 404
    fp = os.path.join(basedir, 'downloads', filename)
    if not os.path.exists(fp):
        return 'File not found', 404
    return send_file(fp, mimetype='application/octet-stream', as_attachment=True, download_name=filename)

