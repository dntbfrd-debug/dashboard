/* ============================================================
   polish.js — «дальше улучшения»: живые детали и жесты.

   Владелец: «больше интерактивности, больше информации, адаптивность и нативность».

   1) мини-график по дням на плитке «Выручка за месяц» — видно не только сумму,
      но и форму месяца: где пики, где пусто;
   2) свайп по месяцам на телефоне (влево/вправо) с лёгкой отдачей, если устройство умеет;
   3) горячие клавиши на большом экране: ← → месяцы, T — сегодня, / — поиск сотрудника;
   4) подсказка «свайпните» показывается один раз, потом не мешает.

   Все жесты не мешают горизонтальной прокрутке таблицы графика: свайп месяца
   срабатывает только если жест начался не на прокручиваемой вбок ленте
   (или лента уже упёрлась в свой край).
   ============================================================ */
(function () {
  'use strict';

  var RU = {
    'январь': 1, 'февраль': 2, 'март': 3, 'апрель': 4, 'май': 5, 'июнь': 6,
    'июль': 7, 'август': 8, 'сентябрь': 9, 'октябрь': 10, 'ноябрь': 11, 'декабрь': 12
  };
  function monthLabel() {
    /* в панели несколько видов, и в каждом своя подпись месяца — берём видимую */
    var all = document.querySelectorAll('.month-label');
    for (var i = 0; i < all.length; i++) if (all[i].getClientRects().length) return all[i];
    return all[0] || null;
  }
  function monthKey() {
    var el = monthLabel();
    var m = el && el.textContent.trim().match(/([А-Яа-яЁё]+)\s+(\d{4})/);
    if (!m) return null;
    var mm = RU[m[1].toLowerCase()];
    return mm ? m[2] + '-' + mm : null;
  }
  function money(v) {
    var n = Math.round(Number(v) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
  }

  /* ---------- 1. мини-график на плитке выручки ---------- */
  var sparkMonth = null;
  function kpiTile(iconId) {
    var use = document.querySelector('.kpi .kpi-label use[href="#' + iconId + '"]');
    return use ? use.closest('.kpi') : null;
  }
  function drawSpark() {
    var tile = kpiTile('i-coins');
    var key = monthKey();
    if (!tile || !key) return;
    /* месяц сменился — старый мини-график убираем, иначе он остаётся с прежними цифрами */
    var old = tile.querySelector('.kpi-sparkbox');
    if (old && key === sparkMonth) return;
    if (old) old.remove();
    var parts = key.split('-');
    api('/api/dashboard/revenue?year=' + parts[0] + '&month=' + parts[1]).then(function (rows) {
      if (!Array.isArray(rows)) return;
      if (!tile.isConnected || tile.querySelector('.kpi-spark')) return;
      var days = new Date(Number(parts[0]), Number(parts[1]), 0).getDate();
      var val = {};
      rows.forEach(function (r) { val[Number(String(r.date).slice(8, 10))] = Number(r.amount) || 0; });
      var max = 0, sum = 0, cnt = 0;
      for (var d = 1; d <= days; d++) { if (val[d] > max) max = val[d]; if (val[d] > 0) { sum += val[d]; cnt++; } }
      var w = 4, gap = 1, H = 26;
      var svg = '<svg class="kpi-spark" viewBox="0 0 ' + (days * (w + gap)) + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">';
      for (var d2 = 1; d2 <= days; d2++) {
        var v = val[d2] || 0;
        var h = max ? Math.max(1.5, (v / max) * H) : 1.5;
        var x = (d2 - 1) * (w + gap);
        svg += '<rect x="' + x + '" y="' + (H - h).toFixed(1) + '" width="' + w + '" height="' + h.toFixed(1) +
          '" rx="1" class="' + (v > 0 ? 'on' : 'off') + '"></rect>';
      }
      svg += '</svg>';
      var box = document.createElement('div');
      box.className = 'kpi-sparkbox';
      box.innerHTML = svg + '<span class="kpi-sparkcap">' + cnt + ' ' + plural(cnt, 'день', 'дня', 'дней') + ' с выручкой · среднее ' +
        money(cnt ? sum / cnt : 0) + '</span>';
      tile.appendChild(box);
      sparkMonth = key;
    }).catch(function () { });
  }
  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }

  /* ---------- 2. свайп по месяцам + отдача ---------- */
  function scrollableX(node) {
    while (node && node !== document.body) {
      var s = getComputedStyle(node);
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 4) return node;
      node = node.parentElement;
    }
    return null;
  }
  var startX = 0, startY = 0, blocked = false, moved = false;
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { blocked = true; return; }
    var t = e.touches[0];
    startX = t.clientX; startY = t.clientY; moved = false;
    blocked = !!e.target.closest('.modal-overlay,.purchase-modal,.ks-overlay,.side-col,.topbar,.bottom-nav,input,textarea');
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (blocked || e.touches.length !== 1) return;
    if (Math.abs(e.touches[0].clientX - startX) > 24) moved = true;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (blocked) return;
    var t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    var dx = t.clientX - startX, dy = t.clientY - startY;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    /* лента, которую можно листать вбок, имеет приоритет — месяц меняем только у её края */
    var sc = scrollableX(e.target);
    if (sc) {
      var atStart = sc.scrollLeft <= 2, atEnd = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 2;
      if ((dx > 0 && !atStart) || (dx < 0 && !atEnd)) return;
    }
    if (typeof window.shiftMonthView !== 'function') return;
    window.shiftMonthView(dx < 0 ? 1 : -1);
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) { } }
    hintShown();
  }, { passive: true });

  /* ---------- 3. подсказка про свайп (один раз) ---------- */
  var HINT = 'dash_swipe_hint';
  function hintShown() { try { localStorage.setItem(HINT, '1'); } catch (e) { } }
  function maybeHint() {
    if (window.innerWidth > 900) return;
    try { if (localStorage.getItem(HINT) === '1') return; } catch (e) { return; }
    var nav = document.querySelector('.month-nav');
    if (!nav || nav.querySelector('.swipe-hint')) return;
    var el = document.createElement('div');
    el.className = 'swipe-hint';
    el.innerHTML = '<span>Свайп влево-вправо — другой месяц</span>';
    nav.appendChild(el);
    setTimeout(function () { el.classList.add('gone'); setTimeout(function () { el.remove(); hintShown(); }, 400); }, 5200);
  }

  /* ---------- 4. горячие клавиши на большом экране ---------- */
  document.addEventListener('keydown', function (e) {
    if (window.innerWidth < 1024) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (document.querySelector('.modal-overlay:not(.hidden),.purchase-modal:not(.hidden),.ks-overlay:not(.hidden)')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (typeof window.shiftMonthView === 'function') {
        window.shiftMonthView(e.key === 'ArrowRight' ? 1 : -1);
        e.preventDefault();
      }
    } else if (e.key === 't' || e.key === 'T' || e.key === 'е' || e.key === 'Е') {
      if (typeof window.goToday === 'function') { window.goToday(); e.preventDefault(); }
    }
  }, false);

  /* ---------- запуск ---------- */
  var t1 = null;
  function tick() {
    var key = monthKey();
    if (key && key !== sparkMonth) drawSpark();
    maybeHint();
  }
  setTimeout(tick, 1200);
  setInterval(tick, 2500);
  window.addEventListener('resize', function () { clearTimeout(t1); t1 = setTimeout(tick, 400); });
})();
