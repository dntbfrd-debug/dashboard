# -*- coding: utf-8 -*-
"""Собирает templates/dashboard_login.html (v5-стиль) из текущей страницы входа:
   сохраняет всю JS-логику, меняет только визуальную часть."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons import sprite
from build import swap_icons, FA_MAP  # переиспользуем замену иконок

SRC = '/app/_src/dash5/login_base_v4.html'  # неизменный оригинал v4
OUT = '/app/_src/dash5/build/dashboard_login.html'
HERE = os.path.dirname(os.path.abspath(__file__))

BODY = '''<a href="#login" class="skip-link">К содержимому</a>

<div class="theme-switch login-theme" role="group" aria-label="Тема оформления">
  <button type="button" id="thmDark" onclick="setTheme('dark')" title="Тёмная тема" aria-label="Тёмная тема"><svg class="ic"><use href="#i-moon"></use></svg></button>
  <button type="button" id="thmLite" onclick="setTheme('light')" title="Светлая тема" aria-label="Светлая тема"><svg class="ic"><use href="#i-sun"></use></svg></button>
  <button type="button" id="thmAuto" onclick="setTheme('auto')" title="Как в системе" aria-label="Как в системе"><svg class="ic"><use href="#i-monitor"></use></svg></button>
</div>

<div class="auth-wrap">
  <div class="card auth-card">
    <div class="card-logo">
      <span class="logo-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c-8 0-13 3.4-13 9.5A7 7 0 0 0 9.5 19C15.5 19 20 14 20 4z"/></svg></span>
    </div>
    <h1>Дашборд работника</h1>
    <p class="sub">SNBLD — {% if registration_open %}вход / регистрация{% else %}вход{% endif %}</p>

    <div class="tabs" role="tablist">
      <button type="button" id="tabLogin" class="active" role="tab" aria-selected="true" onclick="switchTab('login')">Вход</button>
      {% if registration_open %}<button type="button" id="tabRegister" role="tab" aria-selected="false" onclick="switchTab('register')">Регистрация</button>{% endif %}
    </div>

    <div id="formLogin">
      <label for="login">Логин</label>
      <input type="text" id="login" placeholder="Ваш логин" autocomplete="username">
      <label for="password">Пароль</label>
      <div class="input-wrap">
        <input type="password" id="password" placeholder="Пароль" autocomplete="current-password">
        <button type="button" class="pw-toggle" onclick="togglePw('password',this)" aria-label="Показать пароль"><i class="fas fa-eye"></i></button>
      </div>
      <button type="button" class="primary" id="loginBtn" onclick="doLogin()">Войти</button>
      <div class="error-msg hidden" id="loginError"></div>
    </div>

    {% if registration_open %}
    <div id="formRegister" class="hidden">
      <label for="regLogin">Ваше имя (логин)</label>
      <input type="text" id="regLogin" placeholder="Например: Артем" autocomplete="username">
      <label for="regPassword">Пароль</label>
      <div class="input-wrap">
        <input type="password" id="regPassword" placeholder="Придумайте пароль" autocomplete="new-password" oninput="checkPwStrength(this.value)">
        <button type="button" class="pw-toggle" onclick="togglePw('regPassword',this)" aria-label="Показать пароль"><i class="fas fa-eye"></i></button>
      </div>
      <div class="pw-strength"><div class="pw-strength-bar" id="pwStrengthBar"></div></div>
      <div class="pw-strength-text" id="pwStrengthText"></div>
      <button type="button" class="primary" id="registerBtn" onclick="doRegister()">Зарегистрироваться</button>
      <div class="error-msg hidden" id="registerError"></div>
      <div class="success-msg hidden" id="registerSuccess"></div>
    </div>
    {% endif %}
  </div>

  <div class="auth-foot"><svg class="ic ic-sm" style="width:14px;height:14px"><use href="#i-leaf"></use></svg> SNBLD <span class="dot-sep">•</span> панель сотрудника</div>
</div>

'''


def main():
    src = open(SRC, encoding='utf-8').read()
    lines = src.split('\n')
    i_s = next(i for i, l in enumerate(lines) if l.strip() == '<script>')
    i_e = next(i for i in range(i_s + 1, len(lines)) if lines[i].strip() == '</script>')
    js = '\n'.join(lines[i_s + 1:i_e])

    # иконки в JS + правки под SVG
    js, missed1 = swap_icons(js)
    old_tp = """        var icon = btn.querySelector('i');
        if (inp.type === 'password') {
            inp.type = 'text';
            icon.className = 'fas fa-eye-slash';
        } else {
            inp.type = 'password';
            icon.className = 'fas fa-eye';
        }"""
    new_tp = """        if (inp.type === 'password') {
            inp.type = 'text';
            setIcon(btn, 'eye-off');
        } else {
            inp.type = 'password';
            setIcon(btn, 'eye');
        }"""
    if old_tp in js:
        js = js.replace(old_tp, new_tp)
    else:
        print('!! togglePw не найден — проверь вручную')
    js = js.replace("'var(--accent-blue)'", "'var(--info)'").replace('var(--accent-blue)', 'var(--info)')

    body, missed2 = swap_icons(BODY)
    if missed1 or missed2:
        print('!! не заменены иконки:', sorted(missed1 | missed2))

    css = (open(os.path.join(HERE, 'dash_part1.css'), encoding='utf-8').read()
           + '\n' + open(os.path.join(HERE, 'dash_part7.css'), encoding='utf-8').read()
           + '\n' + open(os.path.join(HERE, 'dash_part10.css'), encoding='utf-8').read()   # светлые акценты
           + '\n' + open(os.path.join(HERE, 'dash_part11.css'), encoding='utf-8').read()   # своя система движения
           + '\n' + open(os.path.join(HERE, 'dash_part12.css'), encoding='utf-8').read()   # окна, ховеры, переходы
           + '\n' + open(os.path.join(HERE, 'dash_part13.css'), encoding='utf-8').read()  # шкала шрифтов, устойчивость
           + '\n' + open(os.path.join(HERE, 'dash_part14.css'), encoding='utf-8').read()  # визуальный слой (фон, полоса, тосты)
           + '\n' + open(os.path.join(HERE, 'dash_part15.css'), encoding='utf-8').read()  # адаптивность и нативность
           + '\n' + open(os.path.join(HERE, 'dash_part16.css'), encoding='utf-8').read()  # плитки, виджеты, пустые состояния
           + '\n' + open(os.path.join(HERE, 'dash_part17.css'), encoding='utf-8').read()  # кликабельные плитки и лист деталей
           + '\n' + open(os.path.join(HERE, 'dash_part18.css'), encoding='utf-8').read()  # масштаб под большой монитор
           + '\n' + open(os.path.join(HERE, 'login.css'), encoding='utf-8').read()
           + '\n' + open(os.path.join(HERE, 'login_v5.css'), encoding='utf-8').read()
           + '\n' + open(os.path.join(HERE, 'dash_part20.css'), encoding='utf-8').read()  # тактильные кнопки и микро-приёмы
           + '\n' + open(os.path.join(HERE, 'dash_part23.css'), encoding='utf-8').read()  # тап-таргеты на телефоне
           + '\n' + open(os.path.join(HERE, 'dash_part24.css'), encoding='utf-8').read())  # контраст светлой темы
    boot = (open(os.path.join(HERE, 'login_boot.js'), encoding='utf-8').read()
            + '\n' + open(os.path.join(HERE, 'scale.js'), encoding='utf-8').read()   # авто-масштаб интерфейса
            + '\n' + open(os.path.join(HERE, 'aurora.js'), encoding='utf-8').read())

    html = '''<!DOCTYPE html>
<html lang="ru" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#0d1211">
<meta name="color-scheme" content="dark light">
<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
<title>SNBLD — дашборд сотрудников · вход</title>
<meta name="description" content="Вход в дашборд сотрудников SNBLD: график смен, выручка, закуп и приход товара, ревизия и чат смены. Логин и пароль выдаёт администратор.">
<meta property="og:title" content="SNBLD — дашборд сотрудников">
<meta property="og:description" content="График смен, выручка, закуп и приход товара, ревизия и чат смены.">
<meta property="og:url" content="https://snbld.ru/dashboard/login">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M20 4c-8 0-13 3.4-13 9.5A7 7 0 0 0 9.5 19C15.5 19 20 14 20 4z' fill='none' stroke='%234ade80' stroke-width='2'/%3E%3C/svg%3E">
<script>
(function(){try{
  var t=localStorage.getItem('snbld_theme')||'dark';
  var d=t==='dark'||(t==='auto'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme',d?'dark':'light');
}catch(e){}})();
</script>
<style>
@@CSS@@
</style>
</head>
<body>
@@SPRITE@@
@@BODY@@
<script>
@@JS@@
</script>
<script>
@@BOOT@@
</script>
</body>
</html>
'''
    html = (html.replace('@@CSS@@', css).replace('@@SPRITE@@', sprite())
                .replace('@@BODY@@', body).replace('@@JS@@', js).replace('@@BOOT@@', boot))
    open(OUT, 'w', encoding='utf-8').write(html)

    ext = re.findall(r'<script>(.*?)</script>', html, re.S)
    os.makedirs('/app/_src/dash5/check', exist_ok=True)
    for i, s in enumerate(ext):
        open('/app/_src/dash5/check/login_js%d.js' % i, 'w', encoding='utf-8').write(s)
    ids_js = set(re.findall(r"getElementById\('([A-Za-z0-9_-]+)'\)", js))
    ids_html = set(re.findall(r'id="([A-Za-z0-9_-]+)"', html))
    print('файл:', OUT, os.path.getsize(OUT), 'байт | скриптов:', len(ext))
    print('id без разметки:', sorted(ids_js - ids_html) or 'нет')
    print('Font Awesome осталось:', len(re.findall(r'class="(?:fas|fab|far) fa-', html)))


if __name__ == '__main__':
    main()