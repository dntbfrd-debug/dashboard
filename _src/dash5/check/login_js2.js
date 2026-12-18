
/* SNBLD — вход: тема + иконки (без Font Awesome) */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  window.setIcon = function (host, name, extra) {
    if (!host) return;
    var el = host.querySelector('svg.ic') || host.querySelector('i');
    if (!el) return;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ic' + (extra ? ' ' + extra : ''));
    var use = document.createElementNS(NS, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.appendChild(use);
    el.replaceWith(svg);
  };

  var KEY = 'snbld_theme';
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function sysDark() { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function apply(mode) {
    mode = mode || 'auto';
    var dark = mode === 'dark' || (mode === 'auto' && sysDark());
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#14171c' : '#f4f6f4');
    [['thmDark', 'dark'], ['thmLite', 'light'], ['thmAuto', 'auto']].forEach(function (p) {
      var el = document.getElementById(p[0]);
      if (el) {
        el.classList.toggle('active', mode === p[1]);
        el.setAttribute('aria-pressed', mode === p[1] ? 'true' : 'false');
      }
    });
  }
  window.setTheme = function (m) { try { localStorage.setItem(KEY, m); } catch (e) {} apply(m); };
  apply(stored() || 'dark');   // по умолчанию тёмная
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var h = function () { apply(stored() || 'dark'); };
    if (mq.addEventListener) mq.addEventListener('change', h); else if (mq.addListener) mq.addListener(h);
  }
  document.addEventListener('DOMContentLoaded', function () { apply(stored() || 'dark'); });
})();
/* ============================================================
   scale.js — масштаб интерфейса под большой монитор.

   Владелец: «на 2К мониторе на ПК всё очень мелкое».

   Логика:
   • на широких экранах интерфейс автоматически крупнее (шаг по ширине окна);
   • в меню профиля есть ручной регулятор: шаги −5 % / +5 %, «Авто» и сброс;
   • выбор запоминается в localStorage (dash_ui_scale), авто-режим — по умолчанию;
   • масштабируется весь интерфейс целиком (zoom на <html>), поэтому не нужно
     переписывать размеры в px по всему CSS;
   • на телефонах и узких окнах масштаб всегда 100 %, регулятор там не нужен.
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'dash_ui_scale';
  /* панель — это каркас приложения: страница не скроллится, скроллится .main.
     Ставим класс до первой отрисовки, и только когда каркас реально есть. */
  try {
    if (document.querySelector('.app')) {
      document.documentElement.classList.add('dash-app');
      /* если браузер восстановил старую позицию прокрутки — возвращаем корень наверх */
      /* Корень страницы не имеет права прокручиваться: прокрутка живёт в .main.
         Код «прокрутить к сегодняшнему дню» умеет увести корень за экран — и вернуть
         вручную уже нельзя (прокрутка корня запрещена). Поэтому держим корень на нуле. */
      function pinRoot() {
        if (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) {
          window.scrollTo(0, 0);
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        }
      }
      pinRoot();
      window.addEventListener('scroll', pinRoot, { passive: true });
      document.addEventListener('scroll', pinRoot, true);
      document.addEventListener('DOMContentLoaded', pinRoot, { once: true });
      setInterval(pinRoot, 500);
    }
  } catch (e) { }
  var STEPS = [0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4];
  var html = document.documentElement;

  /* авто-шаг по ширине окна (в CSS px — системный масштаб уже учтён) */
  function autoScale() {
    var w = window.innerWidth || html.clientWidth || 1280;
    if (w >= 2400) return 1.3;
    if (w >= 2100) return 1.25;
    if (w >= 1900) return 1.2;
    if (w >= 1700) return 1.12;
    if (w >= 1500) return 1.05;
    return 1;
  }
  function saved() {
    var v = parseFloat(localStorage.getItem(KEY));
    return isFinite(v) && v >= 0.8 && v <= 1.5 ? v : null;
  }
  function isAuto() { return saved() === null; }
  function value() { return saved() || autoScale(); }

  function apply(v) {
    if (Math.abs(v - 1) < 0.001) html.style.removeProperty('zoom');
    else html.style.zoom = String(v);
    /* медиазапросы считают ширину БЕЗ масштаба, а макет внутри — УЖЕ сжатый.
       Поэтому фактическую ширину макета отдаём классами, чтобы правила
       «широкий экран» срабатывали по реальному месту, а не по монитору. */
    var eff = Math.round((window.innerWidth || 1280) / v);
    html.classList.toggle('ui-wide', eff >= 1400);
    html.classList.toggle('ui-xwide', eff >= 1700);
    html.classList.toggle('ui-mega', eff >= 2100);
    html.setAttribute('data-ui-eff', eff);
  }
  function redraw() {
    var v = value();
    apply(v);
    paint(v);
  }

  /* ---------- регулятор в меню профиля ---------- */
  var row = null;
  function buildRow() {
    var menu = document.querySelector('#userMenu');
    if (!menu || row) return menu ? row : null;
    row = document.createElement('div');
    row.className = 'scale-row';
    row.innerHTML =
      '<div class="sr-top">' +
        '<svg class="ic"><use href="#i-monitor"></use></svg>' +
        '<span>Масштаб интерфейса</span>' +
        '<b id="srVal">100 %</b>' +
      '</div>' +
      '<div class="scale-ctl">' +
        '<button type="button" data-scale="-" aria-label="Мельче">−</button>' +
        '<div class="sr-track"><i id="srBar"></i></div>' +
        '<button type="button" data-scale="+" aria-label="Крупнее">+</button>' +
        '<button type="button" data-scale="auto">Авто</button>' +
      '</div>';
    menu.insertBefore(row, menu.firstChild ? menu.firstChild.nextSibling : null);
    row.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-scale]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      var act = b.getAttribute('data-scale');
      if (act === 'auto') { localStorage.removeItem(KEY); redraw(); return; }
      var cur = value();
      var i = 0, best = 0;
      for (i = 0; i < STEPS.length; i++) if (Math.abs(STEPS[i] - cur) < Math.abs(STEPS[best] - cur)) best = i;
      var next = act === '+' ? Math.min(STEPS.length - 1, best + 1) : Math.max(0, best - 1);
      localStorage.setItem(KEY, String(STEPS[next]));
      redraw();
    });
    return row;
  }

  function paint(v) {
    var val = document.getElementById('srVal');
    var bar = document.getElementById('srBar');
    var autoBtn = row ? row.querySelector('button[data-scale="auto"]') : null;
    if (val) val.textContent = Math.round(v * 100) + ' %' + (isAuto() ? ' · авто' : '');
    if (bar) bar.style.width = Math.max(6, Math.min(100, (v - 0.8) / 0.7 * 100)) + '%';
    if (autoBtn) autoBtn.classList.toggle('on', isAuto());
  }

  redraw();
  buildRow();
  paint(value());

  /* меню профиля может перерисоваться — следим мягко, без наблюдателей за деревом */
  setInterval(function () {
    if (!document.querySelector('.scale-row')) { row = null; buildRow(); paint(value()); }
  }, 3000);

  /* пересчёт при смене размеров окна (с паузой, чтобы не дёргалось) */
  var t = null;
  window.addEventListener('resize', function () {
    if (!isAuto()) return;
    clearTimeout(t);
    t = setTimeout(redraw, 260);
  });

  /* наружу — на случай, если понадобится из других скриптов */
  window.dashUiScale = {
    get: value,
    auto: autoScale,
    isAuto: isAuto,
    set: function (v) { localStorage.setItem(KEY, String(v)); redraw(); },
    reset: function () { localStorage.removeItem(KEY); redraw(); }
  };
})();

