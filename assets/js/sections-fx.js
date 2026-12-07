/* ==========================================================================
   Methodist-11 Full-Page Section Choreography & Tactile Interaction Engine
   Pure vanilla JS — zero external dependencies
   ========================================================================== */
(function () {
  'use strict';

  var prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var isFinePointer = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  function smoothJump(el) {
    if (!el) return;
    var header = document.querySelector('header');
    var offset = header ? header.offsetHeight : 76;
    var y = Math.max(0, el.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - offset);
    if (typeof window.smoothScrollToY === 'function') {
      window.smoothScrollToY(y);
    } else {
      window.scrollTo({ top: y, behavior: prefersReduced ? 'auto' : 'smooth' });
    }
  }

  var toastTimer = null;
  function showMiniToast(msg) {
    var toast = document.getElementById('fx-mini-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2200);
  }

  /* ------------------------------------------------------------------------
     1. Top Progress Hairline & Navbar Scroll-Spy
     ------------------------------------------------------------------------ */
  function initProgressAndSpy() {
    var bar = document.getElementById('fx-progress');
    var links = Array.prototype.slice.call(document.querySelectorAll('header nav#menu a[href^="#"]'));
    var sections = links.map(function (a) {
      var id = a.getAttribute('href').slice(1);
      return { id: id, link: a, el: document.getElementById(id), top: 0 };
    }).filter(function (s) { return !!s.el; });

    var cachedMax = 1;
    var lastActiveId = '';
    var lastRatio = -1;
    var ticking = false;

    function measureSpy() {
      cachedMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      for (var i = 0; i < sections.length; i++) {
        sections[i].top = sections[i].el.offsetTop;
      }
    }

    function update() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (bar) {
        var ratio = Math.min(1, Math.max(0, y / cachedMax));
        if (Math.abs(ratio - lastRatio) > 0.0005) {
          lastRatio = ratio;
          bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
        }
      }
      if (sections.length) {
        var activeId = sections[0].id;
        var probe = y + 140;
        for (var i = 0; i < sections.length; i++) {
          if (sections[i].top <= probe) activeId = sections[i].id;
        }
        if (activeId !== lastActiveId) {
          lastActiveId = activeId;
          for (var j = 0; j < sections.length; j++) {
            sections[j].link.classList.toggle('is-active', sections[j].id === activeId);
          }
        }
      }
    }

    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', function () {
      measureSpy();
      update();
    }, { passive: true });
    window.addEventListener('load', function () {
      measureSpy();
      update();
    }, { passive: true });
    measureSpy();
    update();
  }

  var wakeScrub = function () {};

  /* ------------------------------------------------------------------------
     2. Per-Section Bi-Directional Scroll-Scrub Engine (--p: 0.0 <-> 1.0)
     ------------------------------------------------------------------------ */
  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function initChoreography() {
    var curtainImgs = Array.prototype.slice.call(document.querySelectorAll('.fx-curtain-frame img'));

    if (prefersReduced) {
      document.documentElement.classList.add('fx-ready');
      return;
    }

    document.documentElement.classList.add('fx-ready');

    var curtainItems = curtainImgs.map(function (img) {
      return {
        img: img,
        parent: img.parentElement,
        absTop: 0,
        height: 0,
        lastOffset: -9999
      };
    });

    var groups = [];

    function addGroup(anchor, els, cfg) {
      if (!anchor || !els || !els.length) return;
      var items = [];
      els.forEach(function (el, idx) {
        var meta = {
          el: el,
          idx: idx,
          cur: -1,
          written: -1,
          isActive: false,
          stat: null,
          tilting: false
        };
        if (cfg && cfg.isStats) {
          var numEl = el.querySelector('.stat-num');
          if (numEl) {
            var raw = numEl.textContent.trim();
            if (raw === 'Akreditasi A') {
              numEl.classList.add('stat-shimmer');
            } else {
              var suffix = raw.indexOf('%') !== -1 ? '%' : '';
              var target = parseInt(raw.replace(/\D/g, ''), 10);
              if (!isNaN(target)) {
                meta.stat = {
                  el: numEl,
                  raw: raw,
                  suffix: suffix,
                  start: target > 100 ? Math.max(0, target - 35) : 0,
                  target: target,
                  lastText: raw
                };
              }
            }
          }
        }
        items.push(meta);
      });

      groups.push({
        anchor: anchor,
        absTop: 0,
        items: items,
        visibleItems: items.slice(),
        enterRatio: (cfg && cfg.enterRatio) || 0.96,
        endRatio: (cfg && cfg.endRatio) || 0.60,
        span: (cfg && cfg.span !== undefined) ? cfg.span : 0.22,
        offsetFn: (cfg && cfg.offsetFn) || null,
        lastRaw: -1,
        settled: false
      });
    }

    // 1. #kenapa: Right-to-Left 3D Glide + Bi-directional Stat Counters
    var kenapaCards = Array.prototype.slice.call(document.querySelectorAll('#kenapa .card'));
    if (kenapaCards.length) {
      addGroup(kenapaCards[0].parentElement, kenapaCards, {
        enterRatio: 0.96,
        endRatio: 0.60,
        span: 0.22
      });
    }
    var statStrip = document.querySelector('#kenapa .stat-strip');
    if (statStrip) {
      var statItems = Array.prototype.slice.call(statStrip.querySelectorAll('.stat-item'));
      addGroup(statStrip, statItems, {
        enterRatio: 0.96,
        endRatio: 0.64,
        span: 0.18,
        isStats: true
      });
    }

    // 2. #jenjang: Bottom-up Left-to-Right Flip Cards
    var jfGrid = document.getElementById('jenjang-flip-grid');
    if (jfGrid) {
      var jfCards = Array.prototype.slice.call(jfGrid.querySelectorAll('.jf-card'));
      addGroup(jfGrid, jfCards, {
        enterRatio: 0.96,
        endRatio: 0.60,
        span: 0.22
      });
    }

    // 3. #visi: 3D Top-Hinged Unfold
    var visiBoxes = Array.prototype.slice.call(document.querySelectorAll('#visi .box'));
    if (visiBoxes.length) {
      addGroup(visiBoxes[0].parentElement, visiBoxes, {
        enterRatio: 0.96,
        endRatio: 0.60,
        span: 0.22
      });
    }

    // 4. #fasilitas: Diagonal Wave Pop (grid cells)
    var fasItems = Array.prototype.slice.call(document.querySelectorAll('#fasilitas .fasilitas-item'));
    if (fasItems.length) {
      addGroup(fasItems[0].parentElement, fasItems, {
        enterRatio: 0.96,
        endRatio: 0.56,
        span: 0.26,
        offsetFn: function (i, count) {
          var diag = (i % 2) * 0.06 + Math.floor(i / 2) * 0.04;
          var maxDiag = Math.max(0.26, 0.06 + Math.floor((count - 1) / 2) * 0.04);
          return Math.min(0.26, (diag / maxDiag) * 0.26);
        }
      });
    }

    // 5. Feature Spotlights: Separate group per .feature section
    document.querySelectorAll('.feature').forEach(function (feat) {
      var frame = feat.querySelector('.fx-curtain-frame');
      var txt = feat.querySelector('.txt');
      var els = [];
      if (frame) els.push(frame);
      if (txt) els.push(txt);
      if (els.length) {
        addGroup(feat, els, {
          enterRatio: 0.96,
          endRatio: 0.60,
          span: 0.16
        });
      }
    });

    // 6. #pengumuman, #kegiatan, #galeri carousels
    [
      { sec: '#pengumuman', span: 0.22 },
      { sec: '#kegiatan', span: 0.22 },
      { sec: '#galeri', span: 0.22 }
    ].forEach(function (c) {
      var section = document.querySelector(c.sec);
      if (!section) return;
      var cards = Array.prototype.slice.call(section.querySelectorAll('.kartu'));
      if (cards.length) {
        addGroup(cards[0].parentElement, cards, {
          enterRatio: 0.96,
          endRatio: 0.62,
          span: c.span,
          offsetFn: function (i) { return Math.min(c.span, (i % 4) * 0.06); }
        });
      }
    });

    // 7. #pendaftaran: Timeline Steps & Aside Admission Card
    var pendSteps = document.querySelector('#pendaftaran .steps');
    if (pendSteps) {
      var stepItems = Array.prototype.slice.call(pendSteps.querySelectorAll('li'));
      addGroup(pendSteps, stepItems, {
        enterRatio: 0.96,
        endRatio: 0.62,
        span: 0.22
      });
    }
    var admCard = document.querySelector('#pendaftaran .admission-card');
    if (admCard) {
      addGroup(admCard.parentElement, [admCard], {
        enterRatio: 0.96,
        endRatio: 0.64,
        span: 0
      });
    }

    // 8. #kontak & #lokasi
    var kontakSosmed = Array.prototype.slice.call(document.querySelectorAll('#kontak .sosmed-item'));
    if (kontakSosmed.length) {
      addGroup(kontakSosmed[0].parentElement, kontakSosmed, {
        enterRatio: 0.97,
        endRatio: 0.68,
        span: 0.20
      });
    }
    var lokasiSec = document.getElementById('lokasi');
    var mapWrap = lokasiSec ? lokasiSec.querySelector('.map-wrap') : null;
    if (lokasiSec && mapWrap) {
      addGroup(lokasiSec, [mapWrap], {
        enterRatio: 0.97,
        endRatio: 0.68,
        span: 0
      });
    }

    var cachedVh = window.innerHeight || 800;
    var cachedMaxScroll = 1;
    var layoutDirty = true;

    function measureLayout() {
      layoutDirty = false;
      var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
      cachedVh = window.innerHeight || 800;
      cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - cachedVh);

      for (var gi = 0; gi < groups.length; gi++) {
        var grp = groups[gi];
        grp.absTop = grp.anchor.getBoundingClientRect().top + scrollY;
        var vis = [];
        for (var vi = 0; vi < grp.items.length; vi++) {
          var cand = grp.items[vi];
          if (!cand.el.classList.contains('is-hidden-fx') && cand.el.style.display !== 'none') {
            vis.push(cand);
          }
        }
        grp.visibleItems = vis;
        grp.settled = false;
      }

      for (var ci = 0; ci < curtainItems.length; ci++) {
        var cItem = curtainItems[ci];
        if (!cItem.parent) continue;
        var cr = cItem.parent.getBoundingClientRect();
        cItem.absTop = cr.top + scrollY;
        cItem.height = cr.height;
      }
    }

    // Pure arithmetic from cached anchor absTop — zero DOM reads inside tick()
    function computeGroupRaw(grp, vh, scrollY, maxScroll) {
      var rectTop = grp.absTop - scrollY;
      var startY = vh * grp.enterRatio;
      var idealEndY = vh * grp.endRatio;
      var minPossibleTop = grp.absTop - maxScroll;
      var endY = idealEndY;
      if (minPossibleTop > idealEndY - 12) {
        endY = Math.min(startY - Math.max(70, vh * 0.12), minPossibleTop + 28);
      }
      var denom = Math.max(40, startY - endY);
      return clamp01((startY - rectTop) / denom);
    }

    // Magnetic 3D Tilt + Radial Spotlight on #kenapa cards & stat items
    var tiltLookup = typeof WeakMap === 'function' ? new WeakMap() : null;
    groups.forEach(function (g) {
      g.items.forEach(function (it) {
        if (tiltLookup) tiltLookup.set(it.el, it);
      });
    });

    if (isFinePointer) {
      document.querySelectorAll('#kenapa .card, #kenapa .stat-item').forEach(function (card) {
        card.classList.add('fx-tilt');
        card.addEventListener('mousemove', function (e) {
          var meta = tiltLookup ? tiltLookup.get(card) : null;
          if (meta && meta.cur <= 0.95) return;
          var r = card.getBoundingClientRect();
          var x = e.clientX - r.left;
          var y = e.clientY - r.top;
          card.style.setProperty('--mx', x + 'px');
          card.style.setProperty('--my', y + 'px');
          var rx = ((y / r.height) - 0.5) * -5;
          var ry = ((x / r.width) - 0.5) * 5;
          card.style.transform = 'perspective(760px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-5px)';
          if (meta) meta.tilting = true;
        });
        card.addEventListener('mouseleave', function () {
          var meta = tiltLookup ? tiltLookup.get(card) : null;
          card.style.transform = '';
          if (meta) meta.tilting = false;
        });
      });
    }

    var rafId = null;
    var firstPass = true;
    var lastNow = 0;

    function updateParallax(vh, scrollY) {
      for (var i = 0; i < curtainItems.length; i++) {
        var cItem = curtainItems[i];
        if (!cItem.parent) continue;
        var top = cItem.absTop - scrollY;
        if (top + cItem.height < -60 || top > vh + 60) continue;
        var offset = ((top + cItem.height * 0.5) / vh - 0.5) * -18;
        if (Math.abs(offset - cItem.lastOffset) >= 0.2) {
          cItem.lastOffset = offset;
          cItem.img.style.transform = 'translate3d(0, ' + offset.toFixed(1) + 'px, 0) scale(1.06)';
        }
      }
    }

    function tick(now) {
      rafId = null;
      if (layoutDirty) measureLayout();

      var dt = lastNow ? Math.min(0.05, Math.max(0.004, ((now || performance.now()) - lastNow) * 0.001)) : 0.016;
      lastNow = now || performance.now();
      var alpha = 1 - Math.exp(-20 * dt);

      var vh = cachedVh;
      var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
      var maxScroll = cachedMaxScroll;
      var needsMore = false;

      for (var gi = 0; gi < groups.length; gi++) {
        var grp = groups[gi];
        var raw = computeGroupRaw(grp, vh, scrollY, maxScroll);
        if (!firstPass && grp.settled && raw === grp.lastRaw) {
          continue;
        }
        grp.lastRaw = raw;

        var visibleItems = grp.visibleItems;
        var count = visibleItems.length;
        var span = count <= 1 ? 0 : grp.span;
        var windowLen = Math.max(0.25, 1 - span);
        var groupMoving = false;

        for (var ii = 0; ii < count; ii++) {
          var item = visibleItems[ii];
          var offset = 0;
          if (count > 1) {
            offset = grp.offsetFn ? grp.offsetFn(ii, count) : (ii / (count - 1)) * span;
          }
          var target = clamp01((raw - offset) / windowLen);

          if (firstPass) {
            item.cur = target;
          } else {
            var diff = target - item.cur;
            if (Math.abs(diff) > 0.004) {
              item.cur += diff * alpha;
              groupMoving = true;
              needsMore = true;
            } else {
              item.cur = target;
            }
          }

          if (item.tilting && item.cur <= 0.95) {
            item.el.style.transform = '';
            item.tilting = false;
          }

          var active = item.cur > 0.001 && item.cur < 0.999;
          if (active !== item.isActive) {
            item.isActive = active;
            item.el.classList.toggle('fx-active', active);
          }

          var rounded = Math.round(item.cur * 1000) / 1000;
          if (Math.abs(rounded - item.written) >= 0.001) {
            item.written = rounded;
            item.el.style.setProperty('--p', rounded.toFixed(3));
          }

          if (item.stat) {
            var st = item.stat;
            var nextText = item.cur >= 0.995
              ? st.raw
              : (Math.round(st.start + (st.target - st.start) * item.cur) + st.suffix);
            if (nextText !== st.lastText) {
              st.lastText = nextText;
              st.el.textContent = nextText;
            }
          }
        }
        grp.settled = !groupMoving;
      }

      updateParallax(vh, scrollY);
      firstPass = false;

      if (needsMore) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastNow = 0;
      }
    }

    wakeScrub = function (needsMeasure) {
      if (needsMeasure) layoutDirty = true;
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('scroll', function () { wakeScrub(false); }, { passive: true });
    window.addEventListener('resize', function () { wakeScrub(true); }, { passive: true });
    window.addEventListener('load', function () { wakeScrub(true); }, { passive: true });

    if (typeof ResizeObserver === 'function') {
      var roScheduled = false;
      var ro = new ResizeObserver(function () {
        if (roScheduled) return;
        roScheduled = true;
        requestAnimationFrame(function () {
          roScheduled = false;
          wakeScrub(true);
        });
      });
      ro.observe(document.body);
    }

    measureLayout();
    tick(performance.now());
  }

  /* ------------------------------------------------------------------------
     3. #jenjang 3D Flip-Cards -> Syncs with Unit Detail Tabs
     ------------------------------------------------------------------------ */
  function initJenjangFlipCards() {
    var cards = document.querySelectorAll('#jenjang .jf-card');
    if (!cards.length) return;

    cards.forEach(function (card) {
      card.addEventListener('click', function (e) {
        var detailBtn = e.target.closest('.jf-detail-btn');
        if (detailBtn) {
          e.stopPropagation();
          var unitId = detailBtn.getAttribute('data-unit');
          if (unitId && typeof window.switchUnitTab === 'function') {
            window.switchUnitTab(unitId);
          }
          var nav = document.querySelector('.unit-tabs-nav');
          smoothJump(nav || document.getElementById('jenjang'));
          return;
        }
        var flipped = card.classList.toggle('is-flipped');
        card.setAttribute('aria-pressed', String(flipped));
      });

      card.addEventListener('keydown', function (e) {
        if (e.target.closest('.jf-detail-btn')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var flipped = card.classList.toggle('is-flipped');
          card.setAttribute('aria-pressed', String(flipped));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. #fasilitas Filter Chips + Enhanced Modal Prev/Next
     ------------------------------------------------------------------------ */
  function initFacilities() {
    var filterBar = document.getElementById('fas-filter-bar');
    var items = Array.prototype.slice.call(document.querySelectorAll('#fasilitas .fasilitas-item'));
    if (filterBar && items.length) {
      var chips = Array.prototype.slice.call(filterBar.querySelectorAll('.fx-chip'));
      chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          var cat = chip.getAttribute('data-fas-filter') || 'all';
          chips.forEach(function (c) { c.classList.toggle('active', c === chip); });
          items.forEach(function (item) {
            var show = cat === 'all' || item.getAttribute('data-cat') === cat;
            item.classList.toggle('is-hidden-fx', !show);
          });
          wakeScrub(true);
        });
      });
    }

    var modal = document.getElementById('modal-fasilitas');
    var body = modal ? modal.querySelector('.modal-badan') : null;
    var prevBtn = document.getElementById('modal-fas-prev');
    var nextBtn = document.getElementById('modal-fas-next');
    var currentIdx = 0;

    if (typeof window.bukaFasilitas === 'function') {
      var origBuka = window.bukaFasilitas;
      window.bukaFasilitas = function (i) {
        currentIdx = i;
        origBuka(i);
        if (body) {
          body.classList.remove('is-swapping');
          void body.offsetWidth;
          body.classList.add('is-swapping');
        }
      };
    }

    function stepModal(delta) {
      var visibleIdxs = items
        .map(function (el, idx) { return el.classList.contains('is-hidden-fx') ? -1 : idx; })
        .filter(function (idx) { return idx !== -1; });
      if (!visibleIdxs.length) return;
      var pos = visibleIdxs.indexOf(currentIdx);
      if (pos === -1) pos = 0;
      var next = visibleIdxs[(pos + delta + visibleIdxs.length) % visibleIdxs.length];
      if (typeof window.bukaFasilitas === 'function') window.bukaFasilitas(next);
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { stepModal(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { stepModal(1); });

    document.addEventListener('keydown', function (e) {
      if (!modal || !modal.classList.contains('show')) return;
      if (e.key === 'ArrowLeft') stepModal(-1);
      if (e.key === 'ArrowRight') stepModal(1);
    });
  }

  /* ------------------------------------------------------------------------
     5. Inertial Click-Drag Carousels & #kegiatan Filter Chips
     ------------------------------------------------------------------------ */
  function initCarousels() {
    ['pengumuman-scroll', 'kegiatan-scroll', 'galeri-scroll'].forEach(function (id) {
      var row = document.getElementById(id);
      if (!row) return;
      row.classList.add('is-draggable');

      var isDown = false;
      var moved = false;
      var suppressClick = false;
      var suppressTimer = null;
      var startX = 0;
      var startScroll = 0;
      var lastX = 0;
      var velocity = 0;
      var momentumId = null;
      var DRAG_THRESHOLD = 6;

      row.addEventListener('dragstart', function (e) {
        e.preventDefault();
      });

      row.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch' || e.button !== 0) return;
        isDown = true;
        moved = false;
        suppressClick = false;
        if (suppressTimer) { clearTimeout(suppressTimer); suppressTimer = null; }
        startX = e.clientX;
        lastX = e.clientX;
        startScroll = row.scrollLeft;
        velocity = 0;
        if (momentumId) { cancelAnimationFrame(momentumId); momentumId = null; }
      });

      window.addEventListener('pointermove', function (e) {
        if (!isDown) return;
        var dx = e.clientX - startX;
        if (!moved) {
          if (Math.abs(dx) <= DRAG_THRESHOLD) return;
          moved = true;
          row.classList.add('is-dragging');
        }
        velocity = e.clientX - lastX;
        lastX = e.clientX;
        row.scrollLeft = startScroll - dx;
      });

      function endDrag() {
        if (!isDown) return;
        isDown = false;
        var didDrag = moved;
        moved = false;
        row.classList.remove('is-dragging');
        if (didDrag) {
          suppressClick = true;
          if (suppressTimer) clearTimeout(suppressTimer);
          suppressTimer = setTimeout(function () {
            suppressClick = false;
            suppressTimer = null;
          }, 80);
          if (Math.abs(velocity) > 1.2 && !prefersReduced) {
            var v = velocity * 1.15;
            function glide() {
              v *= 0.93;
              row.scrollLeft -= v;
              if (Math.abs(v) > 0.35) momentumId = requestAnimationFrame(glide);
              else momentumId = null;
            }
            momentumId = requestAnimationFrame(glide);
          }
        }
      }
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      row.addEventListener('click', function (e) {
        if (suppressClick) {
          e.preventDefault();
          e.stopPropagation();
          suppressClick = false;
          if (suppressTimer) { clearTimeout(suppressTimer); suppressTimer = null; }
        }
      }, true);
    });

    var kegBar = document.getElementById('keg-filter-bar');
    var kegRow = document.getElementById('kegiatan-scroll');
    if (kegBar && kegRow) {
      var chips = Array.prototype.slice.call(kegBar.querySelectorAll('.fx-chip'));
      var cards = Array.prototype.slice.call(kegRow.querySelectorAll('.kartu'));
      chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          var cat = chip.getAttribute('data-keg-cat') || 'all';
          chips.forEach(function (c) { c.classList.toggle('active', c === chip); });
          cards.forEach(function (card) {
            var badge = card.querySelector('.cat-badge');
            var show = cat === 'all' || (badge && badge.classList.contains(cat));
            card.style.display = show ? '' : 'none';
          });
          kegRow.scrollLeft = 0;
          wakeScrub(true);
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     6. #pendaftaran Interactive Checkmarks + Live WIB Office Badge
     ------------------------------------------------------------------------ */
  function initPpdbInteractive() {
    var badge = document.getElementById('office-inline-badge');
    if (badge) {
      function updateOffice() {
        try {
          var parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Jakarta',
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          }).formatToParts(new Date());
          var map = {};
          parts.forEach(function (p) { map[p.type] = p.value; });
          var mins = (parseInt(map.hour, 10) || 0) * 60 + (parseInt(map.minute, 10) || 0);
          var open = map.weekday !== 'Sun' && mins >= 450 && mins <= 735;
          badge.className = 'office-inline-badge ' + (open ? 'is-open' : 'is-closed');
          badge.innerHTML = '<span class="office-inline-dot" aria-hidden="true"></span>' +
            (open ? 'Buka sekarang (WIB)' : 'Tutup · Buka 07.30–12.15 WIB');
        } catch (_) {
          badge.textContent = '07.30–12.15 WIB';
        }
      }
      updateOffice();
      setInterval(updateOffice, 60000);
    }

    var lists = document.querySelectorAll('#syarat-ppdb ul.ppdb-list');
    if (!lists.length) return;
    var saved = {};
    try { saved = JSON.parse(sessionStorage.getItem('m11-fx-checks') || '{}'); } catch (_) {}

    var idx = 0;
    var allItems = [];
    var baruItems = [];
    lists.forEach(function (ul, listIdx) {
      ul.classList.add('is-interactive');
      ul.querySelectorAll('li').forEach(function (li) {
        var key = 'doc-' + (++idx);
        var origHtml = li.innerHTML;
        li.innerHTML = '<span class="ppdb-tick" aria-hidden="true">✓</span><span class="ppdb-txt">' + origHtml + '</span>';
        li.setAttribute('role', 'checkbox');
        li.setAttribute('tabindex', '0');
        var checked = !!saved[key];
        li.classList.toggle('is-checked', checked);
        li.setAttribute('aria-checked', String(checked));
        allItems.push(li);
        if (listIdx === 0) baruItems.push(li);

        function toggle() {
          var next = !li.classList.contains('is-checked');
          li.classList.toggle('is-checked', next);
          li.setAttribute('aria-checked', String(next));
          saved[key] = next;
          try { sessionStorage.setItem('m11-fx-checks', JSON.stringify(saved)); } catch (_) {}
          updateMeter(true);
        }

        li.addEventListener('click', toggle);
        li.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        });
      });
    });

    var meterFill = document.getElementById('ppdb-meter-fill');
    var meterLabel = document.getElementById('ppdb-meter-label');
    var meterStatus = document.getElementById('ppdb-meter-status');
    var prevBaruDone = baruItems.filter(function (el) { return el.classList.contains('is-checked'); }).length;

    function launchConfetti() {
      if (prefersReduced) return;
      var cvs = document.createElement('canvas');
      cvs.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2600;';
      cvs.width = window.innerWidth;
      cvs.height = window.innerHeight;
      document.body.appendChild(cvs);
      var ctx = cvs.getContext('2d');
      if (!ctx) { cvs.remove(); return; }
      var colors = ['#1e3a8a', '#fbbf24', '#10b981', '#38bdf8', '#f59e0b'];
      var parts = [];
      for (var i = 0; i < 48; i++) {
        var angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        var speed = 6 + Math.random() * 8;
        parts.push({
          x: cvs.width * (0.3 + Math.random() * 0.4),
          y: cvs.height * 0.65,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 5 + Math.random() * 5,
          color: colors[i % colors.length],
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.25
        });
      }
      var start = performance.now();
      function draw(now) {
        var elapsed = now - start;
        if (elapsed > 1450) {
          if (cvs.parentNode) cvs.parentNode.removeChild(cvs);
          return;
        }
        ctx.clearRect(0, 0, cvs.width, cvs.height);
        var alpha = Math.max(0, 1 - elapsed / 1450);
        for (var j = 0; j < parts.length; j++) {
          var pt = parts[j];
          pt.vy += 0.26;
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.rot += pt.vr;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.65);
          ctx.restore();
        }
        requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);
    }

    function updateMeter(allowCelebrate) {
      var baruChecked = baruItems.filter(function (el) { return el.classList.contains('is-checked'); }).length;
      var totalChecked = allItems.filter(function (el) { return el.classList.contains('is-checked'); }).length;
      var baruTotal = Math.max(1, baruItems.length);
      var pct = Math.min(100, Math.round((baruChecked / baruTotal) * 100));
      if (meterFill) meterFill.style.width = pct + '%';
      if (meterLabel) meterLabel.textContent = baruChecked + '/' + baruTotal + ' Berkas Siswa Baru Siap · Total ' + totalChecked + '/' + allItems.length;
      if (meterStatus) {
        var done = baruChecked >= baruTotal;
        meterStatus.classList.toggle('is-complete', done);
        meterStatus.textContent = done ? '✓ Siap Daftar!' : 'Checklist Berkas';
      }
      if (allowCelebrate && prevBaruDone < baruTotal && baruChecked >= baruTotal) {
        launchConfetti();
        showMiniToast('🎉 Berkas Siswa Baru lengkap! Siap mendaftar.');
      }
      prevBaruDone = baruChecked;
    }

    updateMeter(false);
  }

  /* ------------------------------------------------------------------------
     7. #kontak 1-Click Copy Chips
     ------------------------------------------------------------------------ */
  function initContactCopy() {
    document.querySelectorAll('.copy-chip[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var txt = btn.getAttribute('data-copy');
        var label = btn.getAttribute('data-copy-label') || 'Info';
        if (!txt) return;
        var done = function () { showMiniToast('✓ ' + label + ' disalin'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(done).catch(function () {
            try {
              var ta = document.createElement('textarea');
              ta.value = txt;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
              done();
            } catch (_) {}
          });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     8. #jenjang Interactive Age-to-Jenjang Recommender
     ------------------------------------------------------------------------ */
  function initAgeFinder() {
    var slider = document.getElementById('fx-age-slider');
    var ageVal = document.getElementById('fx-age-value');
    var recName = document.getElementById('fx-age-rec-name');
    var recDesc = document.getElementById('fx-age-rec-desc');
    var ctaBtn = document.getElementById('fx-age-cta');
    var chips = Array.prototype.slice.call(document.querySelectorAll('.fx-age-chip[data-age]'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('#jenjang .jf-card'));
    if (!slider || !cards.length) return;

    function resolveAge(age) {
      var a = parseInt(age, 10) || 6;
      if (a <= 4) {
        return {
          age: a, unit: 'pgtk', wa: 'PG/TK', idx: 0, rangeKey: '3-4',
          name: 'Playgroup (PG)',
          desc: 'Stimulasi motorik ceria, kemandirian & pembiasaan doa harian di kelas Full AC.'
        };
      }
      if (a === 5) {
        return {
          age: a, unit: 'pgtk', wa: 'PG/TK', idx: 0, rangeKey: '5',
          name: 'TK A / TK B',
          desc: 'Persiapan prasekolah kreatif lengkap dengan Kolam Renang Anak & area bermain.'
        };
      }
      if (a <= 11) {
        return {
          age: a, unit: 'sd', wa: 'SD', idx: 1, rangeKey: '6-11',
          name: 'SD (Kelas 1–6)',
          desc: 'Fondasi kuat literasi, numerasi, Bahasa Inggris & Mandarin, serta lab TIK.'
        };
      }
      return {
        age: a, unit: 'smp', wa: 'SMP', idx: 2, rangeKey: '12-15',
        name: 'SMP (Kelas 7–9)',
        desc: 'Pembelajaran terpadu Lab Biologi/TIK, OSIS, karakter Kristiani & prestasi.'
      };
    }

    var currentRec = resolveAge(slider.value);

    function applyAge(val) {
      currentRec = resolveAge(val);
      slider.value = String(currentRec.age);
      if (ageVal) ageVal.textContent = currentRec.age + ' Tahun';
      if (recName) recName.textContent = currentRec.name;
      if (recDesc) recDesc.textContent = currentRec.desc;

      chips.forEach(function (ch) {
        ch.classList.toggle('active', ch.getAttribute('data-range') === currentRec.rangeKey);
      });

      cards.forEach(function (card, i) {
        card.classList.toggle('is-matched', i === currentRec.idx);
      });

      var jb = document.getElementById('jenjang-beranda');
      if (jb && jb.value !== currentRec.wa) {
        jb.value = currentRec.wa;
        jb.dispatchEvent(new Event('change'));
      }
    }

    slider.addEventListener('input', function () { applyAge(slider.value); });
    slider.addEventListener('change', function () { applyAge(slider.value); });

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        applyAge(chip.getAttribute('data-age'));
      });
    });

    if (ctaBtn) {
      ctaBtn.addEventListener('click', function () {
        var targetCard = cards[currentRec.idx];
        cards.forEach(function (card, i) {
          var flip = i === currentRec.idx;
          card.classList.toggle('is-flipped', flip);
          card.setAttribute('aria-pressed', String(flip));
        });
        if (typeof window.switchUnitTab === 'function') {
          window.switchUnitTab(currentRec.unit);
        }
        if (targetCard) {
          showMiniToast('✨ Rekomendasi: ' + currentRec.name);
        }
      });
    }

    applyAge(slider.value);
  }

  /* ------------------------------------------------------------------------
     9. #visi Interactive Spotlight Focus (Accordion Pill)
     ------------------------------------------------------------------------ */
  function initVisiSpotlight() {
    var section = document.getElementById('visi');
    if (!section) return;
    var boxes = Array.prototype.slice.call(section.querySelectorAll('.box'));
    if (!boxes.length) return;

    function toggleBox(box) {
      var wasFocused = box.classList.contains('is-focused');
      boxes.forEach(function (b) {
        b.classList.remove('is-focused');
        b.setAttribute('aria-pressed', 'false');
        var oldPill = b.querySelector('.visi-focus-pill');
        if (oldPill) oldPill.remove();
      });

      if (!wasFocused) {
        box.classList.add('is-focused');
        box.setAttribute('aria-pressed', 'true');
        section.classList.add('has-focus');
        var h3 = box.querySelector('h3');
        if (h3) {
          var pill = document.createElement('span');
          pill.className = 'visi-focus-pill';
          pill.textContent = '✦ Fokus Aktif';
          h3.appendChild(pill);
        }
      } else {
        section.classList.remove('has-focus');
      }
    }

    boxes.forEach(function (box) {
      box.setAttribute('role', 'button');
      box.setAttribute('tabindex', '0');
      box.setAttribute('aria-pressed', 'false');
      box.addEventListener('click', function () { toggleBox(box); });
      box.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleBox(box);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. Smart WhatsApp Message Builder (#pendaftaran .admission-card)
     ------------------------------------------------------------------------ */
  function initSmartWaBuilder() {
    var jb = document.getElementById('jenjang-beranda');
    var nameInput = document.getElementById('wa-nama-anak');
    var chips = Array.prototype.slice.call(document.querySelectorAll('.wa-topic-chip[data-topic]'));
    var preview = document.getElementById('wa-live-preview');
    var chat = document.getElementById('admission-chat-beranda');
    if (!jb || !chat) return;

    function buildMessage() {
      var level = jb.value || 'SD';
      var childName = nameInput ? nameInput.value.trim() : '';
      var topics = chips
        .filter(function (c) { return c.classList.contains('active'); })
        .map(function (c) { return c.getAttribute('data-topic'); });

      var intro = 'Halo Miss, saya ';
      if (childName) intro += 'orang tua dari ' + childName + ' ';
      intro += 'ingin informasi pendaftaran jenjang ' + level + ' Methodist-11 T.A. 2027/2028';
      if (topics.length) intro += ' terkait ' + topics.join(', ');
      intro += '. Mohon penjelasan lengkapnya. Terima kasih.';
      return intro;
    }

    function refreshWa() {
      var msg = buildMessage();
      if (preview) preview.textContent = msg;
      chat.href = 'https://wa.me/6285261053664?text=' + encodeURIComponent(msg);
    }

    jb.addEventListener('change', refreshWa);
    if (nameInput) nameInput.addEventListener('input', refreshWa);
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chip.classList.toggle('active');
        refreshWa();
      });
    });

    window.syncJenjangBeranda = refreshWa;
    refreshWa();
  }

  /* ------------------------------------------------------------------------
     11. Desktop Floating Chapter Rail & Tactile Button Ripples
     ------------------------------------------------------------------------ */
  function initChapterRail() {
    var defs = [
      { id: 'beranda', label: 'Beranda' },
      { id: 'kenapa', label: 'Keunggulan' },
      { id: 'jenjang', label: 'Jenjang' },
      { id: 'visi', label: 'Visi & Misi' },
      { id: 'fasilitas', label: 'Fasilitas' },
      { id: 'pengumuman', label: 'Pengumuman' },
      { id: 'kegiatan', label: 'Kegiatan' },
      { id: 'galeri', label: 'Galeri' },
      { id: 'pendaftaran', label: 'PPDB' },
      { id: 'kontak', label: 'Kontak' },
      { id: 'lokasi', label: 'Lokasi' }
    ];

    var entries = defs
      .map(function (d) { return { id: d.id, label: d.label, el: document.getElementById(d.id) }; })
      .filter(function (d) { return !!d.el; });
    if (!entries.length) return;

    var rail = document.createElement('nav');
    rail.className = 'fx-chapter-rail';
    rail.id = 'fx-chapter-rail';
    rail.setAttribute('aria-label', 'Navigasi Seksi');

    entries.forEach(function (item, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fx-chapter-dot' + (idx === 0 ? ' is-active' : '');
      btn.setAttribute('data-chapter', item.id);
      btn.setAttribute('aria-label', 'Ke seksi ' + item.label);
      btn.innerHTML = '<span class="fx-chapter-tip">' + item.label + '</span>';
      btn.addEventListener('click', function () { smoothJump(item.el); });
      rail.appendChild(btn);
      item.btn = btn;
      item.top = 0;
    });

    document.body.appendChild(rail);

    var ticking = false;
    var cachedVh = window.innerHeight || 800;
    var lastActiveId = entries[0].id;

    function measureRail() {
      cachedVh = window.innerHeight || 800;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      for (var i = 0; i < entries.length; i++) {
        entries[i].top = entries[i].el.getBoundingClientRect().top + y;
      }
    }

    function syncRail() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var probe = y + cachedVh * 0.35;
      var activeId = entries[0].id;
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].top <= probe) activeId = entries[i].id;
      }
      if (activeId !== lastActiveId) {
        lastActiveId = activeId;
        for (var j = 0; j < entries.length; j++) {
          entries[j].btn.classList.toggle('is-active', entries[j].id === activeId);
        }
      }
    }

    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(syncRail); }
    }, { passive: true });
    window.addEventListener('resize', function () {
      measureRail();
      syncRail();
    }, { passive: true });
    window.addEventListener('load', function () {
      measureRail();
      syncRail();
    }, { passive: true });
    measureRail();
    syncRail();
  }

  function initTactileButtons() {
    var hosts = document.querySelectorAll('.btn, .fx-chip, .jf-detail-btn, .fx-age-cta, .wa-topic-chip');
    hosts.forEach(function (el) {
      el.classList.add('fx-ripple-host');
      el.addEventListener('click', function (e) {
        if (prefersReduced) return;
        var rect = el.getBoundingClientRect();
        var size = Math.max(rect.width, rect.height);
        var wave = document.createElement('span');
        wave.className = 'fx-ripple-wave';
        var cx = (e.clientX ? e.clientX - rect.left : rect.width / 2) - size / 2;
        var cy = (e.clientY ? e.clientY - rect.top : rect.height / 2) - size / 2;
        wave.style.width = size + 'px';
        wave.style.height = size + 'px';
        wave.style.left = cx + 'px';
        wave.style.top = cy + 'px';
        el.appendChild(wave);
        wave.addEventListener('animationend', function () { wave.remove(); });
        setTimeout(function () { if (wave.parentNode) wave.remove(); }, 600);
      });

      if (isFinePointer && !prefersReduced && (el.classList.contains('btn') || el.classList.contains('fx-age-cta'))) {
        el.addEventListener('mousemove', function (e) {
          var r = el.getBoundingClientRect();
          var dx = ((e.clientX - r.left) / r.width - 0.5) * 6;
          var dy = ((e.clientY - r.top) / r.height - 0.5) * 4;
          el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0)';
        });
        el.addEventListener('mouseleave', function () {
          el.style.transform = '';
        });
      }
    });
  }

  function boot() {
    initProgressAndSpy();
    initChoreography();
    initJenjangFlipCards();
    initFacilities();
    initCarousels();
    initPpdbInteractive();
    initSmartWaBuilder();
    initAgeFinder();
    initVisiSpotlight();
    initContactCopy();
    initChapterRail();
    initTactileButtons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
