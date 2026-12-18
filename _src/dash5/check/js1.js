/* ============================================================
   SNBLD Dashboard v5 — bootstrap (тема, навигация, KPI, меню).
   Классический скрипт: видит глобальные S / activeTab / функции.
   Ничего в основном скрипте не переопределяет необратимо:
   обёртки вызывают оригинал и лишь дополняют UI.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- иконки (без Font Awesome) ---------- */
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

  /* ---------- отрисовка после кадра (rAF пауза в фоне ломала вид) ---------- */
  window.afterPaint = function (fn) {
    var done = false;
    var run = function () { if (done) return; done = true; fn(); };
    try { requestAnimationFrame(run); } catch (e) {}
    setTimeout(run, 250);
  };

  /* ---------- тема ---------- */
  var THEME_KEY = 'snbld_theme';
  function storedTheme() { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
  function systemDark() { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function applyTheme(mode) {
    mode = mode || 'auto';
    var dark = mode === 'dark' || (mode === 'auto' && systemDark());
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
  window.setTheme = function (mode) {
    try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
    applyTheme(mode);
  };
  applyTheme(storedTheme() || 'dark');   // по умолчанию тёмная (просьба владельца)
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onSys = function () { applyTheme(storedTheme() || 'dark'); };
    if (mq.addEventListener) mq.addEventListener('change', onSys);
    else if (mq.addListener) mq.addListener(onSys);
  }

  /* ---------- синхронизация навигации ---------- */
  var TABS = ['schedule', 'revenue', 'purchase', 'arrivals', 'revision'];
  function bnId(t) { return 'bn' + t.charAt(0).toUpperCase() + t.slice(1); }
  function syncNav(tab) {
    document.querySelectorAll('.side-item').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    TABS.forEach(function (k) {
      var b = document.getElementById(bnId(k));
      if (b) {
        b.classList.toggle('active', k === tab);
        b.setAttribute('aria-selected', k === tab ? 'true' : 'false');
      }
    });
    ['fabSchedule', 'fabRevenue', 'fabPurchase', 'fabArrivals', 'fabRevision'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.classList.toggle('active', id.toLowerCase().indexOf(tab) > -1);
    });
    if (tab === 'revenue') updateRevMonthLabel();
  }
  window.syncNav = syncNav;

  if (typeof window.switchTab === 'function') {
    var _switchTab = window.switchTab;
    window.switchTab = function (t) {
      var r = _switchTab.apply(this, arguments);
      syncNav(t);
      return r;
    };
  }

  /* ---------- подзаголовок топбара ---------- */
  var MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var WEEKDAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  function pad2(n) { return String(n).padStart(2, '0'); }
  function updateSub() {
    var n = new Date(), el = document.getElementById('pageSub');
    if (el) el.textContent = WEEKDAYS[n.getDay()] + ', ' + n.getDate() + ' ' + MONTHS_GEN[n.getMonth()];
  }
  updateSub();

  /* ---------- выручка: месяц + KPI ---------- */
  function updateRevMonthLabel() {
    var el = document.getElementById('revenueMonthLabel');
    if (el && typeof mn === 'function') el.textContent = mn(S.month) + ' ' + S.year;
  }
  window.updateRevMonthLabel = updateRevMonthLabel;
  window.shiftMonthView = function (d) {
    changeMonth(d);
    updateRevMonthLabel();
    if (activeTab === 'revenue') loadRevenue();
  };
  window.revenueToday = function () {
    var n = new Date();
    S.year = n.getFullYear(); S.month = n.getMonth() + 1;
    loadSchedule();
    updateRevMonthLabel();
    loadRevenue();
  };

  function monthRevenue() {
    var pre = S.year + '-' + pad2(S.month), arr = [];
    Object.keys(S.revenues || {}).forEach(function (k) {
      if (k.indexOf(pre) === 0) { var v = Number(S.revenues[k]) || 0; if (v > 0) arr.push({ d: k, v: v }); }
    });
    return arr;
  }
  function updateRevKpis() {
    var arr = monthRevenue();
    var total = arr.reduce(function (a, x) { return a + x.v; }, 0);
    var days = arr.length;
    var avg = days ? total / days : 0;
    var best = arr.reduce(function (a, x) { return x.v > a.v ? x : a; }, { v: 0, d: '' });

    var el;
    el = document.getElementById('kpiRev'); if (el) el.textContent = total ? fmt(total) + ' ₽' : '—';
    el = document.getElementById('kpiRevHint');
    if (el) el.textContent = days ? 'по ' + days + ' дн. с выручкой' : 'выручка не заполнена';
    el = document.getElementById('kpiDays');
    if (el) el.textContent = days + ' / ' + daysIn(S.year, S.month);
    el = document.getElementById('kpiDaysHint');
    if (el) el.textContent = days >= daysIn(S.year, S.month) ? 'месяц заполнен' : 'осталось ' + (daysIn(S.year, S.month) - days);
    el = document.getElementById('kpiAvg'); if (el) el.textContent = avg ? fmt(avg) + ' ₽' : '—';
    el = document.getElementById('kpiBest');
    if (el) el.textContent = best.v ? fmt(best.v) + ' ₽' : '—';
    el = document.getElementById('kpiBestHint');
    if (el && best.d) {
      var dd = parseInt(best.d.slice(-2), 10);
      el.textContent = dd + ' ' + MONTHS_GEN[S.month - 1] + (avg ? ' · +' + Math.round((best.v / avg - 1) * 100) + '% к среднему' : '');
    }
  }
  if (typeof window.renderRevenue === 'function') {
    var _renderRevenue = window.renderRevenue;
    window.renderRevenue = function () {
      var r = _renderRevenue.apply(this, arguments);
      try { updateRevKpis(); } catch (e) {}
      return r;
    };
  }

  /* ---------- чипы над графиком ---------- */
  function updateSchChips() {
    var box = document.getElementById('schChips');
    if (!box) return;
    var pre = S.year + '-' + pad2(S.month);
    var full = 0, half = 0, mShift = 0;
    (S.shifts || []).forEach(function (s) {
      if (String(s.date).indexOf(pre) !== 0) return;
      mShift++;
      if (s.shift_type === 'full') full++;
      else if (s.shift_type === 'half') half++;
    });
    var n = new Date();
    var today = n.getFullYear() + '-' + pad2(n.getMonth() + 1) + '-' + pad2(n.getDate());
    var todayFull = (S.shifts || []).filter(function (s) { return s.date === today && s.shift_type === 'full'; }).length;
    var todayHalf = (S.shifts || []).filter(function (s) { return s.date === today && s.shift_type === 'half'; }).length;
    function plural(n, forms) {
      var a = Math.abs(n) % 100, b = a % 10;
      if (a > 10 && a < 20) return forms[2];
      if (b > 1 && b < 5) return forms[1];
      if (b === 1) return forms[0];
      return forms[2];
    }
    var empN = (S.employees || []).length;
    var shiftsN = full + half;
    box.innerHTML =
      '<span class="chip"><span class="sq sq-full"></span> Полных смен: <b>' + full + '</b></span>' +
      '<span class="chip"><span class="sq sq-half"></span> Полдня: <b>' + half + '</b></span>' +
      '<span class="chip">Всего смен в месяце: <b>' + shiftsN + '</b></span>' +
      '<span class="chip"><b>' + empN + '</b> ' + plural(empN, ['сотрудник', 'сотрудника', 'сотрудников']) + '</span>' +
      '<span class="chip"><span class="dot active"></span> Сегодня на смене: <b>' + (todayFull + todayHalf) + '</b></span>';
  }
  if (typeof window.renderSchedule === 'function') {
    var _renderSchedule = window.renderSchedule;
    window.renderSchedule = function () {
      var r = _renderSchedule.apply(this, arguments);
      try { updateSchChips(); } catch (e) {}
      return r;
    };
  }
  if (typeof window.renderEmpList === 'function') {
    var _renderEmpList = window.renderEmpList;
    window.renderEmpList = function () {
      var r = _renderEmpList.apply(this, arguments);
      try { mirrorIdentity(); } catch (e) {}
      return r;
    };
  }

  /* ---------- аватары/имя: зеркалим в сайдбар и меню ---------- */
  function mirrorIdentity() {
    var src = document.getElementById('selfAva');
    if (src) {
      ['sideAva', 'menuAva'].forEach(function (id) {
        var e = document.getElementById(id);
        if (e) e.innerHTML = src.innerHTML;
      });
    }
    var nm = document.getElementById('userInfo');
    var val = (nm && nm.textContent) || S.user || '—';
    ['sideName', 'menuName'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e) e.textContent = val;
    });
    syncAvatarItem();
  }
  /* у аккаунта без карточки сотрудника (например admin) аватар некуда сохранять —
     пункт «Сменить аватар» прячем, чтобы он не выдавал ошибку */
  function syncAvatarItem() {
    var inp = document.querySelector('#userMenu input[type=file]');
    if (!inp) return;
    var row = inp.closest('.pop-item');
    if (!row) return;
    var can = !!(S && S.myEmpId);
    row.classList.toggle('hidden', !can);
  }
  if (typeof window.updateSelfAvatar === 'function') {
    var _updateSelfAvatar = window.updateSelfAvatar;
    window.updateSelfAvatar = function () {
      var r = _updateSelfAvatar.apply(this, arguments);
      mirrorIdentity();
      return r;
    };
  }

  /* ---------- меню профиля ---------- */
  /* меню профиля живёт в <body>: внутри шапки (backdrop-filter) position:fixed
     считается от шапки, а не от окна — из-за этого меню «улетало» в другой угол */
  (function relocateUserMenu() {
    var m = document.getElementById('userMenu');
    if (m && m.parentNode !== document.body) document.body.appendChild(m);
  })();
  window.toggleUserMenu = function (ev) {
    if (ev) ev.stopPropagation();
    var m = document.getElementById('userMenu'), chip = document.getElementById('userChip');
    if (!m) return;
    var open = m.classList.contains('hidden');
    mirrorIdentity();
    m.classList.toggle('hidden', !open);
    if (open) anchorUserMenu(ev && ev.currentTarget ? ev.currentTarget : chip);
    else clearAnchor(m);
    if (chip) chip.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  /* меню открывается там, где на него нажали: из сайдбара — над кнопкой,
     из чипа в шапке — под чипом */
  var menuAnchorBtn = null;
  function clearAnchor(m) {
    m = m || document.getElementById('userMenu');
    if (!m) return;
    m.style.position = ''; m.style.left = ''; m.style.right = ''; m.style.top = ''; m.style.bottom = '';
    m.style.width = ''; m.style.maxWidth = '';
  }
  function uiZoom() {
    /* масштаб интерфейса (scale.js держит его в zoom на <html>): координаты
       getBoundingClientRect даны в экранных пикселях, а стили меню — в CSS-пикселях
       внутри зумленного контекста. Без поправки меню улетало на треть экрана. */
    var z = parseFloat(document.documentElement.style.zoom);
    return isFinite(z) && z > 0 ? z : 1;
  }
  function anchorUserMenu(btn) {
    var m = document.getElementById('userMenu');
    if (!m || !btn || !btn.getBoundingClientRect) { clearAnchor(m); return; }
    menuAnchorBtn = btn;
    var Z = uiZoom();
    var brect = btn.getBoundingClientRect();
    var r = { left: brect.left / Z, right: brect.right / Z, top: brect.top / Z, bottom: brect.bottom / Z, width: brect.width / Z, height: brect.height / Z };
    var W = window.innerWidth / Z, H = window.innerHeight / Z;
    m.style.width = '';
    m.style.maxWidth = Math.max(200, W - 16) + 'px';   // на телефоне меню не шире экрана
    var w = m.offsetWidth || 236, h = m.offsetHeight || 240;
    var left = Math.round(r.left);
    var top = (btn.id === 'userChip')
      ? Math.round(r.bottom + 8)                     // из чипа — под ним
      : Math.round(r.top - h - 8);                   // из сайдбара — над кнопкой
    left = Math.max(8, Math.min(left, W - w - 8));    // не вылезаем за края окна
    top = Math.max(8, Math.min(top, H - h - 8));
    m.style.position = 'fixed';
    m.style.right = 'auto'; m.style.bottom = 'auto';
    m.style.left = left + 'px';
    m.style.top = top + 'px';
  }
  window.addEventListener('resize', function () {
    var m = document.getElementById('userMenu');
    if (m && !m.classList.contains('hidden') && menuAnchorBtn) anchorUserMenu(menuAnchorBtn);
  });
  function closeUserMenu() {
    var m = document.getElementById('userMenu'), chip = document.getElementById('userChip');
    if (m) m.classList.add('hidden');
    if (m) clearAnchor(m);
    if (chip) chip.setAttribute('aria-expanded', 'false');
  }
  window.menuAct = function (a) {
    closeUserMenu();
    if (a === 'refresh') refreshAll();
    else if (a === 'pw') openPwModal();
    else if (a === 'out') doLogout();
  };
  document.addEventListener('click', function (e) {
    var m = document.getElementById('userMenu');
    if (!m || m.classList.contains('hidden')) return;
    var chip = document.getElementById('userChip');
    if (!m.contains(e.target) && !(chip && chip.contains(e.target))) closeUserMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeUserMenu();
    ['revModal', 'purchaseModal', 'arrivalModal', 'revisionModal', 'pwModal'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) {
        if (id === 'revModal' && typeof closeRevModal === 'function') closeRevModal();
        else if (id === 'purchaseModal' && typeof closePurchase === 'function') closePurchase();
        else if (id === 'arrivalModal' && typeof closeArrival === 'function') closeArrival();
        else if (id === 'revisionModal' && typeof closeRevision === 'function') closeRevision();
        else if (id === 'pwModal' && typeof closePwModal === 'function') closePwModal();
      }
    });
  });

  /* ---------- шторка: потянуть вниз, чтобы закрыть ---------- */
  function sheetDrag(el, closer) {
    var startY = null, cur = 0;
    el.addEventListener('touchstart', function (e) {
      var t = e.touches[0];
      var r = el.getBoundingClientRect();
      if (t.clientY - r.top > 44) return;      /* только за «ручку» */
      if (el.scrollTop > 2) return;
      startY = t.clientY; cur = 0;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (startY === null) return;
      cur = e.touches[0].clientY - startY;
      if (cur > 0) el.style.transform = 'translateY(' + cur + 'px)';
    }, { passive: true });
    el.addEventListener('touchend', function () {
      if (startY === null) return;
      el.style.transform = '';
      if (cur > 110 && typeof closer === 'function') closer();
      startY = null; cur = 0;
    });
  }
  function hookSheets() {
    var map = { revModal: 'closeRevModal', purchaseModal: 'closePurchase', arrivalModal: 'closeArrival', revisionModal: 'closeRevision', pwModal: 'closePwModal' };
    Object.keys(map).forEach(function (id) {
      var wrap = document.getElementById(id);
      if (!wrap) return;
      var box = wrap.querySelector('.pm-box') || wrap.querySelector('.modal');
      if (!box) return;
      sheetDrag(box, window[map[id]]);
    });
  }

  /* ---------- инициализация ---------- */
  function boot() {
    hookSheets();
    updateRevMonthLabel();
    updateSub();
    var t = (location.hash || '#schedule').replace('#', '');
    syncNav(TABS.indexOf(t) > -1 ? t : 'schedule');
    mirrorIdentity();
    if (typeof updateSelfAvatar === 'function') { try { updateSelfAvatar(); } catch (e) {} }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', function () {
    var t = (location.hash || '').replace('#', '');
    if (TABS.indexOf(t) > -1) syncNav(t);
  });
})();