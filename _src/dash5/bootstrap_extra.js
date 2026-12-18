/* ============================================================
   SNBLD Dashboard v5 — виджет «Итоги месяца» + русские даты
   ============================================================ */
(function () {
  'use strict';
  var MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  window.ruDate = function (ds) {
    if (!ds || String(ds).length < 10) return ds;
    var m = parseInt(String(ds).slice(5, 7), 10);
    return parseInt(String(ds).slice(8, 10), 10) + ' ' + (MONTHS_GEN[m - 1] || '');
  };

  function p2(n) { return String(n).padStart(2, '0'); }

  var revFetching = {};
  function ensureMonthRevenue() {
    var pre = S.year + '-' + p2(S.month);
    var have = Object.keys(S.revenues || {}).some(function (k) { return k.indexOf(pre) === 0; });
    if (have || revFetching[pre]) return;
    revFetching[pre] = true;
    api('/api/dashboard/revenue?year=' + S.year + '&month=' + S.month).then(function (rows) {
      if (Array.isArray(rows)) rows.forEach(function (r) { S.revenues[r.date] = r.amount; });
      delete revFetching[pre];
      renderMonthSummary();
    }).catch(function () { delete revFetching[pre]; });
  }

  function renderMonthSummary() {
    var box = document.getElementById('monthSummary');
    if (!box) return;
    var pre = S.year + '-' + p2(S.month);
    var total = daysIn(S.year, S.month);
    var byDay = {};
    var sum = 0, filled = 0, best = { d: 0, v: 0 };
    Object.keys(S.revenues || {}).forEach(function (k) {
      if (k.indexOf(pre) !== 0) return;
      var v = Number(S.revenues[k]) || 0;
      byDay[parseInt(k.slice(8, 10), 10)] = v;
      if (v > 0) {
        sum += v; filled++;
        if (v > best.v) best = { d: parseInt(k.slice(8, 10), 10), v: v };
      }
    });
    var shifts = (S.shifts || []).filter(function (s) { return String(s.date).indexOf(pre) === 0; }).length;

    var el;
    el = document.getElementById('msRev'); if (el) el.textContent = sum ? fmt(sum) + ' ₽' : '—';
    el = document.getElementById('msDays'); if (el) el.textContent = filled + ' / ' + total;
    el = document.getElementById('msShifts'); if (el) el.textContent = shifts;
    el = document.getElementById('msBest');
    if (el) el.textContent = best.v ? best.d + ' ' + MONTHS_SHORT[S.month - 1] : '—';

    var max = 1;
    Object.keys(byDay).forEach(function (d) { if (byDay[d] > max) max = byDay[d]; });
    var bars = '';
    for (var d = 1; d <= total; d++) {
      var val = byDay[d] || 0;
      var h = val > 0 ? Math.max(6, Math.round(val / max * 100)) : 4;
      var cls = val > 0 ? (val === max ? 'top' : 'on') : '';
      bars += '<i class="' + cls + '" style="height:' + h + '%" title="' + d + ' ' + MONTHS_SHORT[S.month - 1] + ': ' + (val ? fmt(val) + ' ₽' : 'нет данных') + '"></i>';
    }
    var ch = document.getElementById('msChart');
    if (ch) ch.innerHTML = bars;
    var f = document.getElementById('msChartFrom'); if (f) f.textContent = '1 ' + MONTHS_SHORT[S.month - 1];
    var t = document.getElementById('msChartTo'); if (t) t.textContent = total + ' ' + MONTHS_SHORT[S.month - 1];
    ensureMonthRevenue();
  }
  window.renderMonthSummary = renderMonthSummary;

  ['renderSchedule', 'renderRevenue', 'updateTodayInfo'].forEach(function (fn) {
    if (typeof window[fn] !== 'function') return;
    var orig = window[fn];
    window[fn] = function () {
      var r = orig.apply(this, arguments);
      try { renderMonthSummary(); } catch (e) {}
      return r;
    };
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderMonthSummary);
  else renderMonthSummary();
})();
/* ============================================================
   Кнопка чата в шапке + счётчик непрочитанных
   Владелец: «в самой кнопке отправки чата нет» — чат показывался
   сам по себе, а входа в него не было. Теперь вход в шапке.
   ============================================================ */
(function () {
  'use strict';
  function count() {
    var el = document.getElementById('wChatMsgs');
    return el ? parseInt(el.getAttribute('data-count') || '0', 10) : 0;
  }
  function seen() {
    try { return parseInt(localStorage.getItem('snbld_chat_seen') || '0', 10); } catch (e) { return 0; }
  }
  window.updateChatBadge = function () {
    var b = document.getElementById('chatBadge');
    if (!b) return;
    var unread = Math.max(0, count() - seen());
    b.textContent = unread > 9 ? '9+' : String(unread);
    b.classList.toggle('hidden', unread === 0);
  };
  window.openChat = function () {
    var tile = document.getElementById('chatTile');
    if (!tile) return;
    tile.dataset.forced = '1';
    tile.classList.remove('hidden');
    if (typeof window.loadChat === 'function') { try { window.loadChat(); } catch (e) {} }
    var wide = window.matchMedia('(min-width:1024px)').matches;
    setTimeout(function () {
      try { tile.scrollIntoView({ behavior: 'smooth', block: wide ? 'center' : 'start' }); }
      catch (e) { tile.scrollIntoView(); }
    }, 30);
    setTimeout(function () { var i = document.getElementById('chatInput'); if (i) i.focus(); }, 420);
    try { localStorage.setItem('snbld_chat_seen', String(count())); } catch (e) {}
    window.updateChatBadge();
  };
  var tries = 0;
  (function wait() {
    var orig = window.loadChat;
    if (typeof orig === 'function' && !orig.__sbHooked) {
      var w = function () {
        var r = orig.apply(this, arguments);
        setTimeout(window.updateChatBadge, 80);
        return r;
      };
      w.__sbHooked = true;
      window.loadChat = w;
      setTimeout(window.updateChatBadge, 250);
      return;
    }
    if (tries++ < 60) setTimeout(wait, 150);
  })();
})();

/* ============================================================
   Скрывающееся меню на ПК
   Владелец: «сделай меню скрывающимся на ПК, для чего эта левая
   меню всегда висит». Состояние помним в localStorage.
   ============================================================ */
(function () {
  'use strict';
  var KEY = 'snbld_side_hidden';
  function apply(hidden) {
    document.body.classList.toggle('side-hidden', !!hidden);
    var b = document.getElementById('sideToggle');
    if (b) b.setAttribute('aria-expanded', hidden ? 'false' : 'true');
  }
  window.toggleSide = function () {
    var hidden = !document.body.classList.contains('side-hidden');
    try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch (e) {}
    apply(hidden);
  };
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  function init() { apply(saved === '1'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ============================================================
   Нативность: Esc закрывает окно, Enter сохраняет сумму,
   переключение видов — через нативный кроссфейд (где поддержан),
   и «щелчок» нажатия для тач-устройств.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Esc закрывает верхнее открытое окно ---------- */
  var closers = [
    ['revModal', 'closeRevModal'],
    ['purchaseModal', 'closePurchase'],
    ['arrivalModal', 'closeArrival'],
    ['revisionModal', 'closeRevision'],
    ['pwModal', 'closePwModal'],
    ['daySheet', 'closeDaySheet']
  ];
  function topOpen() {
    for (var i = closers.length - 1; i >= 0; i--) {
      var el = document.getElementById(closers[i][0]);
      if (el && !el.classList.contains('hidden') && el.getClientRects().length) return closers[i];
    }
    return null;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var c = topOpen();
      if (c && typeof window[c[1]] === 'function') { e.preventDefault(); window[c[1]](); }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      var open = topOpen();
      if (!open) return;
      if (open[0] === 'revModal') { e.preventDefault(); if (typeof saveRevenue === 'function') saveRevenue(); }
      var t = e.target;
      if (t && t.tagName === 'TEXTAREA') return;   /* в списке закупа Enter = новая строка */
    }
  });

  /* ---------- переключение видов с нативным кроссфейдом ---------- */
  function once() {
    if (window.switchTab && !window.switchTab.__snbWrapped) {
      var orig = window.switchTab;
      var wrapped = function (tab) {
        var el = document.querySelector('.view:not(.hidden)');
        var prevTop = el ? Math.max(el.scrollTop, 0) : 0;
        var run = function () { return orig.apply(this, arguments); };
        if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          try { return document.startViewTransition(run.bind(null, tab)); } catch (err) { return orig(tab); }
        }
        return orig(tab);
      };
      wrapped.__snbWrapped = true;
      window.switchTab = wrapped;
      return true;
    }
    /* «щелчок» нажатия: короткая вибрация, если устройство умеет */
    return false;
  }
  var tries = 0;
  (function wait() { if (!once() && tries++ < 80) setTimeout(wait, 120); })();

  /* мягкая тактильная отдача на кнопках (только если разрешено системой) */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.btn,.pm-action,.btn-save,.icon-btn,.bottom-nav button');
    if (t && navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
  }, { passive: true });
})();

