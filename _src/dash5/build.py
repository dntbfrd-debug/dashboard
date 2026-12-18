# -*- coding: utf-8 -*-
"""Собирает templates/dashboard_v5.html из dashboard_v4.html:
   новый <head>, инлайновый SVG-спрайт, новая оболочка (shell.html),
   новый CSS (3 части), JS из v4 с точечными правками + bootstrap.js.
"""
import re, sys, os, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons import sprite

SRC = '/app/templates/dashboard_v4.html'
OUT = '/app/_src/dash5/build/dashboard_v5.html'
HERE = os.path.dirname(os.path.abspath(__file__))

# ---------- FA -> спрайт ----------
FA_MAP = {
    'bars': 'menu', 'times': 'x', 'check': 'check',
    'chevron-left': 'chevron-left', 'chevron-right': 'chevron-right', 'chevron-down': 'chevron-down',
    'plus': 'plus', 'minus': 'minus', 'trash': 'trash', 'pencil': 'pencil', 'edit': 'pencil',
    'microphone': 'mic', 'microphone-slash': 'mic-off', 'stop': 'stop',
    'magic': 'sparkles', 'wand-magic-sparkles': 'sparkles', 'spinner': 'spinner',
    'print': 'printer', 'camera': 'camera', 'paper-plane': 'send', 'sync-alt': 'refresh',
    'key': 'key', 'sign-out-alt': 'logout', 'user': 'user', 'users': 'users', 'users-cog': 'users',
    'sun': 'sun', 'moon': 'moon', 'table': 'grid', 'coins': 'coins', 'shopping-cart': 'cart',
    'box': 'box', 'clipboard-list': 'clipboard', 'calculator': 'calculator', 'trophy': 'trophy',
    'flag': 'flag', 'briefcase-medical': 'briefcase', 'umbrella-beach': 'umbrella',
    'hand-pointer': 'hand', 'money-bill-wave': 'coins', 'cloud-sun': 'cloud-sun',
    'cloud-rain': 'cloud-rain', 'cloud-showers-heavy': 'cloud-heavy', 'cloud': 'cloud',
    'smog': 'fog', 'snowflake': 'snow', 'bolt': 'bolt', 'vk': 'vk', 'telegram': 'telegram',
    'image': 'image', 'info-circle': 'info', 'exclamation-triangle': 'alert', 'lock': 'lock',
    'chart-line': 'chart', 'chart-bar': 'chart', 'comments': 'telegram', 'comment': 'telegram',
    'calendar': 'calendar', 'calendar-alt': 'calendar', 'list': 'clipboard', 'search': 'search', 'filter': 'filter',
    'download': 'download', 'leaf': 'leaf', 'party-horn': 'party', 'chart': 'chart',
    'eye': 'eye', 'eye-slash': 'eye-off', 'eye-off': 'eye-off',
    'table': 'table', 'list': 'list', 'list-ul': 'list', 'th-list': 'list',
    'chart-simple': 'chart', 'chart-column': 'chart', 'gauge': 'chart',
}

ICON_RE = re.compile(r'<i\s+class=\\?"([^"\\]+)\\?"([^>]*?)></i>')


def swap_icons(text):
    missed = set()

    def repl(m):
        classes = m.group(1).split()
        attrs = (m.group(2) or '').strip()
        fa = None
        for c in classes:
            if c.startswith('fa-') and c not in ('fa-spin',):
                fa = c[3:]
                break
        if fa is None or fa not in FA_MAP:
            missed.add(fa or m.group(1))
            return m.group(0)
        cls = 'ic'
        if 'fa-spin' in classes:
            cls += ' fa-spin'
        out = '<svg class="%s"' % cls
        if attrs:
            out += ' ' + attrs
        out += '><use href="#i-%s"></use></svg>' % FA_MAP[fa]
        return out

    return ICON_RE.sub(repl, text), missed


