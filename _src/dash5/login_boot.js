/* SNBLD — вход: тема + иконки (без Font Awesome) */
(function () {
  'use strict';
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

  var KEY = 'snbld_theme';
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function sysDark() { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function apply(mode) {
    mode = mode || 'auto';
    var dark = mode === 'dark' || (mode === 'auto' && sysDark());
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
  window.setTheme = function (m) { try { localStorage.setItem(KEY, m); } catch (e) {} apply(m); };
  apply(stored() || 'dark');   // по умолчанию тёмная
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var h = function () { apply(stored() || 'dark'); };
    if (mq.addEventListener) mq.addEventListener('change', h); else if (mq.addListener) mq.addListener(h);
  }
  document.addEventListener('DOMContentLoaded', function () { apply(stored() || 'dark'); });
})();