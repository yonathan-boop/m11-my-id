/* ==========================================================================
   Methodist-11 Full Document World-Space CSS Compositor Snowfall & Festive Engine
   - Pure GPU-composited CSS keyframes (transform/opacity only)
   - Glides continuously from top of website down to bottom of footer across scrolls
   - ZERO requestAnimationFrame snow loop, ZERO full-viewport canvas uploads
   - Smooth scroll-tucking garland state (html.is-scrolled) across all routes
   - Clickable snowflakes pop into 3 tiny falling flakes + interactive ornaments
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

  /* --- 2. Full Document World-Space CSS Compositor Snowflakes Layer --- */
  var snowLayer = null;
  var lastDocH = 0;
  var heightSyncTimer = 0;
  var bodyObserver = null;

  function measureDocHeight() {
    var prevH = snowLayer ? snowLayer.style.height : '';
    if (snowLayer) snowLayer.style.height = '0px';
    var h = Math.max(
      document.body ? document.body.scrollHeight : 0,
      document.documentElement ? document.documentElement.scrollHeight : 0,
      window.innerHeight || 800
    );
    var f = document.querySelector('footer');
    if (f) {
      var fb = Math.ceil(f.getBoundingClientRect().bottom + (window.pageYOffset || document.documentElement.scrollTop || 0));
      if (fb > h) h = fb;
    }
    if (snowLayer) snowLayer.style.height = prevH;
    return Math.max(h, window.innerHeight || 800);
  }

  function syncDocHeight(force) {
    if (prefersReduced || !snowLayer) return;
    var newH = measureDocHeight();
    if (!force && Math.abs(newH - lastDocH) <= 120) return;
    lastDocH = newH;
    snowLayer.style.setProperty('--snow-doc-h', newH + 'px');
    var flakes = snowLayer.children;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      if (f && f._speed) {
        f.style.setProperty('--dur', (newH / f._speed).toFixed(2) + 's');
      }
    }
  }

  function scheduleHeightSync() {
    if (prefersReduced || !snowLayer) return;
    if (heightSyncTimer) clearTimeout(heightSyncTimer);
    heightSyncTimer = setTimeout(function () {
      heightSyncTimer = 0;
      syncDocHeight(false);
    }, 260);
  }

  function buildSnowLayer() {
    if (prefersReduced || snowLayer) return;
    if (!document.body) return;
    var existing = document.getElementById('natal-snow-layer');
    if (existing) {
      snowLayer = existing;
      syncDocHeight(true);
      return;
    }

    var layer = document.createElement('div');
    layer.id = 'natal-snow-layer';
    layer.className = 'natal-snow-layer';
    layer.setAttribute('aria-hidden', 'true');

    var docH = measureDocHeight();
    lastDocH = docH;
    layer.style.setProperty('--snow-doc-h', docH + 'px');

    var isMobile = (window.innerWidth || 1024) < 768;
    var count = isMobile
      ? Math.min(220, Math.max(30, Math.round(docH / 82)))
      : Math.min(320, Math.max(45, Math.round(docH / 48)));
    var frag = document.createDocumentFragment();

    for (var i = 0; i < count; i++) {
      var flake = document.createElement('span');
      var isGold = i % 5 === 0;
      flake.className = isGold ? 'natal-flake is-gold' : 'natal-flake';
      var x = ((i * 37.3 + ((i % 7) * 5.1)) % 95) + 2.5;
      var size = isMobile
        ? (isGold ? (12 + (i % 3) * 3) : (14 + (i % 4) * 3))
        : (isGold ? (14 + (i % 3) * 3) : (16 + (i % 4) * 3.5));
      var speed = 52 + ((i * 19) % 35);
      var dur = docH / speed;
      var delay = -((i / count) * dur + ((i * 0.73) % 2.4));
      var sway = (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 7);
      var op = (0.68 + (i % 4) * 0.09).toFixed(2);

      flake._speed = speed;
      flake.style.setProperty('--x', x.toFixed(1) + '%');
      flake.style.setProperty('--s', size.toFixed(1) + 'px');
      flake.style.setProperty('--dur', dur.toFixed(2) + 's');
      flake.style.setProperty('--d', delay.toFixed(2) + 's');
      flake.style.setProperty('--sway', sway + 'px');
      flake.style.setProperty('--op', op);
      frag.appendChild(flake);
    }

    layer.appendChild(frag);
    document.body.appendChild(layer);
    snowLayer = layer;

    if (!window._natalHeightSyncBound) {
      window._natalHeightSyncBound = true;
      window.addEventListener('load', scheduleHeightSync, { passive: true });
    }
    if (!bodyObserver && 'ResizeObserver' in window && document.body) {
      bodyObserver = new ResizeObserver(scheduleHeightSync);
      bodyObserver.observe(document.body);
    }
  }

  function removeSnowLayer() {
    if (heightSyncTimer) {
      clearTimeout(heightSyncTimer);
      heightSyncTimer = 0;
    }
    if (bodyObserver) {
      bodyObserver.disconnect();
      bodyObserver = null;
    }
    if (snowLayer && snowLayer.parentNode) {
      snowLayer.parentNode.removeChild(snowLayer);
    }
    snowLayer = null;
    lastDocH = 0;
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

  /* --- 2b. Passive Click-to-Explode Snowflakes (smooth ~2s inverted-star 5-flake burst) --- */
  var activeBursts = 0;
  var MAX_BURSTS = 8;
  var INTERACTIVE_GUARD = 'a, button, input, select, textarea, summary, label, [role="button"], .modal-box, .lightbox.open, .s-thumb, .s-step-btn, .toast-pop, .natal-ornament-btn';

  function burstSnowflakeAt(localX, localY, isGold) {
    if (prefersReduced || !snowLayer || activeBursts >= MAX_BURSTS) return;
    activeBursts++;

    var frag = document.createDocumentFragment();
    var created = [];

    var ring = document.createElement('span');
    ring.className = isGold ? 'natal-pop-ring is-gold' : 'natal-pop-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = localX.toFixed(1) + 'px';
    ring.style.top = localY.toFixed(1) + 'px';
    frag.appendChild(ring);
    created.push(ring);

    /* Inverted 5-point star pattern: 1 bottom (+90), 2 high horns (-126, -54), 2 wide arms (+162, +18) */
    var specs = [
      {
        mode: 'is-drop',
        size: 7.5,
        fx: -4 + Math.random() * 8,
        fy: 132 + Math.random() * 22,
        peak: 0,
        rot: 0,
        dur: 2.08
      },
      {
        mode: 'is-toss',
        size: 7.0,
        fx: -(26 + Math.random() * 10),
        fy: 116 + Math.random() * 24,
        peak: -(34 + Math.random() * 10),
        rot: -260,
        dur: 2.26
      },
      {
        mode: 'is-toss',
        size: 7.2,
        fx: 26 + Math.random() * 10,
        fy: 116 + Math.random() * 24,
        peak: -(34 + Math.random() * 10),
        rot: 260,
        dur: 2.28
      },
      {
        mode: 'is-toss',
        size: 6.5,
        fx: -(48 + Math.random() * 14),
        fy: 126 + Math.random() * 26,
        peak: -(8 + Math.random() * 6),
        rot: -210,
        dur: 2.18
      },
      {
        mode: 'is-toss',
        size: 6.8,
        fx: 48 + Math.random() * 14,
        fy: 126 + Math.random() * 26,
        peak: -(8 + Math.random() * 6),
        rot: 210,
        dur: 2.22
      }
    ];

    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var wrap = document.createElement('span');
      wrap.className = 'natal-mini-wrap ' + sp.mode;
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.left = localX.toFixed(1) + 'px';
      wrap.style.top = localY.toFixed(1) + 'px';
      wrap.style.setProperty('--fx', sp.fx.toFixed(1) + 'px');
      wrap.style.setProperty('--mdur', sp.dur.toFixed(2) + 's');

      var mini = document.createElement('span');
      mini.className = isGold ? 'natal-mini-flake is-gold' : 'natal-mini-flake';
      mini.style.setProperty('--ms', sp.size.toFixed(1) + 'px');
      mini.style.setProperty('--fy', sp.fy.toFixed(1) + 'px');
      mini.style.setProperty('--mdur', sp.dur.toFixed(2) + 's');
      if (sp.mode === 'is-toss') {
        mini.style.setProperty('--peak', sp.peak.toFixed(1) + 'px');
        mini.style.setProperty('--rot', sp.rot + 'deg');
      }

      wrap.appendChild(mini);
      frag.appendChild(wrap);
      created.push(wrap);
    }

    snowLayer.appendChild(frag);
    setTimeout(function () {
      for (var j = 0; j < created.length; j++) {
        if (created[j].parentNode) created[j].parentNode.removeChild(created[j]);
      }
      activeBursts = Math.max(0, activeBursts - 1);
    }, 2480);
  }

  function respawnFlake(flake) {
    setTimeout(function () {
      if (prefersReduced || !snowLayer || !flake.parentNode) return;
      var nextX = 4 + Math.random() * 90;
      flake.style.setProperty('--x', nextX.toFixed(1) + '%');
      flake.style.setProperty('--d', '0s');
      flake.style.animation = 'none';
      requestAnimationFrame(function () {
        if (prefersReduced || !snowLayer || !flake.parentNode) return;
        flake.style.animation = '';
        flake.classList.remove('is-popped');
      });
    }, 550);
  }

  function bindSnowPop() {
    if (document._natalSnowPopBound) return;
    document._natalSnowPopBound = true;
    document.addEventListener('pointerdown', function (e) {
      if (prefersReduced || !snowLayer) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && typeof e.target.closest === 'function' && e.target.closest(INTERACTIVE_GUARD)) return;

      var flakes = snowLayer.children;
      if (!flakes || !flakes.length) return;

      var vh = window.innerHeight || 900;
      var hitRadius = e.pointerType === 'touch' ? 42 : 32;
      var bestFlake = null;
      var bestDist = hitRadius;
      var bestCx = e.clientX;
      var bestCy = e.clientY;

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (!f || !f.classList || !f.classList.contains('natal-flake') || f.classList.contains('is-popped')) continue;
        var r = f.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.bottom < -50 || r.top > vh + 50) continue;
        var fcx = r.left + r.width * 0.5;
        var fcy = r.top + r.height * 0.5;
        var dist = Math.hypot(e.clientX - fcx, e.clientY - fcy);
        if (dist <= bestDist) {
          bestDist = dist;
          bestFlake = f;
          bestCx = fcx;
          bestCy = fcy;
        }
      }

      if (!bestFlake) return;
      if (activeBursts >= MAX_BURSTS) return;

      var lr = snowLayer.getBoundingClientRect();
      var localX = bestCx - lr.left;
      var localY = bestCy - lr.top;
      var isGold = bestFlake.classList.contains('is-gold');
      bestFlake.classList.add('is-popped');
      playSnowPopSound(isGold);
      burstSnowflakeAt(localX, localY, isGold);
      respawnFlake(bestFlake);
    }, { passive: true });
  }

  /* --- 3. Lightweight Zero-KB Web Audio API Festive Sound Engine --- */
  var SFX_STORAGE_KEY = 'm11_natal_sfx';
  var sfxMuted = false;
  try {
    sfxMuted = window.localStorage && window.localStorage.getItem(SFX_STORAGE_KEY) === 'off';
  } catch (_e) {
    sfxMuted = false;
  }

  var audioCtx = null;
  var masterGain = null;
  var noiseBuf = null;
  var popNoteIdx = 0;
  var lastPopAudioMs = 0;
  var sfxCount = 0;
  var lastSfxType = '';
  var PENTATONIC_CHIMES = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

  function getAudioReady() {
    if (sfxMuted) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) {
        audioCtx = new AC();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.85;
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().catch(function () {});
      }
      if (!noiseBuf) {
        var len = Math.floor(audioCtx.sampleRate * 0.14);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        var data = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return audioCtx;
    } catch (_e) {
      return null;
    }
  }

  function playTone(ctx, freq, startTime, dur, peakGain, wave, endFreq) {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = wave || 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + dur);
    }
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  function playNoiseBurst(ctx, startTime, dur, peakGain, filterType, filterFreq, q) {
    if (!noiseBuf) return;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var flt = ctx.createBiquadFilter();
    flt.type = filterType || 'highpass';
    flt.frequency.setValueAtTime(filterFreq || 3400, startTime);
    if (q) flt.Q.setValueAtTime(q, startTime);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(masterGain);
    src.start(startTime);
    src.stop(startTime + dur + 0.015);
  }

  function playSnowPopSound(isGold) {
    if (sfxMuted) return;
    var nowMs = Date.now();
    if (nowMs - lastPopAudioMs < 45) return;
    lastPopAudioMs = nowMs;
    sfxCount++;
    lastSfxType = 'snow-pop';
    var ctx = getAudioReady();
    if (!ctx) return;
    try {
      var t = ctx.currentTime + 0.004;
      playNoiseBurst(ctx, t, 0.028, 0.09, 'highpass', 3400, 1.0);
      playTone(ctx, 900, t, 0.055, 0.11, 'sine', 1480);
      if (isGold) {
        playTone(ctx, 1567.98, t + 0.012, 0.19, 0.13, 'sine');
        playTone(ctx, 2349.32, t + 0.028, 0.18, 0.08, 'triangle');
      } else {
        var note = PENTATONIC_CHIMES[popNoteIdx % PENTATONIC_CHIMES.length];
        popNoteIdx++;
        var shimmer = 1 + (Math.random() - 0.5) * 0.015;
        playTone(ctx, note * shimmer, t + 0.012, 0.16, 0.12, 'triangle');
      }
    } catch (_e) {}
  }

  function playSnowmanGreetSound() {
    if (sfxMuted) return;
    sfxCount++;
    lastSfxType = 'snowman-greet';
    var ctx = getAudioReady();
    if (!ctx) return;
    try {
      var t = ctx.currentTime + 0.006;
      var notes = [
        { f: 392.0, at: 0.0, dur: 0.14, g: 0.14 },
        { f: 493.88, at: 0.10, dur: 0.15, g: 0.14 },
        { f: 587.33, at: 0.21, dur: 0.16, g: 0.15 },
        { f: 783.99, at: 0.34, dur: 0.28, g: 0.16 }
      ];
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        playTone(ctx, n.f, t + n.at, n.dur, n.g, 'triangle');
      }
      playTone(ctx, 1567.98, t + 0.34, 0.24, 0.07, 'sine');
      playNoiseBurst(ctx, t + 0.05, 0.07, 0.07, 'bandpass', 5800, 4.5);
      playNoiseBurst(ctx, t + 0.28, 0.09, 0.08, 'bandpass', 6600, 4.5);
    } catch (_e) {}
  }

  function playGiftOpenSound() {
    if (sfxMuted) return;
    sfxCount++;
    lastSfxType = 'gift-open';
    var ctx = getAudioReady();
    if (!ctx) return;
    try {
      var t = ctx.currentTime + 0.006;
      playNoiseBurst(ctx, t, 0.07, 0.09, 'bandpass', 2600, 2.2);
      playTone(ctx, 340, t, 0.085, 0.12, 'sine', 780);
      var arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      for (var i = 0; i < arp.length; i++) {
        var isLast = i === arp.length - 1;
        playTone(ctx, arp[i], t + 0.06 + i * 0.07, isLast ? 0.32 : 0.22, isLast ? 0.15 : 0.12, 'sine');
        playTone(ctx, arp[i] * 2, t + 0.06 + i * 0.07, 0.14, 0.04, 'triangle');
      }
    } catch (_e) {}
  }

  function syncSfxToggleUI() {
    var btns = document.querySelectorAll('.natal-sfx-toggle');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.classList.toggle('is-muted', sfxMuted);
      b.setAttribute('aria-pressed', sfxMuted ? 'false' : 'true');
      b.textContent = sfxMuted ? '🔇 Bisu' : '🔊 Suara';
    }
  }

  function setSfxMuted(val) {
    sfxMuted = !!val;
    try {
      if (window.localStorage) {
        window.localStorage.setItem(SFX_STORAGE_KEY, sfxMuted ? 'off' : 'on');
      }
    } catch (_e) {}
    syncSfxToggleUI();
    return sfxMuted;
  }

  window.__natalSfx = {
    getMuted: function () { return sfxMuted; },
    setMuted: setSfxMuted,
    getStats: function () { return { count: sfxCount, lastType: lastSfxType }; }
  };

  function bindSfxToggle() {
    syncSfxToggleUI();
    var btns = document.querySelectorAll('.natal-sfx-toggle');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      if (btn.dataset.sfxBound === '1') continue;
      btn.dataset.sfxBound = '1';
      btn.addEventListener('click', function () {
        var nextMuted = !sfxMuted;
        setSfxMuted(nextMuted);
        if (!nextMuted) {
          var ctx = getAudioReady();
          if (ctx) {
            try {
              playTone(ctx, 1046.5, ctx.currentTime + 0.004, 0.14, 0.11, 'sine');
            } catch (_e) {}
          }
        }
      });
    }
  }

  /* --- 4. Interactive Christmas Ornaments (Snowman & Gift Box) --- */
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
        if (btn.classList.contains('natal-ornament-btn--snow')) {
          playSnowmanGreetSound();
        } else {
          playGiftOpenSound();
        }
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
    bindSnowPop();
    bindSfxToggle();
    bindOrnaments();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
