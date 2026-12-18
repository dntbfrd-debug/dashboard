/* =======================================================================
   Чернила: «идеальная панель» (партия 22)
   1) тренд на главной цифре: сравнение с прошлым месяцем (как у Stripe/Supabase),
      считается по данным сервера, а не «на глаз»;
   2) плотный режим вёрстки: панель рассчитана на 30+ сотрудников, у владельца
      на 2К «всё мелкое» — плотный режим даёт +строк на экран (Linear/Sentry);
   3) подсказка клавиш: панель — командная поверхность, а не только мышь.
   Состояние плотности живёт в localStorage ('dash_dense').
   ======================================================================= */
(function () {
  'use strict';

  var DENSE_KEY = 'dash_dense';
  var RU = {
    'январь': 1, 'февраль': 2, 'март': 3, 'апрель': 4, 'май': 5, 'июнь': 6,
    'июль': 7, 'август': 8, 'сентябрь': 9, 'октябрь': 10, 'ноябрь': 11, 'декабрь': 12
  };
  /* «к августу», «к сентябрю» — дательный падеж */
  var RU_TO = ['январю', 'февралю', 'марту', 'апрелю', 'маю', 'июню',
    'июлю', 'августу', 'сентябрю', 'октябрю', 'ноябрю', 'декабрю'];
  /* «в августе», «в сентябре» — предложный (для случая, когда данных не было) */
  var RU_IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне',
    'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];

  function apiGet(path) {
    return fetch(path, {
      headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('dashboard_token') || '') },
      cache: 'no-store'
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function visibleMonthLabel() {
    var all = document.querySelectorAll('.month-label');
    for (var i = 0; i < all.length; i++) if (all[i].getClientRects().length) return all[i];
    return all[0] || null;
  }
  function monthKey() {
    var el = visibleMonthLabel();
    var m = el && el.textContent.trim().match(/([А-Яа-яЁё]+)\s+(\d{4})/);
    if (!m) return null;
    var mm = RU[m[1].toLowerCase()];
    return mm ? { y: Number(m[2]), m: mm } : null;
  }
  function prevOf(k) {
    return k.m === 1 ? { y: k.y - 1, m: 12 } : { y: k.y, m: k.m - 1 };
  }

  /* ── 1. тренд на главной цифре ─────────────────────────────────────── */
  var trendState = '';
  var prevCache = {};
  function drawTrend() {
    var tile = document.querySelector('.kpi-lead');
    if (!tile) return;
    var k = monthKey();
    if (!k) return;
    var key = k.y + '-' + k.m;

    /* пока цифра не подгрузилась ('—'), тренд считать нельзя: получим ложное «выручки не было» */
    var rel = document.getElementById('kpiRev');
    var curTxt = rel ? rel.textContent.trim() : '';
    if (!curTxt || curTxt.indexOf('—') === 0) return;
    var cur = Number(curTxt.replace(/[^\d]/g, '')) || 0;

    var p = prevOf(k);
    if (prevCache[key] === undefined) {
      apiGet('/api/dashboard/revenue?year=' + p.y + '&month=' + p.m).then(function (rows) {
        var sum = 0;
        (rows || []).forEach(function (r) { sum += Number(r && r.amount) || 0; });
        prevCache[key] = sum;
        drawTrend();
      });
      return;
    }
    renderTrend(tile, key, cur, prevCache[key], p);
  }
  function renderTrend(tile, key, cur, prev, p) {
    if (trendState === key + '|' + cur + '|' + prev) return;
    trendState = key + '|' + cur + '|' + prev;
    var old = tile.querySelector('.kpi-trend');
    if (old) old.remove();
    var chip = document.createElement('span');
    chip.className = 'kpi-trend';
    if (prev > 0 && cur > 0) {
      var d = Math.round((cur - prev) / prev * 100);
      chip.classList.add(d >= 0 ? 'up' : 'down');
      chip.textContent = (d >= 0 ? '+' : '−') + Math.abs(d) + ' % к ' + RU_TO[p.m - 1];
    } else if (prev > 0 && !cur) {
      chip.classList.add('down');
      chip.textContent = 'в ' + RU_IN[p.m - 1] + ' было ' + fmtShort(prev);
    } else if (!prev && cur > 0) {
      chip.textContent = 'в ' + RU_IN[p.m - 1] + ' выручки не было';
    } else {
      return; /* нет данных ни там, ни там — чип не нужен */
    }
    var hint = tile.querySelector('.kpi-hint');
    if (hint && hint.parentNode === tile) tile.insertBefore(chip, hint.nextSibling);
    else tile.appendChild(chip);
  }
  function fmtShort(v) {
    if (v >= 1000000) return (Math.round(v / 100000) / 10) + ' млн ₽';
    if (v >= 1000) return Math.round(v / 1000) + ' тыс ₽';
    return v + ' ₽';
  }

  /* ── 2. плотный режим ─────────────────────────────────────────────── */
  function denseOn() { return localStorage.getItem(DENSE_KEY) === '1'; }
  function applyDense() {
    document.documentElement.classList.toggle('ui-dense', denseOn());
    var btns = document.querySelectorAll('.dense-ctl button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', (btns[i].getAttribute('data-dense') === '1') === denseOn());
    }
    var val = document.querySelector('.dense-row .dr-top b');
    if (val) val.textContent = denseOn() ? 'плотная' : 'обычная';
  }
  function buildDenseRow() {
    var menu = document.querySelector('#userMenu');
    if (!menu || menu.querySelector('.dense-row')) return;
    var row = document.createElement('div');
    row.className = 'dense-row';
    row.innerHTML =
      '<div class="dr-top">' +
        '<svg class="ic"><use href="#i-list"></use></svg>' +
        '<span>Плотность вёрстки</span>' +
        '<b>обычная</b>' +
      '</div>' +
      '<div class="dense-ctl">' +
        '<button type="button" data-dense="0">Обычная</button>' +
        '<button type="button" data-dense="1">Плотная</button>' +
      '</div>';
    var scale = menu.querySelector('.scale-row');
    if (scale && scale.nextSibling) menu.insertBefore(row, scale.nextSibling);
    else menu.insertBefore(row, menu.firstChild ? menu.firstChild.nextSibling : null);
    row.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-dense]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      if (b.getAttribute('data-dense') === '1') localStorage.setItem(DENSE_KEY, '1');
      else localStorage.removeItem(DENSE_KEY);
      applyDense();
    });
    applyDense();
  }

  /* ── 3. подсказка клавиш ──────────────────────────────────────────── */
  var KEYS = [
    ['Мышью/пальцем', ''],
    [null, null],
    ['← →', 'другой месяц'],
    ['T', 'к сегодняшнему дню'],
    ['Enter', 'подробности по цифре'],
    ['Esc', 'закрыть окно'],
    ['?', 'эта подсказка'],
    ['Свайп ←→', 'другой месяц (телефон)'],
    ['Смахнуть вниз', 'закрыть лист (телефон)']
  ];
  function buildKeysBtn() {
    if (document.getElementById('keysBtn')) return;
    var chat = document.getElementById('chatBtn');
    if (!chat || !chat.parentNode) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-btn top-keys';
    b.id = 'keysBtn';
    b.title = 'Горячие клавиши';
    b.setAttribute('aria-label', 'Горячие клавиши');
    b.innerHTML = '<svg class="ic ic-sm"><use href="#i-info"></use></svg>';
    b.addEventListener('click', function (e) { e.stopPropagation(); toggleKeys(); });
    chat.parentNode.insertBefore(b, chat.nextSibling);
  }
  function buildKeysBox() {
    if (document.getElementById('keysOverlay')) return null;
    var ov = document.createElement('div');
    ov.id = 'keysOverlay';
    ov.className = 'keys-overlay hidden';
    var rows = '';
    KEYS.forEach(function (k) {
      if (k[1] === '') { rows += '<div class="keys-row" style="border:0;padding-bottom:2px"><b>' + k[0] + '</b></div>'; return; }
      if (k[0] === null) { rows += '<div style="height:8px"></div>'; return; }
      rows += '<div class="keys-row"><span class="kk"><kbd>' + k[0] + '</kbd></span><span>' + k[1] + '</span></div>';
    });
    ov.innerHTML =
      '<div class="keys-box" role="dialog" aria-modal="true" aria-label="Горячие клавиши">' +
        '<h3><svg class="ic"><use href="#i-help"></use></svg> Управление панелью</h3>' +
        '<div class="keys-sub">Панель сделана под клавиатуру и жесты, не только под мышь.</div>' +
        rows +
        '<div class="keys-foot">Подсказка открывается клавишей ? и кнопкой в шапке.</div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('.keys-box') === null) toggleKeys(false);
    });
    return ov;
  }
  function toggleKeys(force) {
    var ov = document.getElementById('keysOverlay') || buildKeysBox();
    if (!ov) return;
    var show = typeof force === 'boolean' ? force : ov.classList.contains('hidden');
    ov.classList.toggle('hidden', !show);
    if (show) {
      var btn = ov.querySelector('.keys-box');
      if (btn) btn.setAttribute('tabindex', '-1');
      if (btn) btn.focus();
    }
  }

  /* ── запуск и мягкое обновление ───────────────────────────────────── */
  function boot() {
    buildDenseRow();
    buildKeysBtn();
    drawTrend();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 1200);
  setTimeout(boot, 3000);
  setTimeout(boot, 6000);

  setInterval(function () { buildDenseRow(); buildKeysBtn(); drawTrend(); }, 2500);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var ov = document.getElementById('keysOverlay');
      if (ov && !ov.classList.contains('hidden')) { toggleKeys(false); e.stopPropagation(); }
      return;
    }
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement.isContentEditable) return;
    if (e.key === '?' || (e.key === '/' && e.shiftKey) || e.key === 'ё' || e.key === 'Ё') {
      e.preventDefault();
      toggleKeys();
    }
  }, false);
})();