/* ============================================================
   «Кто на смене» в виджете погоды: при 10+ людях ряд имён
   растягивал блок и выдавливал температуру (замер: .w-left
   схлопывался в 0 px). Показываем первые 3 и «+N», полный
   список — в подсказке.

   ВАЖНО: trim() меняет DOM, поэтому наблюдатель обязан быть
   защищён флагом — иначе мутация вызывает наблюдателя, тот снова
   мутирует, и страница встаёт в бесконечный цикл (проверено:
   браузер переставал отвечать на CDP).
   ============================================================ */
(function () {
  'use strict';
  var MAX = 3, busy = false;
  function trim(el) {
    if (busy) return;                 /* защита от рекурсии наблюдателя */
    busy = true;
    try {
      var names = Array.prototype.slice.call(el.querySelectorAll(':scope > span'))
        .filter(function (k) { return !k.classList.contains('ww-more'); });
      if (!names.length) return;
      var avail = el.clientWidth;
      if (avail < 40) return;         /* виджет скрыт — не измеряем */

      /* 1. измеряем имена, показав их все */
      var widths = names.map(function (k) { k.style.display = ''; return k.getBoundingClientRect().width; });
      var GAP = 6, CHIP = 32;
      var full = widths.reduce(function (a, b) { return a + b; }, 0) + GAP * (widths.length - 1);

      /* 2. сколько имён влезает. Было жёстко «первые 3» — при узком виджете ряд
         выходил за левый край, и первый сотрудник обрезался (overflow:hidden
         режет левый край у ряда, выровненного вправо). Теперь по факту ширины. */
      var show, hidden;
      if (full > avail) {
        show = 0;
        for (var n = Math.min(MAX, widths.length - 1); n >= 1; n--) {
          var w = 0;
          for (var i = 0; i < n; i++) w += widths[i] + GAP;
          if (w + CHIP <= avail) { show = n; break; }
        }
        if (show === 0) show = 1;      /* совсем узко: один сотрудник, обрезку гасит CSS */
      } else {
        show = Math.min(MAX, widths.length);
      }
      hidden = names.length - show;
      var text = '+' + hidden;
      var title = names.map(function (k) {
        var last = k.querySelector('span:last-child') || k;   /* инициал + имя: берём имя */
        return last.textContent.trim();
      }).join(', ');

      /* 3. применяем, не трогая DOM без нужды: лишняя мутация заводит наблюдателя */
      names.forEach(function (k, i) {
        var want = i < show ? '' : 'none';
        if (k.style.display !== want) k.style.display = want;
      });
      var more = el.querySelector('.ww-more');
      if (!hidden) {
        if (more) more.remove();
      } else if (!more) {
        more = document.createElement('span');
        more.className = 'ww-more';
        more.textContent = text;
        more.title = title;
        el.appendChild(more);
      } else if (more.textContent !== text || more.title !== title) {
        more.textContent = text;
        more.title = title;
      }
    } finally { busy = false; }
  }
  function start() {
    var el = document.getElementById('wWorkers');
    if (!el || el.__wwHooked) return !!el;
    el.__wwHooked = true;
    new MutationObserver(function () { trim(el); }).observe(el, { childList: true });
    /* пересчёт нужен не только на смену DOM: от ширины экрана, от подгрузки
       шрифта и от часового обновления виджета зависит, сколько имён влезает */
    window.addEventListener('resize', function () { trim(el); }, { passive: true });
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () { trim(el); });
    }
    setInterval(function () { trim(el); }, 10000);
    trim(el);
    return true;
  }
  var tries = 0;
  (function wait() { if (!start() && tries++ < 80) setTimeout(wait, 150); })();
})();


