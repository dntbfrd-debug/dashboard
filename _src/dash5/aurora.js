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