/* ============================================================
   aurora.js — живой фон (общий для дашборда и страницы входа)

   Канвас 220×140, растянутый на экран: CSS-анимация пятен стоила 30 fps
   (замер), канвас — 2–6 fps. Адаптив: при просадке кадров фон замедляется,
   затем замирает; пауза в скрытой вкладке; выключается при
   prefers-reduced-motion. Подключается в build.py и build_login.py.
   ============================================================ */
/* ============================================================
   Живой фон (владелец: «делай фон») — маленький канвас 220×140,
   растянутый на экран. Замер: CSS-пятна с анимацией стоили 30 fps,
   канвас — 4–6 fps (на машине с видеокартой почти бесплатно).

   Защиты, чтобы не ронять кадры:
   • обновление ~15 раз в секунду (фон движется медленно — этого хватает);
   • адаптив: если кадры проседают, интервал удваивается, затем фон замирает;
   • пауза, когда вкладка не видна;
   • prefers-reduced-motion — движение выключено совсем.
   ============================================================ */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 220, H = 140;
  var blobs = [
    { x: .18, y: .14, r: .55, c: '74,222,128', a: .30 },
    { x: .86, y: .32, r: .50, c: '240,180,41', a: .20 },
    { x: .50, y: .95, r: .45, c: '96,165,250', a: .17 }
  ];
  var cv, ctx, t = 0, interval = 66, lastDraw = 0, on = true, samples = [], level = 0;

  function build() {
    if (document.getElementById('auroraCv')) return false;
    cv = document.createElement('canvas');
    cv.id = 'auroraCv';
    cv.width = W; cv.height = H;
    cv.style.cssText = 'position:fixed;inset:-8%;width:116%;height:116%;z-index:-1;pointer-events:none;opacity:.85';
    document.body.appendChild(cv);
    ctx = cv.getContext('2d');
    return true;
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var px = (b.x + Math.sin(t / 58 + i * 2.1) * .06) * W;
      var py = (b.y + Math.cos(t / 66 + i * 1.7) * .05) * H;
      var g = ctx.createRadialGradient(px, py, 0, px, py, b.r * W);
      g.addColorStop(0, 'rgba(' + b.c + ',' + b.a + ')');
      g.addColorStop(.55, 'rgba(' + b.c + ',' + (b.a * .25).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + b.c + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    t++;
  }

  /* адаптив: следим за плавностью и, если плохо, замедляем фон, затем замираем */
  function adapt(frameGap) {
    samples.push(frameGap);
    if (samples.length < 90) return;                    /* ~1.5 с наблюдения */
    var sorted = samples.slice().sort(function (a, b) { return a - b; });
    var med = sorted[Math.floor(sorted.length / 2)];
    samples = [];
    if (med > 20 && level < 2) {                        /* меньше 50 fps — тормозим фон */
      level++;
      interval = level === 1 ? 140 : 280;
    } else if (med > 34 && level >= 2) {                /* совсем плохо — фон замирает */
      on = false;
      cv && cv.style.setProperty('opacity', '.85');
    }
  }

  var prev = 0;
  function loop(now) {
    if (!on) return;
    requestAnimationFrame(loop);
    var gap = prev ? now - prev : 16;
    prev = now;
    if (level < 2) adapt(gap);
    if (now - lastDraw >= interval) { lastDraw = now; draw(); }
  }

  function boot() {
    if (!build()) return;
    draw();
    if (reduced) return;                                /* движение выключено по настройке системы */
    if (window.innerWidth >= 1900) {                    /* большой монитор: 3,7 млн точек в софт-рендере — фон реже */
      level = 1;
      interval = 140;
    }
    requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', function () { prev = 0; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

