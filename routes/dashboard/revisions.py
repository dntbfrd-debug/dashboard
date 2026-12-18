"""Дашборд сотрудников · лист ревизии.

Часть бывшего routes/dashboard.py, разделённого по темам 01.10.2026.
Разбор текста ревизии моделью (ai-parse) и сохранение листа.
"""
from flask import request, jsonify
from datetime import datetime
import json
import os
import requests

from models import RevisionNote, db

from . import dashboard_bp, dashboard_auth_required



# ── Revision (Лист ревизии) ──

@dashboard_bp.route('/api/dashboard/revisions', methods=['GET'])
@dashboard_auth_required
def api_get_revisions(user):
    year = request.args.get('year', type=int)
    month = request.args.get('month', type=int)
    if year and month:
        from calendar import monthrange
        last_day = monthrange(year, month)[1]
        start = f'{year}-{month:02d}-01'
        end = f'{year}-{month:02d}-{last_day}'
        notes = RevisionNote.query.filter(
            RevisionNote.date >= start, RevisionNote.date <= end
        ).order_by(RevisionNote.date.asc()).all()
    else:
        notes = RevisionNote.query.order_by(RevisionNote.date.desc()).limit(50).all()
    return jsonify([n.to_dict() for n in notes])


@dashboard_bp.route('/api/dashboard/revision/ai-parse', methods=['POST'])
@dashboard_auth_required
def api_revision_ai_parse(user):
    data = request.json
    text = (data.get('text') or '').strip()
    if not text:
        return jsonify({'error': 'Пустой текст'}), 400

    api_key = os.environ.get('DEEPSEEK_API_KEY')
    if not api_key:
        return jsonify({'error': 'API-ключ не настроен'}), 500

    system_prompt = (
        "Ты — гений бухгалтер-ревизор. Твоя задача: из сырого списка товаров сделать идеальный лист ревизии.\n\n"
        "ПРАВИЛА:\n"
        "1. Определи категории в тексте. Категория — это строка без явного количества (например «Стаканы:», «Булочки —», «Сосиски:», «Вода:»). ВСЁ что идёт после категории до следующей категории — её подпозиции.\n"
        "2. Если товар вне категорий — помести в категорию «Общее».\n"
        "3. Арифметику считай (80+38=118). В qty бери ИТОГ.\n"
        "4. Единицы нормализуй строго:\n"
        "   - Штуки → 'X шт'\n"
        "   - Килограммы → 'X кг' (0,120→'0,12 кг', 1,650→'1,65 кг')\n"
        "   - Литры → 'X л' (11 л→'11 л')\n"
        "   - Граммы (число>100 без единиц) → 'X г'\n"
        "5. Если кол-во не указано — qty='—'\n"
        "6. Примечания в скобках сохраняй в qty\n"
        "7. НЕ придумывай, НЕ удаляй, НЕ объединяй позиции\n"
        "8. Порядок СТРОГО как в тексте\n\n"
        "Верни ТОЛЬКО JSON-массив объектов с категориями:\n"
        '[{"cat":"Название категории","items":[{"name":"Товар","qty":"100 шт"}]}]\n'
        'Если одна категория — всё равно массив с одним объектом.'
    )

    try:
        resp = requests.post(
            'https://api.deepseek.com/chat/completions',
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
            },
            json={
                'model': 'deepseek-chat',
                'messages': [
                    {'role': 'system', 'content': system_prompt},
                    {'role': 'user', 'content': text},
                ],
                'max_tokens': 1500,
                'temperature': 0.1,
            },
            timeout=25,
        )
        if resp.status_code != 200:
            return jsonify({'error': f'AI HTTP {resp.status_code}'}), 502

        body = resp.json()
        raw = body['choices'][0]['message']['content'].strip()

        import re
        m = re.search(r'\[[\s\S]*\]', raw)
        if m:
            items = json.loads(m.group())
            return jsonify({'success': True, 'items': items, 'raw': raw})
        return jsonify({'error': 'AI не вернул JSON', 'raw': raw[:300]})
    except requests.exceptions.Timeout:
        return jsonify({'error': 'AI таймаут'}), 502
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@dashboard_bp.route('/api/dashboard/revision/save', methods=['POST'])
@dashboard_auth_required
def api_save_revision(user):
    data = request.json
    date_str = data.get('date', '')
    text = (data.get('text') or '').strip()
    items = data.get('items', [])

    if not date_str:
        return jsonify({'error': 'date обязателен'}), 400

    try:
        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Неверный формат даты'}), 400

    note = RevisionNote.query.filter_by(date=date_obj).first()
    if note:
        note.text = text
        note.items_json = json.dumps(items, ensure_ascii=False)
        note.updated_at = datetime.utcnow()
    else:
        note = RevisionNote(
            date=date_obj, text=text,
            items_json=json.dumps(items, ensure_ascii=False),
            created_by=user.id
        )
        db.session.add(note)
    db.session.commit()
    return jsonify({'success': True, 'date': date_str, 'revision': note.to_dict()})
