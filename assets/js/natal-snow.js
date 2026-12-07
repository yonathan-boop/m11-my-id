/* ==========================================================================
   Methodist-11 Ultra-Light Subpixel Christmas Snowfall (Body Sections)
   - Pre-rendered 28x28 sprites drawn via ctx.drawImage for GPU bilinear
     subpixel interpolation at 60 / 120 / 144 / 240 Hz (zero integer stepping)
   - Auto-pauses when WebGL hero (#beranda) is visible or tab hidden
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

  function makeSprite(innerRgba, outerRgba, crystal) {
    var s = 28;
    var c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    var g = c.getContext('2d');
    var mid = s / 2;

    var grad = g.createRadialGradient(mid, mid, 1, mid, mid, mid);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, outerRgba);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);

    if (crystal) {
      g.save();
      g.translate(mid, mid);
      g.strokeStyle = innerRgba;
      g.lineCap = 'round';
      g.lineWidth = 1.2;
      for (var k = 0; k < 6; k++) {
        g.save();
        g.rotate((k * Math.PI) / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -9);
        g.moveTo(0, -4.5);
        g.lineTo(-2.5, -6.8);
        g.moveTo(0, -4.5);
        g.lineTo(2.5, -6.8);
        g.stroke();
        g.restore();
      }
      g.restore();
    }
    return c;
  }

  var snowSpriteDark = makeSprite('rgba(224,242,254,0.95)', 'rgba(224,242,254,0.38)', true);
  var snowSpriteLight = makeSprite('rgba(100,116,139,0.52)', 'rgba(148,163,184,0.22)', true);
  var starSpriteDark = makeSprite('rgba(253,230,138,0.92)', 'rgba(251,191,36,0.34)', false);
  var starSpriteLight = makeSprite('rgba(217,119,6,0.48)', 'rgba(245,158,11,0.18)', false);

  var width = 0;
  var height = 0;
  var dpr = 1;
  var flakes = [];
  var heroVisible = false;
  var rafId = 0;
  var lastNow = 0;

  function makeFlakes(count) {
    flakes = [];
    for (var i = 0; i < count; i++) {
      var size = 7 + Math.random() * 8;
      flakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: size,
        vy: 32 + Math.random() * 36,
        amp: 10 + Math.random() * 16,
        freq: 0.5 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.42,
        isStar: i % 5 === 0
      });
    }
  }

  function resize() {
    width = Math.max(320, window.innerWidth || 1024);
    height = Math.max(320, window.innerHeight || 768);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    var targetCount = width < 768 ? 16 : 28;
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

    var dt = lastNow ? Math.min(0.05, Math.max(0.002, (now - lastNow) * 0.001)) : 0.016;
    lastNow = now;
    var t = now * 0.001;
    var isDark = root.getAttribute('data-theme') === 'dark';
    var snowImg = isDark ? snowSpriteDark : snowSpriteLight;
    var starImg = isDark ? starSpriteDark : starSpriteLight;

    ctx.clearRect(0, 0, width, height);

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      if (f.y > height + 16) {
        f.y = -16;
        f.x = Math.random() * width;
      }
      var xPos = f.x + Math.sin(t * f.freq + f.phase) * f.amp;
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(f.isStar ? starImg : snowImg, xPos - f.size * 0.5, f.y - f.size * 0.5, f.size, f.size);
    }
    ctx.globalAlpha = 1;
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
