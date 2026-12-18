/* ============================================================
   SNBLD Dashboard v5 — слой «график под много сотрудников»
   Не изменяет v4-логику: оборачивает renderSchedule/toggle и
   добавляет вид «по дням», фильтр сотрудников и шторку дня.
   Данные берутся из S (тот же источник, что у таблицы).
   ============================================================ */
(function () {
  'use strict';

  var LS_VIEW = (window.innerWidth <= 700 ? 'dash_sch_view_m' : 'dash_sch_view'), LS_FILTER = 'dash_emp_filter';
  var DOW_MON = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];  // индекс: 0 = понедельник (как считает mo)
  var DOW_SUN = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];  // для new Date().getDay()
  var MON_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var MON_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var DAY_TITLES = { full: 'полный день', half: 'полсмены', off: 'выходной', sick: 'больничный', vacation: 'отпуск' };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function p2(n) { return String(n).padStart(2, '0'); }

  var view = lsGet(LS_VIEW) || (window.innerWidth <= 700 ? 'cal' : 'table');
  var filter = [];
  try { filter = JSON.parse(lsGet(LS_FILTER) || '[]') || []; } catch (e) { filter = []; }
  var openDs = null;
  var scrollToToday = true;
  var spec = {}, hol = {};

  /* ---------- данные ---------- */

  function allEmps() { return (S.employees || []).filter(function (e) { return e.is_active !== false; }); }
  function shownEmps() {
    var list = allEmps();
    if (!filter.length) return list;
    var f = list.filter(function (e) { return filter.indexOf(e.id) >= 0; });
    return f.length ? f : list;
  }
  function shiftMap() {
    var m = {};
    (S.shifts || []).forEach(function (s) { m[s.employee_id + '_' + s.date] = s.shift_type; });
    return m;
  }
  function readSpecial() {
    spec = {}; hol = {};
    (S.specialDays || []).forEach(function (sd) {
      if (!sd.employee_id) hol[sd.date] = sd.day_type;
      else { (spec[sd.employee_id] = spec[sd.employee_id] || {})[sd.date] = sd.day_type; }
    });
  }
  function stOf(sm, emp, ds) {
    var sp = (spec[emp.id] || {})[ds];
    if (sp === 'sick' || sp === 'vacation') return sp;
    return sm[emp.id + '_' + ds] || 'off';
  }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }
  function avaCell(emp, size) {
    if (typeof ava === 'function') return ava(emp, size);
    return '<span style="font-weight:700">' + initials(emp.name) + '</span>';
  }
  function badge(emp, st, title) {
    return '<span class="dr-badge b-' + st + '" title="' + esc(title) + '">' + avaCell(emp, 26) + '</span>';
  }
  function dsOf(d) { return S.year + '-' + p2(S.month) + '-' + p2(d); }

  /* ---------- вид «по дням» ---------- */

  function renderDays() {
    var el = document.getElementById('scheduleContainer');
    if (!el) return;
    var total = daysIn(S.year, S.month);
    var fd = new Date(S.year, S.month - 1, 1).getDay();
    var mo = fd === 0 ? 6 : fd - 1;
    var t = new Date();
    var isCM = t.getFullYear() === S.year && t.getMonth() + 1 === S.month;
    var sm = shiftMap();
    readSpecial();
    var emps = shownEmps();
    var MAXB = window.innerWidth <= 560 ? 6 : 9;
    var h = '<div class="day-list">';

    for (var d = 1; d <= total; d++) {
      var ds = dsOf(d);
      var dow = (mo + d - 1) % 7;
      var wk = dow >= 5;
      var isT = isCM && d === t.getDate();
      var holi = hol[ds] || '';
      var cls = 'day-row' + (wk ? ' is-weekend' : '') + (isT ? ' is-today' : '') + (holi ? ' is-holiday' : '');

      var badges = '', onShift = 0, shown = 0;
      for (var i = 0; i < emps.length; i++) {
        var emp = emps[i];
        var st = stOf(sm, emp, ds);
        if (st === 'full' || st === 'half') onShift++;
        if (shown < MAXB) { badges += badge(emp, st, emp.name + ' — ' + DAY_TITLES[st]); shown++; }
      }
      var more = emps.length > MAXB ? '<span class="dr-more">+' + (emps.length - MAXB) + '</span>' : '';
      var cnt = emps.length
        ? '<span class="dr-count">' + onShift + ' из ' + emps.length + '</span>'
        : '<span class="dr-empty">нет сотрудников</span>';
      var mark = holi === 'holiday' ? ' · праздник' : '';

      h += '<div class="' + cls + '" data-ds="' + ds + '" tabindex="0" role="button" '
        + 'aria-label="' + d + ' ' + MON_GEN[S.month - 1] + ', на смене ' + onShift + ' из ' + emps.length + '">'
        + '<span class="dr-date"><b>' + d + '</b><span>' + MON_SHORT[S.month - 1] + ', ' + DOW_MON[dow] + mark + '</span></span>'
        + '<span class="dr-badges">' + badges + more + '</span>'
        + cnt + '</div>';
    }
    h += '</div>';
    el.innerHTML = h;
    el.classList.remove('loading');

    if (typeof initSwipe === 'function') initSwipe(document.getElementById('viewSchedule'));
    if (scrollToToday && isCM) {
      var tr = el.querySelector('.day-row.is-today');
      if (tr) setTimeout(function () { try { tr.scrollIntoView({ block: 'center' }); } catch (e) {} }, 120);
    }
    scrollToToday = false;
  }

  /* ---------- шторка дня ---------- */

  function sheetRow(emp, sm, ds) {
    var st = stOf(sm, emp, ds);
    var locked = (st === 'sick' || st === 'vacation');
    var subCls = st === 'sick' ? 'info' : st === 'vacation' ? 'vac' : '';
    var sub = locked
      ? '<span class="dsheet-sub ' + subCls + '">' + DAY_TITLES[st] + ' — ставит админ</span>'
      : '<span class="dsheet-sub">' + (st === 'off' ? 'нет смены' : DAY_TITLES[st]) + '</span>';
    var seg = locked ? '' :
      '<div class="seg" role="group" aria-label="Смена для ' + esc(emp.name) + '">'
      + '<button type="button" class="' + (st === 'full' ? 'on-full' : '') + '" onclick="setShift(' + emp.id + ',\'' + ds + '\',\'full\')" title="Полный день">Полный</button>'
      + '<button type="button" class="' + (st === 'half' ? 'on-half' : '') + '" onclick="setShift(' + emp.id + ',\'' + ds + '\',\'half\')" title="Полсмены">½</button>'
      + '<button type="button" class="' + (st === 'off' ? 'on-off' : '') + '" onclick="setShift(' + emp.id + ',\'' + ds + '\',\'\')" title="Выходной">—</button>'
      + '</div>';
    return '<div class="dsheet-row' + (st === 'off' ? ' is-off' : '') + '" data-eid="' + emp.id + '">'
      + '<span class="dsheet-ava">' + avaCell(emp, 36) + '</span>'
      + '<span class="dsheet-meta"><span class="dsheet-name">' + esc(emp.name) + '</span>' + sub + '</span>'
      + seg + '</div>';
  }

  window.openDaySheet = function (ds) {
    if (!ds) return;
    var box = document.getElementById('daySheet');
    if (!box) return;
    openDs = ds;
    var sm = shiftMap();
    readSpecial();
    var emps = allEmps();
    var d = parseInt(ds.slice(8, 10), 10), m = parseInt(ds.slice(5, 7), 10);
    var dow = new Date(parseInt(ds.slice(0, 4), 10), m - 1, d).getDay();
    var onShift = emps.filter(function (e) { var s = stOf(sm, e, ds); return s === 'full' || s === 'half'; }).length;
    var holi = hol[ds] || '';

    var h = '<h3 id="daySheetTitle"><svg class="ic"><use href="#i-calendar"></use></svg> Смена · ' + d + ' ' + MON_GEN[m - 1] + ', ' + DOW_SUN[dow] + '</h3>'
      + '<div class="dsheet-stat">На смене: <b>' + onShift + '</b> из ' + emps.length
      + (holi ? ' · <b>' + DAY_TITLES[holi === 'holiday' ? 'off' : holi].replace('выходной', 'праздник') + '</b> — весь день' : '')
      + '</div><div class="dsheet-list">';
    if (!emps.length) h += '<div class="dr-empty">Сотрудников пока нет</div>';
    emps.forEach(function (e) { h += sheetRow(e, sm, ds); });
    h += '</div><div class="dsheet-legend"><span><i style="background:var(--accent)"></i>полный</span>'
      + '<span><i style="background:var(--warning)"></i>0.5</span>'
      + '<span><i style="background:var(--surface-hi)"></i>выходной</span>'
      + '<span><i style="background:var(--violet)"></i>отпуск</span>'
      + '<span><i style="background:var(--info)"></i>больничный</span></div>'
      + '<div class="dsheet-foot">'
      + (S.me && S.me.role === 'admin'
          ? '<button type="button" class="btn-cancel" onclick="markDay(\'' + ds + '\')">Отметить день</button>' : '')
      + '<button type="button" class="btn-save" onclick="closeDaySheet()">Готово</button></div>';

    box.querySelector('.modal').innerHTML = h;
    box.classList.remove('hidden');
    box.onclick = function (e) { if (e.target === box) window.closeDaySheet(); };
  };

  window.closeDaySheet = function () {
    var box = document.getElementById('daySheet');
    if (box) box.classList.add('hidden');
    openDs = null;
  };

  window.markDay = function (ds) {
    if (typeof cycleSpecialDay === 'function') cycleSpecialDay(ds);
    setTimeout(function () { window.openDaySheet(ds); }, 450);
  };

  /* ---------- изменение смены ---------- */

  window.setShift = function (eid, ds, st) {
    var before = JSON.parse(JSON.stringify(S.shifts || []));
    var sh = (S.shifts || []).filter(function (s) { return s.employee_id === eid && s.date === ds; })[0];
    var cur = sh ? sh.shift_type : '';
    if ((cur || '') === (st || '')) return;

    applyLocal(eid, ds, st);
    api('/api/dashboard/schedule', { method: 'POST', body: JSON.stringify({ employee_id: eid, date: ds, shift_type: st || '' }) })
      .then(function () {
        if (typeof toast === 'function') toast(st === 'full' ? 'Полный день' : st === 'half' ? 'Полсмены' : 'Смена снята', 'ok');
        if (typeof refreshMonthSummary === 'function') { try { refreshMonthSummary(); } catch (e) {} }
      })
      .catch(function () {
        S.shifts = before;
        applyLocal(eid, ds, cur);
        if (typeof toast === 'function') toast('Не сохранилось — проверь связь', 'error');
      });
  };

  function applyLocal(eid, ds, st) {
    var sh = (S.shifts || []).filter(function (s) { return s.employee_id === eid && s.date === ds; })[0];
    if (!st) { if (sh) S.shifts.splice(S.shifts.indexOf(sh), 1); }
    else if (sh) sh.shift_type = st;
    else S.shifts.push({ employee_id: eid, date: ds, shift_type: st });

    var cell = document.querySelector('td[data-eid="' + eid + '"][data-ds="' + ds + '"]');
    if (cell) {
      cell.innerHTML = st === 'full' ? '<span class="shift-badge shift-badge-full">✓</span>'
        : st === 'half' ? '<span class="shift-badge shift-badge-half">½</span>'
        : '<span class="shift-badge shift-badge-off"></span>';
    }
    if (view === 'days') {
      var y = window.scrollY;
      renderDays();
      window.scrollTo(0, y);
    }
    if (openDs === ds) window.openDaySheet(ds);
  }

  /* ---------- фильтр сотрудников + переключатель вида ---------- */

  window.toggleEmpFilter = function (id) {
    var i = filter.indexOf(id);
    if (i >= 0) filter.splice(i, 1); else filter.push(id);
    lsSet(LS_FILTER, JSON.stringify(filter));
    renderSchedule();
  };
  window.resetEmpFilter = function () {
    filter = []; lsSet(LS_FILTER, '[]');
    renderSchedule();
  };
  window.setSchView = function (v) {
    view = (v === 'days' || v === 'cal') ? v : 'table';
    lsSet(LS_VIEW, view);
    scrollToToday = true;
    renderSchedule();
  };

  /* ---------- вид «Календарь»: сетка месяца вместо простыни из 30 строк ---------- */

  function isoOf(dt) { return dt.getFullYear() + '-' + p2(dt.getMonth() + 1) + '-' + p2(dt.getDate()); }

  function renderCal() {
    var el = document.getElementById('scheduleContainer');
    if (!el) return;
    var total = daysIn(S.year, S.month);
    var fd = new Date(S.year, S.month - 1, 1).getDay();
    var mo = fd === 0 ? 6 : fd - 1;                 // пустые клетки до 1-го числа
    var t = new Date();
    var isCM = t.getFullYear() === S.year && t.getMonth() + 1 === S.month;
    var sm = shiftMap();
    readSpecial();
    var emps = shownEmps();
    var names = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
    var h = '<div class="cal-wrap"><div class="cal-head">';
    names.forEach(function (n) { h += '<span>' + n + '</span>'; });
    h += '</div><div class="cal-grid">';
    for (var k = 0; k < mo; k++) h += '<span class="cal-cell is-empty" aria-hidden="true"></span>';

    var todayOn = [], todayD = 0;
    for (var d = 1; d <= total; d++) {
      var ds = dsOf(d);
      var dow = (mo + d - 1) % 7;
      var wk = dow >= 5;
      var isT = isCM && d === t.getDate();
      var holi = hol[ds] || '';
      var on = 0, vac = 0;
      for (var i = 0; i < emps.length; i++) {
        var st = stOf(sm, emps[i], ds);
        if (st === 'full' || st === 'half') { on++; if (isT) todayOn.push(emps[i]); }
        else if (st === 'vacation') vac++;
      }
      if (isT) todayD = on;
      var share = emps.length ? Math.round(on / emps.length * 100) : 0;
      var cls = 'cal-cell' + (wk ? ' is-weekend' : '') + (isT ? ' is-today' : '') +
                (holi ? ' is-holiday' : '') + (!on ? ' is-low' : '') + (vac && !on ? ' is-vac' : '');
      h += '<button type="button" class="' + cls + '" data-ds="' + ds + '" '
        + 'title="' + d + ' — на смене ' + on + ' из ' + emps.length + (holi ? ', особая отметка' : '') + '" '
        + 'aria-label="' + d + ' — на смене ' + on + ' из ' + emps.length + '">'
        + (holi ? '<span class="cc-dot"></span>' : '')
        + '<span class="cc-d">' + d + '</span>'
        + '<span class="cc-bar"><i style="width:' + share + '%"></i></span>'
        + '<span class="cc-n">' + on + '</span></button>';
    }
    h += '</div>';

    if (isCM) {
      h += '<div class="cal-sum"><span class="cs-title">Сегодня, ' + t.getDate() + ' ' + MON_GEN[t.getMonth()] +
           ': <b>' + todayD + ' из ' + emps.length + '</b> на смене</span><span class="cs-avas">';
      todayOn.slice(0, 12).forEach(function (e) { h += '<span class="ava-sm">' + avaCell(e, 26) + '</span>'; });
      if (todayOn.length > 12) h += '<span class="ava-sm">+' + (todayOn.length - 12) + '</span>';
      h += '</span></div>';
    }
    h += '<div class="cal-hint">Нажми на день — откроется смена всех сотрудников</div>';
    h += '</div>';

    el.innerHTML = h;
    el.classList.remove('loading');
  }

  function syncToolbar() {
    var sw = document.getElementById('schViewSwitch');
    if (sw) {
      Array.prototype.forEach.call(sw.querySelectorAll('button'), function (b) {
        var on = b.getAttribute('data-view') === view;
        if (on) b.classList.add('active'); else b.classList.remove('active');
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    var f = document.getElementById('empFilter');
    if (!f) return;
    var emps = allEmps();
    if (!emps.length) { f.innerHTML = ''; return; }
    var h = '<button type="button" class="emp-chip emp-chip-all' + (filter.length ? '' : ' active') + '" '
      + 'onclick="resetEmpFilter()" title="Показать всех"><span class="chip-name">Все · ' + emps.length + '</span></button>';
    emps.forEach(function (e) {
      var on = filter.indexOf(e.id) >= 0;
      h += '<button type="button" class="emp-chip' + (on ? ' active' : '') + '" onclick="toggleEmpFilter(' + e.id + ')" '
        + 'title="' + esc(e.name) + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + '<span class="ava-sm">' + avaCell(e, 28) + '</span>'
        + '<span class="chip-name">' + esc(e.name) + '</span></button>';
    });
    f.innerHTML = h;
    requestAnimationFrame(function () {
      var over = f.scrollWidth - f.clientWidth;
      if (over > 4) f.classList.add('is-scrollable'); else f.classList.remove('is-scrollable');
    });
  }

  /* в таблице дата открывает шторку дня (раньше — цикл особых дней только у админа) */
  function relaxDateCells() {
    Array.prototype.forEach.call(document.querySelectorAll('#scheduleContainer td.date-name'), function (td) {
      td.removeAttribute('onclick');
      td.setAttribute('title', 'Все сотрудники за этот день');
    });
  }

  /* ---------- запуск ---------- */

  function boot() {
    var orig = window.renderSchedule;
    if (typeof orig !== 'function') { setTimeout(boot, 120); return; }

    window.renderSchedule = function () {
      syncToolbar();
      if (view === 'days') { renderDays(); return; }
      if (view === 'cal') { renderCal(); return; }
      // фильтр сотрудников для таблицы: v4-рендер берёт S.employees,
      // поэтому подменяем список только на время отрисовки
      var all = S.employees;
      var shown = shownEmps();
      if (filter.length && shown.length && shown.length !== all.length) S.employees = shown;
      try { orig(); } finally { S.employees = all; }
      relaxDateCells();
      syncToolbar();
    };

    var cont = document.getElementById('scheduleContainer');
    if (cont) {
      cont.addEventListener('click', function (e) {
        var t = e.target;
        var cell = t.closest ? t.closest('.cal-cell[data-ds]') : null;
        if (cell) { window.openDaySheet(cell.getAttribute('data-ds')); return; }
        var row = t.closest ? t.closest('.day-row') : null;
        if (row) { window.openDaySheet(row.getAttribute('data-ds')); return; }
        var dateCell = t.closest ? t.closest('td.date-name, td.date-col') : null;
        if (dateCell) {
          var tr = dateCell.closest('tr');
          if (tr && tr.getAttribute('data-date')) window.openDaySheet(tr.getAttribute('data-date'));
        }
      });
      cont.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var row = e.target.closest ? e.target.closest('.day-row') : null;
        if (row) { e.preventDefault(); window.openDaySheet(row.getAttribute('data-ds')); }
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && openDs) window.closeDaySheet();
    });
    if (!lsGet(LS_VIEW)) lsSet(LS_VIEW, view);
    window.schState = function () { return { view: view, filter: filter.slice(), openDs: openDs }; };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
