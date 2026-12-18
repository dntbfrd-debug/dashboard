/* ============================================================
   drilldown.js — кликабельные плитки: раскрытие подробностей.

   Владелец: «больше интерактивности, плитки должны быть кликабельные,
   больше информации!».

   Любая цифра становится точкой входа: плитка KPI, строка «Итоги месяца»,
   чип статистики, виджет погоды. Клик (или Enter/Space с клавиатуры)
   открывает лист с раскладкой: сумма, среднее, максимум, разбивка по дням
   и людям, кто вносил данные.

   Данные берутся из уже существующих эндпоинтов (/api/dashboard/revenue,
   /summary, /schedule, /employees) — серверная часть не менялась.
   ============================================================ */
(function () {
  'use strict';

  var RU = {
    'январь': 1, 'февраль': 2, 'март': 3, 'апрель': 4, 'май': 5, 'июнь': 6,
    'июль': 7, 'август': 8, 'сентябрь': 9, 'октябрь': 10, 'ноябрь': 11, 'декабрь': 12
  };
  var MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var MON_FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  var DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  var cache = {};
  var TYPE_RU = {
    'full': 'полная смена', 'half': 'полдня',
    'vacation': 'отпуск', 'off': 'выходной', 'sick': 'больничный'
  };
  function typeRu(t) { return TYPE_RU[t] || (t || 'смена'); }

  /* ---------- утилиты ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
  }
  function num(n) {
    var v = Number(n) || 0;
    return String(Math.round(v * 10) / 10).replace('.', ',');
  }
  function dayLabel(iso) {
    var p = String(iso).split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return Number(p[2]) + ' ' + MON[d.getMonth()] + ', ' + DOW[d.getDay()];
  }
  function nowMonth() {
    /* подписей месяца в панели несколько (по видам) — берём видимую */
    var all = document.querySelectorAll('.month-label'), el = null;
    for (var i = 0; i < all.length; i++) if (all[i].getClientRects().length) { el = all[i]; break; }
    el = el || all[0] || null;
    var m = el && el.textContent.trim().match(/([А-Яа-яЁё]+)\s+(\d{4})/);
    if (m) {
      var k = m[1].toLowerCase();
      var mm = RU[k] || RU[k.replace('я', 'ь')] || RU[k.replace('ь', 'я')];
      if (mm) return { year: Number(m[2]), month: mm };
    }
    var t = new Date();
    return { year: t.getFullYear(), month: t.getMonth() + 1 };
  }
  function todayIso() {
    var t = new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  function load(path) {
    if (cache[path]) return Promise.resolve(cache[path]);
    return api(path).then(function (r) { cache[path] = r; return r; });
  }

  /* ---------- каркас листа ---------- */
  var box = null;
  function ensureBox() {
    if (box) return box;
    box = document.createElement('div');
    box.className = 'ks-overlay hidden';
    box.id = 'ksOverlay';
    box.innerHTML =
      '<div class="ks-box" role="dialog" aria-modal="true" aria-labelledby="ksTitle">' +
        '<div class="ks-head">' +
          '<svg class="ic ic-tile"><use href="#i-chart"></use></svg>' +
          '<div><h3 id="ksTitle">Подробности</h3><p id="ksSub"></p></div>' +
          '<button class="ks-close" type="button" aria-label="Закрыть">' +
            '<svg class="ic"><use href="#i-x"></use></svg>' +
          '</button>' +
        '</div>' +
        '<div class="ks-stats" id="ksStats"></div>' +
        '<div class="ks-body" id="ksBody"></div>' +
        '<div class="ks-foot" id="ksFoot"></div>' +
      '</div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target.closest('.ks-close')) closeSheet();
    });
    return box;
  }
  function openSheet(cfg) {
    var b = ensureBox();
    b.querySelector('#ksTitle').textContent = cfg.title;
    b.querySelector('#ksSub').textContent = cfg.sub || '';
    b.querySelector('.ic-tile use').setAttribute('href', cfg.icon || '#i-chart');
    b.querySelector('#ksStats').innerHTML = cfg.stats || '';
    b.querySelector('#ksBody').innerHTML = cfg.body || '<div class="ks-empty">Загрузка…</div>';
    b.querySelector('#ksFoot').textContent = cfg.foot || '';
    b.classList.remove('hidden');
    try { b.querySelector('.ks-close').focus({ preventScroll: true }); } catch (e) { }
    b.querySelector('.ks-body').scrollTop = 0;
  }
  function closeSheet() {
    var b = ensureBox();
    b.classList.add('hidden');
    try { b.querySelector('.ks-body').innerHTML = ''; } catch (e) { }
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && box && !box.classList.contains('hidden')) { closeSheet(); e.stopPropagation(); }
  }, true);

  /* ---------- строители раскладок ---------- */
  function statCell(label, value, accent) {
    return '<div class="ks-stat' + (accent ? ' accent' : '') + '"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
  }
  function barRow(name, note, value, ratio, cls) {
    var w = Math.max(2, Math.min(100, Math.round((ratio || 0) * 100)));
    return '<div class="ks-row' + (cls ? ' ' + cls : '') + '">' +
      '<div class="ks-name">' + esc(name) + (note ? '<i>' + esc(note) + '</i>' : '') + '</div>' +
      '<div class="ks-val">' + esc(value) + '</div>' +
      '<div class="ks-bar"><i style="transform:scaleX(' + (w / 100) + ')"></i></div>' +
      '</div>';
  }
  function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
  function calGrid(y, m, filledIso) {
    var first = new Date(y, m - 1, 1);
    var start = (first.getDay() + 6) % 7;                 /* неделя с понедельника */
    var total = daysInMonth(y, m);
    var t = todayIso();
    var html = '<div class="ks-cal">';
    ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].forEach(function (d) { html += '<div class="dow">' + d + '</div>'; });
    for (var i = 0; i < start; i++) html += '<div class="d empty"></div>';
    for (var d = 1; d <= total; d++) {
      var iso = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      var cls = 'd' + (filledIso[iso] ? ' has' : '') + (iso === t ? ' today' : '');
      html += '<div class="' + cls + '">' + d + '</div>';
    }
    return html + '</div>';
  }

  /* ---------- данные ---------- */
  function getRevenue() {
    var mm = nowMonth();
    return load('/api/dashboard/revenue?year=' + mm.year + '&month=' + mm.month);
  }
  function getSummary() {
    var mm = nowMonth();
    return load('/api/dashboard/summary?year=' + mm.year + '&month=' + mm.month);
  }
  function getSchedule() {
    var mm = nowMonth();
    return load('/api/dashboard/schedule?year=' + mm.year + '&month=' + mm.month);
  }
  function getEmployees() { return load('/api/dashboard/employees'); }
  function monthTitle() {
    var mm = nowMonth();
    return MON_FULL[mm.month - 1] + ' ' + mm.year;
  }

  /* ---------- виды ---------- */
  var KINDS = {
    /* выручка за месяц */
    revenue: function () {
      openSheet({ title: 'Выручка', icon: '#i-coins', sub: monthTitle() + ' · раскладка по дням', foot: 'Считается по введённым дням вкладки «Выручка».' });
      return getRevenue().then(function (rows) {
        var list = rows.filter(function (r) { return Number(r.amount) > 0; })
          .sort(function (a, b) { return Number(b.amount) - Number(a.amount); });
        var sum = list.reduce(function (s, r) { return s + Number(r.amount); }, 0);
        var max = list.length ? Number(list[0].amount) : 0;
        var avg = list.length ? sum / list.length : 0;
        var stats = statCell('Всего', money(sum), true) + statCell('Дней с выручкой', list.length) +
          statCell('Средний день', money(avg)) + statCell('Максимум', money(max));
        var body = '<div class="ks-list">' + (list.length ? list.map(function (r, i) {
          var who = r.editor_name || r.creator_name || '';
          return barRow(dayLabel(r.date), who, money(r.amount), max ? Number(r.amount) / max : 0, i === 0 ? 'top' : '');
        }).join('') : '') + '</div>';
        if (!list.length) body = '<div class="ks-empty">За этот месяц выручку ещё не вносили.</div>';
        openSheet({
          title: 'Выручка', icon: '#i-coins', sub: monthTitle() + ' · раскладка по дням',
          stats: stats, body: body,
          foot: 'Всего записей в месяце: ' + rows.length + '. Сумма считается со словом «выручка» из вкладки «Выручка».'
        });
      });
    },

    /* заполнено дней */
    days: function () {
      return getRevenue().then(function (rows) {
        var mm = nowMonth();
        var total = daysInMonth(mm.year, mm.month);
        var filled = {};
        rows.forEach(function (r) { if (Number(r.amount) > 0) filled[r.date] = 1; });
        var n = Object.keys(filled).length;
        var stats = statCell('Заполнено', n + ' / ' + total, true) + statCell('Пустых', total - n) +
          statCell('Процент', (total ? Math.round(n / total * 100) : 0) + '%') +
          statCell('Месяц', MON_FULL[mm.month - 1].slice(0, 8));
        openSheet({
          title: 'Заполнено дней', icon: '#i-calendar', sub: monthTitle() + ' · какие дни уже с цифрами',
          stats: stats, body: calGrid(mm.year, mm.month, filled) +
            '<div class="ks-list">' + '<div class="ks-row"><div class="ks-name">Сегодня<i>' + dayLabel(todayIso()) + '</i></div><div class="ks-val">' +
            (filled[todayIso()] ? 'есть выручка' : 'пока пусто') + '</div></div></div>',
          foot: 'Зелёные — дни с введённой выручкой, рамка — сегодня.'
        });
      });
    },

    /* средний день */
    average: function () {
      return getRevenue().then(function (rows) {
        var list = rows.filter(function (r) { return Number(r.amount) > 0; })
          .sort(function (a, b) { return String(a.date) < String(b.date) ? -1 : 1; });
        var vals = list.map(function (r) { return Number(r.amount); });
        var sum = vals.reduce(function (s, v) { return s + v; }, 0);
        var avg = vals.length ? sum / vals.length : 0;
        var sorted = vals.slice().sort(function (a, b) { return a - b; });
        var med = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : 0;
        var max = sorted.length ? sorted[sorted.length - 1] : 0;
        var min = sorted.length ? sorted[0] : 0;
        var stats = statCell('Средний день', money(avg), true) + statCell('Медиана', money(med)) +
          statCell('Минимум', money(min)) + statCell('Максимум', money(max));
        var body = '<div class="ks-list">' + (list.length ? list.map(function (r) {
          return barRow(dayLabel(r.date), '', money(r.amount), max ? Number(r.amount) / max : 0);
        }).join('') : '<div class="ks-empty">Нет дней с выручкой.</div>') + '</div>';
        openSheet({
          title: 'Средний день', icon: '#i-chart', sub: monthTitle() + ' · по дням', stats: stats, body: body,
          foot: 'Средний считается по дням с выручкой (пустые дни не тянут вниз). Всего таких дней: ' + list.length + '.'
        });
      });
    },

    /* лучший день */
    best: function () {
      return getRevenue().then(function (rows) {
        var list = rows.filter(function (r) { return Number(r.amount) > 0; })
          .sort(function (a, b) { return Number(b.amount) - Number(a.amount); });
        var top = list.slice(0, 5);
        var topSum = top.reduce(function (s, r) { return s + Number(r.amount); }, 0);
        var stats = statCell('Лучший день', top.length ? dayLabel(top[0].date) : '—', true) +
          statCell('Сумма', top.length ? money(top[0].amount) : '—') +
          statCell('Топ-5', money(topSum)) + statCell('Всего дней', list.length);
        var body = '<div class="ks-list">' + (top.length ? top.map(function (r, i) {
          var who = r.editor_name || r.creator_name || '';
          return barRow((i + 1) + '. ' + dayLabel(r.date), who, money(r.amount), top[0] && Number(top[0].amount) ? Number(r.amount) / Number(top[0].amount) : 0, i === 0 ? 'top' : '');
        }).join('') : '') + '</div>';
        if (!top.length) body = '<div class="ks-empty">Пока нет дней с выручкой.</div>';
        openSheet({
          title: 'Лучшие дни месяца', icon: '#i-trophy', sub: monthTitle() + ' · топ-5 по выручке',
          stats: stats, body: body, foot: 'Кто вносил — подписью рядом с датой.'
        });
      });
    },

    /* смены по графику — тот же счёт, что в строке «Итоги месяца» */
    shifts: function () {
      return Promise.all([getSchedule(), getEmployees()]).then(function (res) {
        var rows = res[0], emps = res[1];
        var names = {};
        emps.forEach(function (e) { names[e.id] = e.name; });
        var byType = {};
        var per = {};
        rows.forEach(function (s) {
          byType[s.shift_type] = (byType[s.shift_type] || 0) + 1;
          var p = per[s.employee_id] || (per[s.employee_id] = { n: 0, full: 0, half: 0, rest: 0 });
          p.n++;
          if (s.shift_type === 'full') p.full++;
          else if (s.shift_type === 'half') p.half++;
          else p.rest++;
        });
        var list = Object.keys(per).map(function (id) {
          var p = per[id]; p.id = id; p.name = names[id] || ('#' + id); return p;
        }).sort(function (a, b) { return b.n - a.n; });
        var maxN = list.length ? list[0].n : 0;
        var stats = statCell('Всего', rows.length, true) +
          statCell('Полных', byType['full'] || 0) + statCell('Полдней', byType['half'] || 0) +
          statCell('Отпуск/вых/бол', (byType['vacation'] || 0) + (byType['off'] || 0) + (byType['sick'] || 0));
        var body = '<div class="ks-list">' + (list.length ? list.map(function (p) {
          var note = p.full + ' полн.' + (p.half ? ' · ' + p.half + ' полдня' : '') + (p.rest ? ' · ' + p.rest + ' отметок' : '');
          var me = String(p.name).toLowerCase() === String(window.currentUserName || '').toLowerCase();
          return barRow(p.name, note, p.n, maxN ? p.n / maxN : 0, me ? 'me' : '');
        }).join('') : '') + '</div>';
        if (!list.length) body = '<div class="ks-empty">В этом месяце график ещё не заполняли.</div>';
        openSheet({
          title: 'Смены по графику', icon: '#i-chart', sub: monthTitle() + ' · по сотрудникам',
          stats: stats, body: body,
          foot: 'Считается как строка «Смен по графику» — все отметки месяца: ' + rows.length + ' (полная ' + (byType['full'] || 0) +
            ', полдня ' + (byType['half'] || 0) + ', отпуска/выходные/больничные ' + ((byType['vacation'] || 0) + (byType['off'] || 0) + (byType['sick'] || 0)) + ').'
        });
      });
    },

    /* сегодня на смене */
    today: function () {
      return Promise.all([getSchedule(), getEmployees(), getSummary()]).then(function (res) {
        var shifts = res[0], emps = res[1];
        var names = {};
        emps.forEach(function (e) { names[e.id] = e.name; });
        var t = todayIso();
        var today = shifts.filter(function (s) { return String(s.date) === t; });
        var full = today.filter(function (s) { return s.shift_type === 'full'; }).length;
        var half = today.filter(function (s) { return s.shift_type === 'half'; }).length;
        var working = full + half;
        var stats = statCell('На смене', working, true) + statCell('Полных', full) +
          statCell('Полдней', half) + statCell('Всего отметок', today.length);
        var order = { full: 0, half: 1, vacation: 2, sick: 3, off: 4 };
        today.sort(function (a, b) { return (order[a.shift_type] == null ? 9 : order[a.shift_type]) - (order[b.shift_type] == null ? 9 : order[b.shift_type]); });
        var body = '<div class="ks-list">' + (today.length ? today.map(function (s) {
          var who = names[s.employee_id] || ('#' + s.employee_id);
          return '<div class="ks-row"><div class="ks-name">' + esc(who) + '<i>' + esc(typeRu(s.shift_type)) + '</i></div>' +
            '<div class="ks-val">' + (s.shift_type === 'half' ? '0,5' : (s.shift_type === 'full' ? '1' : '—')) + '</div></div>';
        }).join('') : '<div class="ks-empty">Сегодня отметок нет.</div>') + '</div>';
        openSheet({
          title: 'Сегодня на смене', icon: '#i-users', sub: dayLabel(t), stats: stats, body: body,
          foot: 'Кто сегодня в графике: смены, отпуска, выходные и больничные.'
        });
      });
    },

    /* погода и люди */
    weather: function () {
      var w = document.querySelector('.weather:not(.chat-tile)');
      if (!w) { openSheet({ title: 'Погода', body: '<div class="ks-empty">Виджет не найден.</div>' }); return; }
      var temp = (w.querySelector('.w-temp') || {}).textContent || '—';
      var desc = (w.querySelector('.w-desc') || {}).textContent || '';
      var date = (w.querySelector('.w-date') || {}).textContent || '';
      var hours = [];
      w.querySelectorAll('.wh-item').forEach(function (h) {
        var t = h.querySelector('.wh-time');
        var r = h.querySelector('.wh-rain');
        var v = h.querySelector('.wh-t');
        hours.push({ time: t ? t.textContent.trim() : '', rain: r ? r.textContent.trim() : '', t: v ? v.textContent.trim() : '' });
      });
      var people = [];
      w.querySelectorAll('.w-workers > span').forEach(function (s) {
        if (s.style.display === 'none') return;
        var last = s.querySelector('span:last-child');
        if (last) people.push(last.textContent.trim());
      });
      var more = w.querySelector('.ww-more');
      var hidden = more ? Number(String(more.textContent).replace(/\D/g, '')) || 0 : 0;
      var totalPeople = people.length + hidden;
      var stats = statCell('Сейчас', temp, true) + statCell('Состояние', desc) + statCell('На смене', totalPeople);
      var body = '';
      if (people.length) {
        body += '<div class="ks-list" style="margin-bottom:8px"><div class="ks-row"><div class="ks-name">На смене сегодня<i>' + (hidden ? 'в виджете показаны не все' : 'все показаны') + '</i></div><div class="ks-val">' + totalPeople + '</div></div>' +
          '<div class="ks-row"><div class="ks-name">' + esc(people.join(', ')) + '</div><div class="ks-val"></div></div></div>';
      }
      if (hours.length) {
        body += '<div class="ks-list">' + hours.map(function (h) {
          return '<div class="ks-row"><div class="ks-name">' + esc(h.time) + '<i>' + esc(h.rain ? 'осадки ' + h.rain : 'без осадков') + '</i></div><div class="ks-val">' + esc(h.t || '') + '</div></div>';
        }).join('') + '</div>';
      }
      openSheet({
        title: 'Погода на точке', icon: '#i-cloud', sub: date, stats: stats,
        body: body || '<div class="ks-empty">Данных нет.</div>',
        foot: 'Прогноз по часам — для планирования смены.'
      });
    }
  };

  /* ---------- клики ---------- */
  function kindFromKpi(node) {
    var use = node.querySelector('.kpi-label use');
    var href = use ? String(use.getAttribute('href') || '') : '';
    if (href.indexOf('coins') >= 0) return 'revenue';
    if (href.indexOf('calendar') >= 0) return 'days';
    if (href.indexOf('chart') >= 0) return 'average';
    if (href.indexOf('trophy') >= 0) return 'best';
    return null;
  }
  function kindFromText(text) {
    var t = String(text || '').toLowerCase();
    if (t.indexOf('выручк') >= 0) return 'revenue';
    if (t.indexOf('заполнен') >= 0) return 'days';
    if (t.indexOf('средн') >= 0) return 'average';
    if (t.indexOf('лучш') >= 0) return 'best';
    if (t.indexOf('смен по графику') >= 0) return 'shifts';
    if (t.indexOf('полных смен') >= 0 || t.indexOf('полдня') >= 0 || t.indexOf('всего смен') >= 0) return 'shifts';
    if (t.indexOf('сегодня на смене') >= 0) return 'today';
    return null;
  }
  function run(kind) {
    if (!kind || !KINDS[kind]) return;
    try {
      var p = KINDS[kind]();
      if (p && p.catch) p.catch(function () {
        openSheet({ title: 'Не удалось загрузить', body: '<div class="ks-empty">Проверьте связь и попробуйте снова.</div>' });
      });
    } catch (e) { }
  }
  /* Кликабельные цифры. ВАЖНО: блок чата носит класс .weather (общая «обёртка»
     виджета), поэтому его исключаем — иначе клик по строке чата открывал погоду. */
  var TAP_SEL = '.kpi,.side-row,.weather:not(.chat-tile),.chip';
  document.addEventListener('click', function (e) {
    if (e.target.closest && (e.target.closest('.ks-overlay') || e.target.closest('.chat-tile'))) return;
    var node = e.target.closest && e.target.closest(TAP_SEL);
    if (!node) return;
    if (node.classList.contains('chat-tile')) return;
    var kind = null;
    if (node.classList.contains('kpi')) kind = kindFromKpi(node);
    else if (node.classList.contains('weather')) kind = 'weather';
    else kind = kindFromText(node.textContent);
    if (kind) { e.preventDefault(); run(kind); }
  }, false);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var node = document.activeElement;
    if (!node || !node.classList || !node.matches || !node.matches(TAP_SEL)) return;
    var kind = node.classList.contains('kpi') ? kindFromKpi(node) : (node.classList.contains('weather') ? 'weather' : kindFromText(node.textContent));
    if (kind) { e.preventDefault(); run(kind); }
  }, false);

  /* ---------- доступность: делаем плитки кнопками ---------- */
  function readable(n) {
    if (n.classList.contains('kpi')) {
      var l = n.querySelector('.kpi-label'), v = n.querySelector('.kpi-value');
      return ((l ? l.textContent : '') + ': ' + (v ? v.textContent : '')).replace(/\s+/g, ' ').trim();
    }
    if (n.classList.contains('side-row')) {
      var b = n.querySelector('b');
      return ((n.querySelector('span') ? n.querySelector('span').textContent : '') + ': ' + (b ? b.textContent : '')).replace(/\s+/g, ' ').trim();
    }
    if (n.classList.contains('chip')) {
      var bch = n.querySelector('b');
      return (n.textContent || '').replace(/\s+/g, ' ').replace(bch ? bch.textContent : '', (bch ? bch.textContent : '').trim()).trim() + (bch ? ' ' + bch.textContent : '');
    }
    return (n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
  }
  function markClickable() {
    var nodes = document.querySelectorAll(TAP_SEL);
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!n.hasAttribute('data-tap')) {
        n.setAttribute('data-tap', '1');
        n.setAttribute('tabindex', '0');
        n.setAttribute('role', 'button');
        n.setAttribute('title', 'Показать подробности');
      }
      /* подпись пересчитываем, когда значение обновилось (данные приходят позже) */
      var text = readable(n);
      if (n.getAttribute('data-last') !== text) {
        n.setAttribute('data-last', text);
        n.setAttribute('aria-label', text.slice(0, 70) + '. Нажмите, чтобы раскрыть подробности');
      }
    }
  }
  markClickable();
  setInterval(markClickable, 2500);
})();
