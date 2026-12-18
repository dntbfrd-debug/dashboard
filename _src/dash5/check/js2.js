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
