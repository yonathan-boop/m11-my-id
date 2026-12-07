/* ==========================================================================
   Methodist-11 Zero-JS-Loop Pure CSS Compositor Snowfall & Festive Engine
   - Pure GPU-composited CSS keyframes (transform/opacity only, contain: strict)
   - ZERO requestAnimationFrame snow loop, ZERO full-viewport canvas uploads
   - Smooth scroll-tucking garland state (html.is-scrolled) across all routes
   - Interactive Christmas ornaments (Gift Box & Snowman) with CSS sparkles
   - Strictly respects prefers-reduced-motion: reduce (with live change listener)
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  if (root.getAttribute('data-season') !== 'natal') return;

  var reducedMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var prefersReduced = !!(reducedMq && reducedMq.matches);

  /* --- 1. Scroll-tucking garland state (prevents clipping over headings) --- */
  (function initGarlandScrollTuck() {
    var ticking = false;
    var lastScrolled = null;
    function syncScrollClass() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var scrolled = y > 36;
      if (scrolled !== lastScrolled) {
        lastScrolled = scrolled;
        root.classList.toggle('is-scrolled', scrolled);
      }
    }
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(syncScrollClass);
      }
    }, { passive: true });
    syncScrollClass();
  })();

  /* --- 2. Pure CSS Compositor Snowflakes Layer (0 JS frames per second) --- */
  var snowLayer = null;

  function buildSnowLayer() {
    if (prefersReduced || snowLayer) return;
    if (!document.body) return;
    var existing = document.getElementById('natal-snow-layer');
    if (existing) {
      snowLayer = existing;
      return;
    }

    var layer = document.createElement('div');
    layer.id = 'natal-snow-layer';
    layer.className = 'natal-snow-layer';
    layer.setAttribute('aria-hidden', 'true');

    var isMobile = (window.innerWidth || 1024) < 768;
    var count = isMobile ? 14 : 22;
    var frag = document.createDocumentFragment();

    for (var i = 0; i < count; i++) {
      var flake = document.createElement('span');
      var isGold = i % 5 === 0;
      flake.className = isGold ? 'natal-flake is-gold' : 'natal-flake';
      var x = ((i * 100) / count + ((i * 37) % 13) * 0.5) % 96 + 2;
      var size = isMobile
        ? (isGold ? (12 + (i % 3) * 3) : (14 + (i % 4) * 3))
        : (isGold ? (14 + (i % 3) * 3) : (16 + (i % 4) * 3.5));
      var dur = (10.5 + (i % 6) * 1.9).toFixed(1);
      var delay = (-((i * 1.43) % 15)).toFixed(2);
      var sway = (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 7);
      var op = (0.68 + (i % 4) * 0.09).toFixed(2);

      flake.style.setProperty('--x', x.toFixed(1) + '%');
      flake.style.setProperty('--s', size.toFixed(1) + 'px');
      flake.style.setProperty('--dur', dur + 's');
      flake.style.setProperty('--d', delay + 's');
      flake.style.setProperty('--sway', sway + 'px');
      flake.style.setProperty('--op', op);
      frag.appendChild(flake);
    }

    layer.appendChild(frag);
    document.body.appendChild(layer);
    snowLayer = layer;
  }

  function removeSnowLayer() {
    if (snowLayer && snowLayer.parentNode) {
      snowLayer.parentNode.removeChild(snowLayer);
    }
    snowLayer = null;
  }

  if (reducedMq) {
    var onMotionChange = function (e) {
      prefersReduced = !!(e && e.matches);
      if (prefersReduced) removeSnowLayer();
      else buildSnowLayer();
    };
    if (typeof reducedMq.addEventListener === 'function') {
      reducedMq.addEventListener('change', onMotionChange);
    } else if (typeof reducedMq.addListener === 'function') {
      reducedMq.addListener(onMotionChange);
    }
  }

  /* --- 3. Interactive Christmas Ornaments (Snowman & Gift Box) --- */
  function showFestiveToast(msg) {
    var toast = document.getElementById('fx-mini-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'fx-mini-toast';
      toast.className = 'fx-mini-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    if (toast._natalTimer) clearTimeout(toast._natalTimer);
    toast._natalTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 3200);
  }

  function burstCssSparkles(originEl) {
    if (prefersReduced || !document.body) return;
    var rect = originEl.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    for (var i = 0; i < 12; i++) {
      var dot = document.createElement('span');
      dot.className = 'natal-spark';
      var ang = (Math.PI * 2 * i) / 12;
      var dist = 30 + (i % 3) * 16;
      dot.style.left = cx.toFixed(0) + 'px';
      dot.style.top = cy.toFixed(0) + 'px';
      dot.style.setProperty('--tx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      dot.style.setProperty('--ty', (Math.sin(ang) * dist - 16).toFixed(0) + 'px');
      document.body.appendChild(dot);
      (function (el) {
        setTimeout(function () {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 700);
      })(dot);
    }
  }

  function bindOrnaments() {
    var btns = document.querySelectorAll('.natal-ornament-btn[data-natal-msg]');
    btns.forEach(function (btn) {
      if (btn.dataset.natalBound === '1') return;
      btn.dataset.natalBound = '1';
      btn.addEventListener('click', function () {
        var msg = btn.getAttribute('data-natal-msg') || '🎄 Selamat Natal 2026 & Tahun Baru 2027!';
        showFestiveToast(msg);
        if (!prefersReduced) {
          btn.classList.remove('is-popping');
          void btn.offsetWidth;
          btn.classList.add('is-popping');
          burstCssSparkles(btn);
        }
      });
    });
  }

  function boot() {
    if (!prefersReduced) buildSnowLayer();
    bindOrnaments();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
