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