/* ============================================================
   Визуальный слой, часть 2 (владелец: «сама продолжай улучшения визуала»)
   1) живой фон-аврора   2) полоса загрузки   3) живые числа
   4) автопрокрутка чата к свежему сообщению
   ============================================================ */
(function () {
  'use strict';

  /* --- 1. фон-аврора: три медленных пятна, только transform --- */
  function aurora() {
    if (document.querySelector('.bg-aurora')) return;
    var d = document.createElement('div');
    d.className = 'bg-aurora';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(d);
  }

  /* --- 2. полоса загрузки: показываем, если запрос дольше 180 мс --- */
  function bar() {
    var host = document.createElement('div');
    host.className = 'snb-progress';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = '<i></i>';
    document.body.appendChild(host);
    var inflight = 0, timer = null;
    function start() {
      inflight++;
      if (timer) return;
      timer = setTimeout(function () {
        timer = null;
        if (inflight > 0) host.classList.add('on');
      }, 180);
    }
    function done() {
      inflight = Math.max(0, inflight - 1);
      if (inflight === 0) {
        if (timer) { clearTimeout(timer); timer = null; }
        host.classList.remove('on');
      }
    }
    var orig = window.api;
    if (typeof orig !== 'function') return;
    window.api = function () {
      var p;
      try { p = orig.apply(this, arguments); } catch (e) { return p; }
      if (p && typeof p.then === 'function') {
        start();
        return p.then(function (r) { done(); return r; }, function (e) { done(); throw e; });
      }
      return p;
    };
  }

  /* --- 3. живые числа: значение меняется — оно «докручивается» --- */
  function digits(txt) {
    var m = String(txt).match(/-?[\d\u00a0 ]*(?:\d[.,]?\d*)/);
    return m ? m[0] : null;
  }
  function fmt(num, like) {
    var tail = (String(like).split(/[.,]/)[1] || '').replace(/\D/g, '');
    var dec = Math.min(2, tail.length);
    var s = Math.abs(num).toFixed(dec).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (num < 0 ? '-' : '') + s.join('.');
  }
  function applyNumbers() {
    var list = document.querySelectorAll('.kpi-value,.w-temp b,.stat-value,.dash-value');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.dataset.snbBusy === '1') continue;
      var now = el.textContent.trim();
      var was = el.dataset.snbWas;
      if (was === now) continue;
      el.dataset.snbWas = now;
      if (was === undefined || el.getClientRects().length === 0) continue;
      var a = parseFloat(String(digits(was)).replace(/[\s\u00a0]/g, '').replace(',', '.'));
      var b = parseFloat(String(digits(now)).replace(/[\s\u00a0]/g, '').replace(',', '.'));
      if (!isFinite(a) || !isFinite(b) || a === b) continue;
      (function (node, from, to, like) {
        var t0 = performance.now(), ms = 620;
        node.dataset.snbBusy = '1';
        node.textContent = like.replace(digits(like), fmt(from, digits(like)));
        function step(now) {
          var k = Math.min(1, (now - t0) / ms);
          var e = 1 - Math.pow(1 - k, 3);
          node.textContent = like.replace(digits(like), fmt(from + (to - from) * e, digits(like)));
          if (k < 1) requestAnimationFrame(step);
          else { node.textContent = like; node.dataset.snbBusy = '0'; }
        }
        requestAnimationFrame(step);
      })(el, a, b, now);
    }
  }
  var origRefresh = window.refreshAll;
  if (typeof origRefresh === 'function') {
    window.refreshAll = function () {
      var r = origRefresh.apply(this, arguments);
      [700, 1500].forEach(function (d) { setTimeout(applyNumbers, d); });
      return r;
    };
  }

  /* --- 4. чат: свежее сообщение всегда видно --- */
  var origChat = window.loadChat;
  if (typeof origChat === 'function') {
    window.loadChat = function () {
      var r = origChat.apply(this, arguments);
      setTimeout(function () {
        var box = document.querySelector('.w-chat-msgs');
        if (box && box.getClientRects().length) box.scrollTop = box.scrollHeight;
      }, 240);
      return r;
    };
  }

  function boot() { aurora(); bar(); setTimeout(applyNumbers, 1200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();


/* ============================================================
   Нативность ввода (владелец: «нативность!»).
   Родная клавиатура под содержимое поля, курсор сразу в поле суммы,
   удобная клавиша «готово» на телефоне.
   ============================================================ */
(function () {
  'use strict';
  function nativeInputs() {
    var text = document.querySelectorAll('#pmText,#amText');
    for (var i = 0; i < text.length; i++) {
      var t = text[i];
      t.setAttribute('autocapitalize', 'sentences');
      t.setAttribute('enterkeyhint', 'done');
      t.setAttribute('autocorrect', 'on');
    }
    var amount = document.getElementById('revAmount');
    if (amount) { amount.setAttribute('enterkeyhint', 'done'); amount.setAttribute('inputmode', 'decimal'); }
  }
  nativeInputs();

  /* окно выручки: сразу ставим курсор в сумму и выделяем — как в родном приложении */
  var orig = window.openRevModal;
  if (typeof orig === 'function') {
    window.openRevModal = function () {
      var r = orig.apply(this, arguments);
      setTimeout(function () {
        var a = document.getElementById('revAmount');
        if (a && a.getClientRects().length) {
          try { a.focus({ preventScroll: true }); a.select(); } catch (e) { a.focus(); }
        }
      }, 260);
      return r;
    };
  }

  /* окна закупа/прихода: курсор в текстовое поле, чтобы не искать его пальцем */
  ['editPurchaseDay', 'editArrivalDay'].forEach(function (name) {
    var fn = window[name];
    if (typeof fn !== 'function') return;
    window[name] = function () {
      var r = fn.apply(this, arguments);
      setTimeout(function () {
        var id = name === 'editPurchaseDay' ? 'pmText' : 'amText';
        var t = document.getElementById(id);
        if (t && t.getClientRects().length) { try { t.focus({ preventScroll: true }); } catch (e) {} }
      }, 260);
      return r;
    };
  });
})();

/* ---------- сворачивание длинного списка сотрудников ---------- */
(function () {
  var KEY = 'dash_mgmt_collapsed';
  function setup() {
    var m = document.querySelector('.mgmt');
    if (!m || m.getAttribute('data-mgmt')) return;
    var list = m.children[m.children.length - 1];
    var title = m.querySelector('.mgmt-title');
    if (!list || !title || list.children.length < 6) return;
    list.classList.add('mgmt-list');
    m.setAttribute('data-mgmt', '1');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mgmt-toggle';
    btn.innerHTML = '<span class="t">Свернуть список</span>';
    title.appendChild(btn);
    function paint() {
      var col = localStorage.getItem(KEY) === '1';
      m.classList.toggle('mgmt-collapsed', col);
      btn.querySelector('.t').textContent = col ? 'Показать всех (' + list.children.length + ')' : 'Свернуть список';
      btn.setAttribute('aria-expanded', col ? 'false' : 'true');
    }
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      localStorage.setItem(KEY, localStorage.getItem(KEY) === '1' ? '0' : '1');
      paint();
    });
    paint();
  }
  setup();
  setInterval(function () { if (!document.querySelector('.mgmt[data-mgmt]')) setup(); }, 3000);
})();
