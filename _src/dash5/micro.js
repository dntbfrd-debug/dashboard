/* =======================================================================
   Чернила: микро-приёмы (партия 20)
   — шайба переключателя вида едет за активной кнопкой
   — тени липких элементов таблицы включаются только при прокрутке
   — листы на телефоне смахиваются вниз с ручки/заголовка
   Всё без внешних библиотек, всё уважает prefers-reduced-motion.
   ======================================================================= */
(function () {
  'use strict';

  var reduce = false;
  try {
    reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { }

  /* ── 1. шайба переключателя вида ─────────────────────────────────── */
  function syncThumb() {
    var sw = document.getElementById('schViewSwitch');
    if (!sw) return;
    var btns = Array.prototype.slice.call(sw.querySelectorAll('button[data-view]'));
    if (!btns.length) return;
    var i = 0;
    for (var k = 0; k < btns.length; k++) {
      if (btns[k].classList.contains('active')) { i = k; break; }
    }
    sw.setAttribute('data-thumb', '1');
    sw.style.setProperty('--sw-i', String(i));
    btns.forEach(function (b, n) {
      b.setAttribute('aria-pressed', n === i ? 'true' : 'false');
    });
  }

  function bindThumb() {
    var sw = document.getElementById('schViewSwitch');
    if (!sw || sw.getAttribute('data-thumb-bound')) return;
    sw.setAttribute('data-thumb-bound', '1');
    /* клик по кнопке: приложение само ставит класс active, мы лишь догоняем */
    sw.addEventListener('click', function () { setTimeout(syncThumb, 0); });
    /* на случай, если вид переключили кодом (клавишей, свайпом по месяцам) */
    try {
      new MutationObserver(function () { syncThumb(); }).observe(sw, {
        subtree: true, attributes: true, attributeFilter: ['class']
      });
    } catch (e) { }
    window.addEventListener('resize', syncThumb);
    syncThumb();
  }

  /* ── 2. тени липких элементов таблицы ────────────────────────────── */
  function markScroll(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.scrollTop > 4) el.classList.add('scrolled');
    else el.classList.remove('scrolled');
    if (el.scrollLeft > 4) el.classList.add('scrolled-x');
    else el.classList.remove('scrolled-x');
  }

  function bindTableShadows() {
    if (document.documentElement.getAttribute('data-tbl-shadow')) return;
    document.documentElement.setAttribute('data-tbl-shadow', '1');
    /* scroll не всплывает — ловим на фазе перехвата */
    document.addEventListener('scroll', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('table-wrap')) markScroll(t);
    }, true);
    /* таблица появляется после переключения вида — помечаем по факту отрисовки */
    setInterval(function () {
      var wraps = document.querySelectorAll('.table-wrap');
      for (var i = 0; i < wraps.length; i++) markScroll(wraps[i]);
    }, 1200);
  }

  /* ── 3. смахивание листов вниз ───────────────────────────────────── */
  function bindSheetDrag(boxId) {
    var overlay = document.getElementById(boxId);
    if (!overlay || overlay.getAttribute('data-drag-bound')) return;
    var panel = overlay.querySelector('.modal, .ks-box, .pm-box');
    if (!panel) return;
    var handle = panel.querySelector('h3, .ks-head, .pm-head') || panel;
    overlay.setAttribute('data-drag-bound', '1');

    var startY = 0, dy = 0, active = false, id = null, t0 = 0;
    var THRESHOLD = 96;          /* на сколько пикселей смахнуть, чтобы закрыть */
    var VELOCITY = 0.6;          /* или с какой скоростью (px/ms) */

    function down(e) {
      if (e.pointerType === 'mouse') return;      /* мышью лист не смахиваем */
      if (panel.scrollHeight > panel.clientHeight + 4) {
        /* если внутри панели есть прокрутка, жест с ручки всё равно разрешаем */
      }
      active = true; id = e.pointerId; startY = e.clientY; dy = 0; t0 = Date.now();
      overlay.setAttribute('data-sheet-drag', '1');
      try { handle.setPointerCapture(id); } catch (err) { }
    }

    function move(e) {
      if (!active || e.pointerId !== id) return;
      dy = e.clientY - startY;
      if (dy < 0) dy = reduce ? 0 : dy / 3.2;     /* вверх — с сопротивлением */
      panel.style.transform = 'translateY(' + dy.toFixed(1) + 'px)';
      panel.style.opacity = String(Math.max(0.45, 1 - Math.abs(dy) / 420));
      if (dy > 0) e.preventDefault();
    }

    function up(e) {
      if (!active || e.pointerId !== id) return;
      active = false;
      var v = dy / Math.max(1, Date.now() - t0);
      /* закрываем либо по расстоянию, либо по резкому броску, но бросок требует
         минимального хода — иначе случайное дрожание пальца закрывает лист */
      var close = dy > THRESHOLD || (v > VELOCITY && dy > 44);
      overlay.removeAttribute('data-sheet-drag');
      if (close) {
        panel.style.transform = '';
        panel.style.opacity = '';
        var fn = window[boxId === 'daySheet' ? 'closeDaySheet' : 'closeSheet'];
        var closer = panel.querySelector('.ks-close, .modal-close, [aria-label="Закрыть"]');
        if (typeof fn === 'function') fn();
        else if (closer) closer.click();
        else overlay.classList.add('hidden');
      } else {
        overlay.setAttribute('data-sheet-snap', '1');
        panel.style.transform = '';
        panel.style.opacity = '';
        setTimeout(function () { overlay.removeAttribute('data-sheet-snap'); }, 300);
      }
      try { handle.releasePointerCapture(id); } catch (err) { }
      id = null;
    }

    handle.addEventListener('pointerdown', down);
    handle.addEventListener('pointermove', move, { passive: false });
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  function boot() {
    bindThumb();
    bindTableShadows();
    bindSheetDrag('daySheet');
    bindSheetDrag('ksOverlay');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  /* виды/разметка дорисовываются позже — повторяем мягко */
  setTimeout(boot, 1200);
  setTimeout(boot, 3000);
})();
