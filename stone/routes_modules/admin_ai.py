import json
import re
import logging
import os
from flask import jsonify, request
from utils import rate_limit
from stone.middleware import admin_required
from stone.routes import stone_bp
import requests

logger = logging.getLogger(__name__)

OPENCODE_KEY = os.environ.get('OPENCODE_KEY', '')
CACHE_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'article_cache.json')


def _quick_search(query):
    """Search with cache"""
    art = re.search(r'\d{6,}', query)
    art = art.group() if art else query[:20]
    
    # Check cache
    cache = {}
    if os.path.exists(CACHE_FILE):
        try:
            cache = json.loads(open(CACHE_FILE).read())
        except Exception:
            pass
    
    if art in cache:
        logger.info(f"Cache hit for {art}")
        return cache[art]
    
    # Live search
    try:
        from ddgs import DDGS
        results = list(DDGS().text(f'stone island {query}', max_results=5))
        text = ' | '.join([r.get('body', '')[:200] for r in results if r.get('body')])[:2000]
        if text:
            cache[art] = text
            try:
                open(CACHE_FILE, 'w').write(json.dumps(cache, ensure_ascii=False, indent=2))
            except Exception:
                pass
        return text
    except Exception:
        pass
    return ''


@stone_bp.route('/admin/api/ai-search', methods=['POST'])
@admin_required
@rate_limit(max_per_minute=5)
def admin_api_ai_search():
    data = request.json or {}
    query = data.get('query', '').strip()
    if not query:
        return jsonify({'error': 'Опишите товар: тип, цвет, материал. Например: куртка синяя nylon metal'}), 400

    system_prompt = (
        "Ты копирайтер премиум-магазина Stone Island TORO STORE. Пиши ТОЛЬКО на русском.\n"
        "Админ передаёт краткое описание товара. Твоя задача — написать красивое продающее описание (3-5 предложений).\n"
        "Опиши: материал, крой, детали, технологию (Garment Dyed, Nylon Metal, David-TC и т.д.), сезон если указан.\n"
        "Верни ТОЛЬКО JSON:\n"
        '{"title":"","description":""}'
    )

    user_msg = (
        f"Напиши описание для товара Stone Island. Админ описал его так: {query}\n\n"
        "Дай красивое название (title) и подробное описание (description 3-5 предложений на русском)."
    )
    
    # Quick search for additional context
    extra = _quick_search(query)
    if extra:
        user_msg += f"\n\nДополнительная информация из поиска:\n{extra[:1500]}"
        user_msg += "\n\nИспользуй эти данные для точности, но не переписывай дословно."

    try:
        resp = requests.post(
            'https://opencode.ai/zen/go/v1/chat/completions',
            headers={
                'Authorization': f'Bearer {OPENCODE_KEY}',
                'Content-Type': 'application/json',
            },
            json={
                'model': 'deepseek-v4-pro',
                'messages': [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_msg}
                ],
                'max_tokens': 4000,
                'temperature': 0.5,
            },
            timeout=60,
        )
        if resp.status_code != 200:
            err = resp.json().get('error', {}).get('message', resp.text[:200])
            return jsonify({'error': f'AI: {err}'}), 502

        raw = resp.json()['choices'][0]['message'].get('content', '')
        if not raw:
            raw = resp.json()['choices'][0]['message'].get('reasoning_content', '')
        raw = (raw or '').strip()
        
        m = re.search(r'\{[\s\S]*\}', raw)
        if m:
            return jsonify({'success': True, 'data': json.loads(m.group())})
        try:
            return jsonify({'success': True, 'data': json.loads(raw)})
        except Exception:
            pass
        return jsonify({'error': 'AI не вернул JSON', 'raw': raw[:500]})
    except requests.exceptions.Timeout:
        return jsonify({'error': 'AI таймаут'}), 502
    except Exception as e:
        return jsonify({'error': 'internal error'}), 500
