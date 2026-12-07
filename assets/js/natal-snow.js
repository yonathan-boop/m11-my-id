/* ==========================================================================
   Methodist-11 Ultra-Light Ambient Christmas Snowfall (Body Sections)
   - Runs only when html[data-season="natal"] and !prefers-reduced-motion
   - Auto-pauses when WebGL hero (#beranda) is visible or tab hidden
   - Fixed dpr=1 canvas for minimal GPU fill cost (< 0.15ms/frame)
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  if (root.getAttribute('data-season') !== 'natal') return;

  var prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (prefersReduced) return;

  var canvas = document.createElement('canvas');
  canvas.id = 'natal-snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var width = 0;
  var height = 0;
  var flakes = [];
  var heroVisible = false;
  var rafId = 0;
  var lastNow = 0;

  function makeFlakes(count) {
    flakes = [];
    for (var i = 0; i < count; i++) {
      var r = 1.4 + Math.random() * 2.4;
      flakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: r,
        vy: 18 + Math.random() * 28,
        amp: 8 + Math.random() * 14,
        freq: 0.45 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.36 + Math.random() * 0.36,
        isStar: i % 5 === 0
      });
    }
  }

  function resize() {
    width = Math.max(320, window.innerWidth || 1024);
    height = Math.max(320, window.innerHeight || 768);
    canvas.width = width;
    canvas.height = height;
    var targetCount = width < 768 ? 18 : 32;
    if (flakes.length !== targetCount) {
      makeFlakes(targetCount);
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
    ctx.clearRect(0, 0, width, height);
  }

  function draw(now) {
    if (heroVisible || document.hidden) {
      rafId = 0;
      lastNow = 0;
      ctx.clearRect(0, 0, width, height);
      return;
    }
    rafId = requestAnimationFrame(draw);

    var dt = lastNow ? Math.min(0.05, Math.max(0.004, (now - lastNow) * 0.001)) : 0.016;
    lastNow = now;
    var t = now * 0.001;
    var isDark = root.getAttribute('data-theme') === 'dark';

    ctx.clearRect(0, 0, width, height);

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      if (f.y > height + 8) {
        f.y = -8;
        f.x = Math.random() * width;
      }
      var xPos = f.x + Math.sin(t * f.freq + f.phase) * f.amp;

      ctx.beginPath();
      ctx.arc(xPos, f.y, f.r, 0, Math.PI * 2);
      if (f.isStar) {
        ctx.fillStyle = isDark
          ? 'rgba(253, 230, 138, ' + (f.alpha * 0.85).toFixed(2) + ')'
          : 'rgba(217, 119, 6, ' + (f.alpha * 0.42).toFixed(2) + ')';
      } else {
        ctx.fillStyle = isDark
          ? 'rgba(224, 242, 254, ' + f.alpha.toFixed(2) + ')'
          : 'rgba(148, 163, 184, ' + (f.alpha * 0.48).toFixed(2) + ')';
      }
      ctx.fill();
    }
  }

  function start() {
    if (!rafId && !heroVisible && !document.hidden) {
      lastNow = 0;
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else start();
  });

  var hero = document.getElementById('beranda');
  if (hero && 'IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      heroVisible = !!(entries[0] && entries[0].isIntersecting);
      if (heroVisible) stop();
      else start();
    }, { threshold: 0.05 });
    obs.observe(hero);
  } else {
    start();
  }
})();
