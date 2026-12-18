/* ============================================================
   SNBLD Dashboard v5 — анимации «как в живых дашбордах»
   Вход элементов с задержкой по очереди, набегающие числа KPI,
   плавная смена раздела, пульс «сегодня», мерцание загрузки.
   Всё уважает prefers-reduced-motion.
   ============================================================ */
(function () {
  'use strict';

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function after(fn) {
    requestAnimationFrame(function () { setTimeout(fn, 0); });
  }

  /* ---------- 1. вход: элементы поднимаются по очереди ---------- */
  function stagger(sel, step, limit) {
    if (reduce) return;
    var els = document.querySelectorAll(sel);
    var max = limit || 24;
    for (var i = 0; i < els.length && i < 14; i++) {   // длинная очередь = «плитки мигают»
      var e = els[i];
      if (e.dataset.anim === '1') continue;
      e.dataset.anim = '1';
      e.style.setProperty('--anim-i', String(i));
      e.classList.add('anim-in');
    }
  }

  /* ---------- 2. числа «набегают» от нуля ---------- */
  function fmtLike(v, dec) {
    var s = dec ? v.toFixed(dec) : String(Math.round(v));
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');   // как в приложении: неразрывный пробел
    return parts.join(',');
  }

  function countUp(el, ms) {
    if (!el || reduce) return;
    if (el.children && el.children.length) return;          // только листовые значения, не контейнеры!
    if (el.dataset.counting === '1') return;                // вторая анимация поверх первой = порча текста
    var raw = el.textContent;
    if (!raw) return;
    // анимируем только «число + короткий суффикс» (1 527 869 ₽, 12 %, 4 дн.),
    // дроби вида «0 / 30» не трогаем — иначе можно испортить текст
    if (!/^[\d\s\u00a0]{1,15}(?:[.,]\d{1,3})?\s*[^\d\s]{0,3}$/.test(raw.trim())) return;
    if (el.dataset.lastVal === raw) return;                 // значение не менялось — не дёргаем
    var clean = raw.replace(/\s|\u00a0/g, '').replace(',', '.');
    var num = parseFloat(clean.replace(/[^\d.\-]/g, ''));
    if (!isFinite(num) || num <= 0) return;
    // тысячи отделяются неразрывным пробелом; пробел перед '₽' сохраняем
    var suffix = raw.replace(/^[\d\u00a0.,\-]+/, '');
    var m = raw.match(/[.,](\d+)/);
    var dec = m ? m[1].length : 0;
    var t0 = performance.now();
    var dur = ms || 560;
    el.dataset.counting = '1';
    el.dataset.lastVal = raw;
    function tick(now) {
      // если значение успело обновиться извне (перерисовался раздел) — не мешаем
      if (el.dataset.mine && el.textContent !== el.dataset.mine) {
        delete el.dataset.counting; delete el.dataset.mine; return;
      }
      var p = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtLike(num * eased, dec) + suffix;
      el.dataset.mine = el.textContent;
      if (p < 1) requestAnimationFrame(tick);
      else { el.textContent = raw; delete el.dataset.counting; delete el.dataset.mine; }
    }
    requestAnimationFrame(tick);
  }

  function hardUpdate(id) {
    var host = document.getElementById(id);
    if (!host) return;
    var v = host.querySelector('.kpi-value');
    if (!v && host.classList && host.classList.contains('kpi-value')) v = host;  // значение — сам элемент
    if (!v) v = host;
    countUp(v, 680);
  }

  /* 3. график: волна по ячейкам смены + рост полосок загрузки дня
        (владелец: «ты так и не изменила анимации, в графике такая же») */
  function scheduleAnim() {
    var c = document.getElementById('scheduleContainer');
    if (!c) return;
    var cells = c.querySelectorAll('td.emp-cell');
    for (var i = 0; i < cells.length; i++) {
      var e = cells[i];
      if (e.dataset.anim === '1') continue;
      e.dataset.anim = '1';
      e.style.setProperty('--anim-i', i % 18);          // волна «слева направо по дням»
      e.classList.add('cell-in');
    }
    var bars = c.querySelectorAll('.cc-bar i, .cc-bar span, .day-row .cc-bar i');
    for (var j = 0; j < bars.length && j < 60; j++) {
      bars[j].style.setProperty('--anim-i', j % 12);
      bars[j].classList.add('bar-grow');
    }
    // клетки календаря анимирует общий стаггер (.anim-in) — второй класс на них не вешаем
  }

  function refreshAnim() {
    after(function () {
      stagger('.kpi-row .kpi', 45);
      stagger('.rev-day', 11, 20);
      stagger('#revisionGrid .pday, #viewPurchase .pday, #viewArrivals .pday', 11, 20);
      stagger('.cal-cell[data-ds]', 9, 26);
      stagger('.day-row', 13, 18);
      stagger('.salary-card, .side-widget', 60, 8);
      scheduleAnim();                       // волна по ячейкам графика + рост полосок
      ['kpiRev', 'kpiDays', 'kpiAvg', 'kpiBest'].forEach(hardUpdate);
    });
  }

  /* ---------- 3. смена раздела: новый экран мягко въезжает ---------- */
  function viewEnter(viewId) {
    if (reduce) return;
    var v = document.getElementById(viewId);
    if (!v || v.classList.contains('hidden')) return;
    v.classList.remove('view-enter');
    void v.offsetWidth;                    // перезапуск анимации
    v.classList.add('view-enter');
    setTimeout(function () { v.classList.remove('view-enter'); }, 420);
  }

  /* ---------- 4. навешиваемся на рендер и переключение ---------- */
  var hooked = {};

  function hook(name, cb) {
    if (hooked[name] || typeof window[name] !== 'function') return false;
    hooked[name] = true;
    var orig = window[name];
    window[name] = function () {
      var r = orig.apply(this, arguments);
      try { cb.apply(this, arguments); } catch (e) {}
      return r;
    };
    return true;
  }

  var tries = 0;
  (function wait() {
    var okRender = hook('renderSchedule', refreshAnim);
    var okTab = hook('switchTab', function (tab) {
      var map = { schedule: 'viewSchedule', revenue: 'viewRevenue', purchase: 'viewPurchase', arrivals: 'viewArrivals', revision: 'viewRevision' };
      var id = map[tab] || ('view' + String(tab || '').charAt(0).toUpperCase() + String(tab || '').slice(1));
      setTimeout(function () { viewEnter(id); }, 30);
      refreshAnim();
    });
    var okView = hook('setSchView', function () {
      var c = document.getElementById('scheduleContainer');
      if (c && !reduce) { c.classList.remove('anim-view'); void c.offsetWidth; c.classList.add('anim-view'); }
      refreshAnim();
    });
    if (okRender || tries++ > 40) { refreshAnim(); return; }
    setTimeout(wait, 120);
  })();

  /* ---------- 5. после загрузки данных тоже поиграть числами ---------- */
  window.addEventListener('load', function () { setTimeout(refreshAnim, 350); });
})();