def main():
    src = open(SRC, encoding='utf-8').read()
    lines = src.split('\n')

    # --- найти блоки ---
    i_head_end = next(i for i, l in enumerate(lines) if l.strip() == '</head>')
    i_script = next(i for i, l in enumerate(lines) if l.strip() == '<script>')
    i_script_end = next(i for i in range(i_script + 1, len(lines)) if lines[i].strip() == '</script>')
    js = '\n'.join(lines[i_script + 1:i_script_end])

    # --- правки JS ---
    patches = [
        ("btn.querySelector('i').className = open ? 'fas fa-times' : 'fas fa-bars';",
         "setIcon(btn, open ? 'x' : 'menu');"),
        ("btn.querySelector('i').className = 'fas fa-bars';",
         "setIcon(btn, 'menu');"),
        ("el.querySelector('i').className = 'fas fa-spinner fa-spin';",
         "setIcon(el, 'spinner', 'fa-spin');"),
        ("el.querySelector('i').className = 'fas fa-check';",
         "setIcon(el, 'check');"),
    ]
    for old, new in patches:
        if old not in js:
            raise SystemExit('PATTERN NOT FOUND: ' + old[:60])
        js = js.replace(old, new)

    # html2canvas: локальная копия, CDN только как резерв
    old_loader = "s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';"
    new_loader = ("s.src = '/static/html2canvas.min.js';\n"
                  "    s.onerror = function(){ var s2=document.createElement('script');"
                  " s2.src='https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';"
                  " s2.onload=resolve; s2.onerror=reject; document.head.appendChild(s2); };")
    if old_loader in js:
        js = js.replace(old_loader, new_loader)

    # тёмный фон для PNG графика: берём цвет темы
    old_bg = "tmp.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#1a1a2e;padding:12px;border-radius:8px';"
    new_bg = ("var _bgc = (getComputedStyle(document.documentElement).getPropertyValue('--surface')||'').trim() || '#101312';\n"
              "  tmp.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:'+_bgc+';padding:12px;border-radius:8px';")
    if old_bg in js:
        js = js.replace(old_bg, new_bg)
        js = js.replace("backgroundColor: '#1a1a2e',", "backgroundColor: _bgc,")

    # хеш-роутинг: добавить ревизию
    js = js.replace("if (hashTab && ['schedule','revenue','purchase','arrivals'].includes(hashTab)) switchTab(hashTab);",
                    "if (hashTab && ['schedule','revenue','purchase','arrivals','revision'].includes(hashTab)) switchTab(hashTab);")

    # --- никаких скелетов перед данными: старый экран живёт до прихода новых,
    #     иначе плитки «вылетают на секунду и исчезают» (жалоба владельца) ---
    skel_pairs = [
        ("el.innerHTML = '<div class=skel-grid>'+sk+'</div>';", "/* скелет убран: без мерцания плиток */"),
        ("document.getElementById('revenueContainer').innerHTML = '<div class=skel-grid>'+sk+'</div>';",
         "/* скелет убран: без мерцания плиток */"),
        ("document.getElementById('scheduleContainer').innerHTML = '<div class=skel style=height:200px;border-radius:8px></div>';",
         "/* скелет убран: без мерцания плиток */"),
    ]
    # «змейка» вокруг сегодняшнего дня (JS-цикл requestAnimationFrame из v4) —
    # владелец трижды просил заменить: «зелёная линия вокруг, анимированная»
    snake_off = [
        ("  startSnakeLoop();", "  /* змейка вокруг «сегодня» отключена: вместо неё своя анимация snbToday */"),
    ]
    for old, new in snake_off:
        n = js.count(old)
        js = js.replace(old, new)
        print('   змейка: правок %d (%s…)' % (n, old.strip()[:34]))

    # дробные размеры из JS: аватар-инициалы писались как size*.35 → 9.799999999999999px
    # (замер живого DOM: 9.8px на 70 элементах, 9.1px в календаре). Округляем.
    js_frac = [
        ("font-size:'+(size*.35)+'px", "font-size:'+Math.round(size*.35)+'px"),
        ("font-size:0.4rem;font-weight:700", "font-size:7px;font-weight:700"),
    ]
    for old, new in js_frac:
        n = js.count(old)
        js = js.replace(old, new)
        print('   дробные размеры из JS: правок %d (%s…)' % (n, old.strip()[:32]))

    # чат: открытый кнопкой не должен сам спрятаться, если сообщений нет
    chat_pairs = [("      tile.classList.add('hidden');",
                   "      if (tile.dataset.forced !== '1') tile.classList.add('hidden');")]
    for old, new in chat_pairs:
        n = js.count(old)
        js = js.replace(old, new)
        print('   чат: правок %d' % n)

    for old, new in skel_pairs:
        n = js.count(old)
        if n:
            js = js.replace(old, new)
        print('   скелетов убрано (%s…): %d' % (old[:38], n))

    # --- заголовки секций выручки + дружелюбные даты в шторках ---
    extra = [
      ("let revHtml = '<div class=\"rev-grid\">';",
       "let revHtml = '<div class=\"section-title\"><i class=\"fas fa-coins\"></i>Выручка по дням</div><div class=\"rev-grid\">';"),
      ("let weekHtml = '<div class=\"week-strip\">';",
       "let weekHtml = '<div class=\"section-title\"><i class=\"fas fa-calendar\"></i>Недели месяца</div><div class=\"week-strip\">';"),
      ("+ '<div style=\"margin-top:2px;margin-bottom:2px;font-size:0.68rem;color:var(--text-secondary)\"><i class=\"fas fa-calculator\" style=\"color:var(--accent);margin-right:3px\"></i>Зарплата:</div>'",
       "+ '<div class=\"section-title\"><i class=\"fas fa-calculator\"></i>Зарплата по сотрудникам</div>'"),
      ("titleEl.innerHTML = '<i class=\"fas fa-box\"></i> ' + esc('Приход на ' + dateStr);",
       "titleEl.innerHTML = '<i class=\"fas fa-box\"></i> ' + esc('Приход на ' + (window.ruDate ? ruDate(dateStr) : dateStr));"),
      ("titleEl.innerHTML = '<i class=\"fas fa-shopping-cart\"></i> ' + esc('Закуп на ' + dateStr);",
       "titleEl.innerHTML = '<i class=\"fas fa-shopping-cart\"></i> ' + esc('Закуп на ' + (window.ruDate ? ruDate(dateStr) : dateStr));"),
      ("""  var ta = document.getElementById('rvText');
  ta.dataset.date = dateStr;
  ta.value = note ? note.text : '';""",
       """  var ta = document.getElementById('rvText');
  ta.dataset.date = dateStr;
  ta.value = note ? note.text : '';
  var _rvh = document.querySelector('#revisionModal .pm-box h3');
  if (_rvh) _rvh.innerHTML = '<i class=\"fas fa-clipboard-list\"></i> Ревизия на ' + esc(window.ruDate ? ruDate(dateStr) : dateStr);"""),
    ]
    for old, new in extra:
        if old not in js:
            print('!! правило не найдено (пропускаю):', old[:70])
        else:
            js = js.replace(old, new)

    # --- rAF -> afterPaint (фон/пауза кадра оставляли скелет на экране) ---
    raf = [
      ("requestAnimationFrame(function() { renderSchedule(); });", "afterPaint(function() { renderSchedule(); });"),
      ("requestAnimationFrame(function() { renderRevenue(); });", "afterPaint(function() { renderRevenue(); });"),
      ("requestAnimationFrame(function(){\n    document.getElementById(activeView).classList.remove('hidden');",
       "afterPaint(function(){\n    document.getElementById(activeView).classList.remove('hidden');"),
      ("requestAnimationFrame(() => {\n    const w2 = document.querySelector('.table-wrap');",
       "afterPaint(() => {\n    const w2 = document.querySelector('.table-wrap');"),
    ]
    for old_r, new_r in raf:
        if old_r not in js:
            print('!! rAF-правило не найдено:', old_r[:60])
        else:
            js = js.replace(old_r, new_r)

    # --- иконки ---
    # ---- денежные подписи: «1 472 ₽» вместо «1 472₽» ----
    js = js.replace("+'₽'", "+' ₽'")

    # ---- заголовки модалок: русские даты вместо 2026-09-18 ----
    js = js.replace("document.getElementById('revModalTitle').textContent = 'Выручка за ' + dateStr;",
                    "document.getElementById('revModalTitle').textContent = 'Выручка за ' + (window.ruDate ? ruDate(dateStr) : dateStr);")
    js = js.replace("esc('Приход на ' + dateStr)", "esc('Приход \u00b7 ' + (window.ruDate ? ruDate(dateStr) : dateStr))")
    js = js.replace("esc('Закуп на ' + dateStr)", "esc('Закуп \u00b7 ' + (window.ruDate ? ruDate(dateStr) : dateStr))")
    js = js.replace("""  var ta = document.getElementById('rvText');
  ta.dataset.date = dateStr;""",
"""  var ta = document.getElementById('rvText');
  ta.dataset.date = dateStr;
  var _rvT = document.querySelector('#revisionModal .pm-box h3');
  if (_rvT) _rvT.innerHTML = '<i class="fas fa-clipboard-list"></i> ' + esc('Ревизия \u00b7 ' + (window.ruDate ? ruDate(dateStr) : dateStr));""")

    # ---- превью фото прихода не обновлялось до переоткрытия модалки ----
    js = js.replace("""      toast('Фото загружено', 'success');
      loadArrivalPhotos(dateStr);""",
"""      toast('Фото загружено', 'success');
      var _an = S.arrivals.find(function(n){return n.date===dateStr});
      if (!_an) { _an = {date:dateStr, text:'', photos:[]}; S.arrivals.push(_an); }
      if (!_an.photos) _an.photos = [];
      if (d.filename && _an.photos.indexOf(d.filename) < 0) _an.photos.push(d.filename);
      loadArrivalPhotos(dateStr);""")

    # ---- аватары в карточках дней: инлайновые 18px/0.5rem -> класс .rd-w ----
    js = js.replace(
        '<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;font-size:0.5rem;font-weight:700;opacity:\'+(wkr.type===\'half\'?\'.7\':\'1\')+\'">\'+ava(emp,18)+\'</span>',
        '<span class="rd-w" style="opacity:\'+(wkr.type===\'half\'?\'.7\':\'1\')+\'">\'+ava(emp,20)+\'</span>')

    js, missed_js = swap_icons(js)
    shell = open(os.path.join(HERE, 'shell.html'), encoding='utf-8').read()
    shell, missed_sh = swap_icons(shell)
    if missed_js or missed_sh:
        print('!! НЕ заменены иконки:', sorted(missed_js | missed_sh))

    css = '\n'.join(open(os.path.join(HERE, f), encoding='utf-8').read()
                    for f in ('dash_part1.css', 'dash_part2.css', 'dash_part3.css', 'dash_part4.css', 'dash_part5.css', 'dash_part6.css', 'dash_part7.css', 'dash_part8.css', 'dash_part9.css', 'dash_part10.css', 'dash_part11.css', 'dash_part12.css', 'dash_part13.css', 'dash_part14.css', 'dash_part15.css', 'dash_part16.css', 'dash_part17.css', 'dash_part18.css', 'dash_part19.css', 'dash_part20.css', 'dash_part21.css', 'dash_part22.css','dash_part23.css','dash_part24.css'))
    # СТРАЖ: необъявленный var(--x) делает свойство недействительным, и браузер
    # молча выбрасывает правило (так пропали 7 правил с несуществующим --eas-spring).
    import re as _re
    used = set(_re.findall(r'var\((--[a-z0-9-]+)', css))
    declared = set(_re.findall(r'(--[a-z0-9-]+)\s*:', css))
    missing = sorted(used - declared)
    if missing:
        print('   ВНИМАНИЕ, необъявленные переменные (%d): %s' % (len(missing), ', '.join(missing)))
    else:
        print('   переменные: все объявлены (%d)' % len(used))

    # СТРАЖ Jinja: в шаблоне последовательности {# {% {{ открывают/ломают теги
    # Jinja — селектор вида {#wWorkers роняет страницу в 500 (TemplateSyntaxError).
    for pat in ('{#', '{%', '{{'):
        n = css.count(pat)
        if n:
            print('   ОШИБКА, CSS содержит %s (%d раз) — сломает Jinja-шаблон' % (pat, n))

    boot = open(os.path.join(HERE, 'bootstrap.js'), encoding='utf-8').read()
    boot2 = (open(os.path.join(HERE, 'bootstrap_extra.js'), encoding='utf-8').read()
             + '\n' + open(os.path.join(HERE, 'aurora.js'), encoding='utf-8').read()
             + '\n' + open(os.path.join(HERE, 'drilldown.js'), encoding='utf-8').read()
             + '\n' + open(os.path.join(HERE, 'scale.js'), encoding='utf-8').read()
             + '\n' + open(os.path.join(HERE, 'polish.js'), encoding='utf-8').read()
             + '\n' + open(os.path.join(HERE, 'micro.js'), encoding='utf-8').read()
             + '\n' + open(os.path.join(HERE, 'perfect.js'), encoding='utf-8').read())
    boot3 = open(os.path.join(HERE, 'schedule_multi.js'), encoding='utf-8').read()
    boot4 = open(os.path.join(HERE, 'animations.js'), encoding='utf-8').read()

    # --- ассеты выносятся в отдельные файлы: страница перестаёт весить 400 КБ,
    #     браузер кэширует CSS и JS по отдельности, правка одной части не сбрасывает всё.
    #     Редакция — хеш содержимого; подставляется в ссылки как ?v=… и обходит кэш nginx (7 дней).
    ASSETS = '/app/static/dash5'
    os.makedirs(ASSETS, exist_ok=True)
    parts = [
        ('v5.css', css),
        ('v5.core.js', js),
        ('v5.boot.js', boot),
        ('v5.boot2.js', boot2),
        ('v5.boot3.js', boot3),
        ('v5.boot4.js', boot4),
    ]
    rev = hashlib.sha256(''.join(t for _, t in parts).encode('utf-8')).hexdigest()[:8]
    for name, text in parts:
        open(os.path.join(ASSETS, name), 'w', encoding='utf-8').write(text)
    print('   ассеты: %d файлов в %s, редакция %s' % (len(parts), ASSETS, rev))

    head = '''<!DOCTYPE html>
<html lang="ru" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#0a0c0b">
<meta name="color-scheme" content="dark light">
<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
<meta http-equiv="Pragma" content="no-cache">
<meta http-equiv="Expires" content="0">
<title>SNBLD · панель сотрудника — график смен и выручка</title>
<meta name="description" content="Панель сотрудника SNBLD: график смен, выручка, закуп и приход товара, ревизия и чат смены. Вход по логину сотрудника, работает с телефона и с компьютера.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SNBLD">
<meta property="og:title" content="SNBLD — панель сотрудника">
<meta property="og:description" content="График смен, выручка, закуп и приход товара, ревизия и чат смены — в одной панели.">
<meta property="og:url" content="https://snbld.ru/dashboard">
<meta property="og:locale" content="ru_RU">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M20 4c-8 0-13 3.4-13 9.5A7 7 0 0 0 9.5 19C15.5 19 20 14 20 4z' fill='none' stroke='%234ade80' stroke-width='2'/%3E%3C/svg%3E">
<script>
/* тема до первой отрисовки — без «вспышки» */
(function(){try{
  var t=localStorage.getItem('snbld_theme')||'dark';
  var d=t==='dark'||(t==='auto'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme',d?'dark':'light');
}catch(e){}})();
</script>
<link rel="stylesheet" href="/static/dash5/v5.css?v=@@V@@">
</head>
<body>
@@SPRITE@@
@@SHELL@@
<script src="/static/dash5/v5.core.js?v=@@V@@"></script>
<script src="/static/dash5/v5.boot.js?v=@@V@@"></script>
<script src="/static/dash5/v5.boot2.js?v=@@V@@"></script>
<script src="/static/dash5/v5.boot3.js?v=@@V@@"></script>
<script src="/static/dash5/v5.boot4.js?v=@@V@@"></script>
</body>
</html>
'''
    head = (head.replace('@@SPRITE@@', sprite())
                .replace('@@SHELL@@', shell).replace('@@V@@', rev))

    open(OUT, 'w', encoding='utf-8').write(head)

    # --- проверки ---
    # JS теперь лежит в отдельных файлах: пишем копии в check/, чтобы deploy.sh
    # прогнал их через node --check. Старые копии инлайновых блоков удаляем,
    # иначе там остаётся устаревший код и проверка врёт.
    ext = re.findall(r'<script>(.*?)</script>', head, re.S)
    check = '/app/_src/dash5/check'
    os.makedirs(check, exist_ok=True)
    js_parts = [text for name, text in parts if name.endswith('.js')]
    for i, text in enumerate(js_parts):
        open(os.path.join(check, 'js%d.js' % i), 'w', encoding='utf-8').write(text)
    for stale in range(len(js_parts), 12):
        stale_p = os.path.join(check, 'js%d.js' % stale)
        if os.path.exists(stale_p):
            os.remove(stale_p)
    ids_needed = set(re.findall(r"getElementById\('([A-Za-z0-9_-]+)'\)", js)) | {'loadingScreen', 'toastContainer'}
    ids_have = set(re.findall(r'id="([A-Za-z0-9_-]+)"', head))
    missing = sorted(ids_needed - ids_have)
    print('файл:', OUT, os.path.getsize(OUT), 'байт')
    print('скриптов:', len(ext), '· внешних ассетов:', len(parts), '· редакция', rev)
    print('не найдены id (обращение JS):', missing if missing else 'нет')
    print('осталось Font Awesome тегов:', len(re.findall(r'class="(?:fas|fab|far) fa-', head)))


if __name__ == '__main__':
    main()