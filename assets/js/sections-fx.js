/* ==========================================================================
   Methodist-11 Full-Page Section Choreography & Tactile Interaction Engine
   Pure vanilla JS — zero external dependencies
   ========================================================================== */
(function () {
  'use strict';

  var prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var isFinePointer = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  var rectEpoch = 0;
  window.addEventListener('scroll', function () { rectEpoch++; }, { passive: true });
  window.addEventListener('resize', function () { rectEpoch++; }, { passive: true });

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
     2. 100% GPU Compositor Reveal Engine (IntersectionObserver — Zero Scroll rAF)
     ------------------------------------------------------------------------ */
  function initChoreography() {
    if (prefersReduced) {
      document.documentElement.classList.add('fx-ready');
      return;
    }

    document.documentElement.classList.add('fx-ready');

    var groups = [];

    function addGroup(anchor, els, cfg) {
      if (!anchor || !els || !els.length) return;
      var items = [];
      els.forEach(function (el, idx) {
        var delay = (cfg && cfg.delayFn) ? cfg.delayFn(idx, els.length) : Math.min(220, idx * 55);
        el.classList.add('fx-reveal');
        el.style.setProperty('--fx-d', Math.round(delay) + 'ms');

        var meta = {
          el: el,
          delay: Math.round(delay),
          settleTimer: null,
          stat: null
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
        items: items,
        isStats: !!(cfg && cfg.isStats),
        statsRan: false,
        revealed: false
      });
    }

    // 1. #kenapa: Right-to-Left Glide + Stat Wave
    var kenapaCards = Array.prototype.slice.call(document.querySelectorAll('#kenapa .card'));
    if (kenapaCards.length) {
      addGroup(kenapaCards[0].parentElement, kenapaCards, {
        delayFn: function (i) { return Math.min(200, i * 65); }
      });
    }
    var statStrip = document.querySelector('#kenapa .stat-strip');
    if (statStrip) {
      var statItems = Array.prototype.slice.call(statStrip.querySelectorAll('.stat-item'));
      addGroup(statStrip, statItems, {
        delayFn: function (i) { return Math.min(180, i * 55); },
        isStats: true
      });
    }

    // 2. #jenjang: Bottom-up Stagger Flip Cards
    var jfGrid = document.getElementById('jenjang-flip-grid');
    if (jfGrid) {
      var jfCards = Array.prototype.slice.call(jfGrid.querySelectorAll('.jf-card'));
      addGroup(jfGrid, jfCards, {
        delayFn: function (i) { return Math.min(180, i * 70); }
      });
    }

    // 3. #visi: 3D Top-Hinged Unfold
    var visiBoxes = Array.prototype.slice.call(document.querySelectorAll('#visi .box'));
    if (visiBoxes.length) {
      addGroup(visiBoxes[0].parentElement, visiBoxes, {
        delayFn: function (i) { return Math.min(180, i * 60); }
      });
    }

    // 4. #fasilitas: Diagonal Wave Pop
    var fasItems = Array.prototype.slice.call(document.querySelectorAll('#fasilitas .fasilitas-item'));
    if (fasItems.length) {
      addGroup(fasItems[0].parentElement, fasItems, {
        delayFn: function (i) {
          return Math.min(240, (i % 2) * 50 + Math.floor(i / 2) * 35);
        }
      });
    }

    // 5. Feature Spotlights
    document.querySelectorAll('.feature').forEach(function (feat) {
      var frame = feat.querySelector('.fx-curtain-frame');
      var txt = feat.querySelector('.txt');
      var els = [];
      if (frame) els.push(frame);
      if (txt) els.push(txt);
      if (els.length) {
        addGroup(feat, els, {
          delayFn: function (i) { return i * 70; }
        });
      }
    });

    // 6. #pengumuman, #kegiatan, #galeri carousels
    ['#pengumuman', '#kegiatan', '#galeri'].forEach(function (sec) {
      var section = document.querySelector(sec);
      if (!section) return;
      var cards = Array.prototype.slice.call(section.querySelectorAll('.kartu'));
      if (cards.length) {
        addGroup(cards[0].parentElement, cards, {
          delayFn: function (i) { return Math.min(220, (i % 4) * 55); }
        });
      }
    });

    // 7. #pendaftaran: Timeline Steps & Aside Admission Card
    var pendSteps = document.querySelector('#pendaftaran .steps');
    if (pendSteps) {
      var stepItems = Array.prototype.slice.call(pendSteps.querySelectorAll('li'));
      addGroup(pendSteps, stepItems, {
        delayFn: function (i) { return Math.min(220, i * 45); }
      });
    }
    var admCard = document.querySelector('#pendaftaran .admission-card');
    if (admCard) {
      addGroup(admCard.parentElement, [admCard], {
        delayFn: function () { return 0; }
      });
    }

    // 8. #kontak & #lokasi
    var kontakSosmed = Array.prototype.slice.call(document.querySelectorAll('#kontak .sosmed-item'));
    if (kontakSosmed.length) {
      addGroup(kontakSosmed[0].parentElement, kontakSosmed, {
        delayFn: function (i) { return Math.min(200, i * 50); }
      });
    }
    var lokasiSec = document.getElementById('lokasi');
    var mapWrap = lokasiSec ? lokasiSec.querySelector('.map-wrap') : null;
    if (lokasiSec && mapWrap) {
      addGroup(lokasiSec, [mapWrap], {
        delayFn: function () { return 0; }
      });
    }

    function runStats(grp) {
      if (grp.statsRan) return;
      grp.statsRan = true;
      var stats = grp.items.map(function (it) { return it.stat; }).filter(Boolean);
      if (!stats.length) return;
      var startT = performance.now();
      var dur = 520;
      function stepStat(now) {
        var t = Math.min(1, (now - startT) / dur);
        var ease = 1 - Math.pow(1 - t, 3);
        for (var i = 0; i < stats.length; i++) {
          var st = stats[i];
          var txt = t >= 1
            ? st.raw
            : (Math.round(st.start + (st.target - st.start) * ease) + st.suffix);
          if (txt !== st.lastText) {
            st.lastText = txt;
            st.el.textContent = txt;
          }
        }
        if (t < 1) requestAnimationFrame(stepStat);
      }
      requestAnimationFrame(stepStat);
    }

    function revealGroup(grp, immediate) {
      grp.revealed = true;
      for (var i = 0; i < grp.items.length; i++) {
        (function (item) {
          if (item.el.classList.contains('is-hidden-fx') || item.el.style.display === 'none') return;
          if (item.settleTimer) { clearTimeout(item.settleTimer); item.settleTimer = null; }
          item.el.classList.add('fx-in');
          if (immediate) {
            item.el.classList.add('fx-settled');
          } else if (!item.el.classList.contains('fx-settled')) {
            item.settleTimer = setTimeout(function () {
              item.settleTimer = null;
              item.el.classList.add('fx-settled');
            }, 660 + item.delay);
          }
        })(grp.items[i]);
      }
      if (grp.isStats && !immediate) runStats(grp);
    }

    function resetGroup(grp) {
      grp.revealed = false;
      for (var i = 0; i < grp.items.length; i++) {
        var item = grp.items[i];
        if (item.settleTimer) { clearTimeout(item.settleTimer); item.settleTimer = null; }
        item.el.classList.remove('fx-in', 'fx-settled');
      }
    }

    // Magnetic 3D Tilt + Radial Spotlight on #kenapa cards & stat items (rAF-throttled, cached rect)
    if (isFinePointer) {
      document.querySelectorAll('#kenapa .card, #kenapa .stat-item').forEach(function (card) {
        card.classList.add('fx-tilt');
        var cachedRect = null;
        var cachedEpoch = -1;
        var tiltRaf = 0;
        var lastX = 0;
        var lastY = 0;

        card.addEventListener('mouseenter', function () {
          cachedRect = card.getBoundingClientRect();
          cachedEpoch = rectEpoch;
        });

        card.addEventListener('mousemove', function (e) {
          if (!card.classList.contains('fx-in')) return;
          lastX = e.clientX;
          lastY = e.clientY;
          if (tiltRaf) return;
          tiltRaf = requestAnimationFrame(function () {
            tiltRaf = 0;
            if (!cachedRect || cachedEpoch !== rectEpoch || !cachedRect.width || !cachedRect.height) {
              cachedRect = card.getBoundingClientRect();
              cachedEpoch = rectEpoch;
            }
            if (!cachedRect.width || !cachedRect.height) return;
            var x = lastX - cachedRect.left;
            var y = lastY - cachedRect.top;
            card.style.setProperty('--mx', x + 'px');
            card.style.setProperty('--my', y + 'px');
            var rx = ((y / cachedRect.height) - 0.5) * -5;
            var ry = ((x / cachedRect.width) - 0.5) * 5;
            card.style.transform = 'perspective(760px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-5px)';
          });
        });

        card.addEventListener('mouseleave', function () {
          if (tiltRaf) {
            cancelAnimationFrame(tiltRaf);
            tiltRaf = 0;
          }
          cachedRect = null;
          card.style.transform = '';
        });
      });
    }

    if ('IntersectionObserver' in window) {
      var groupMap = typeof WeakMap === 'function' ? new WeakMap() : null;
      var io = new IntersectionObserver(function (entries) {
        var vh = window.innerHeight || 800;
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          var grp = groupMap ? groupMap.get(entry.target) : null;
          if (!grp) {
            for (var j = 0; j < groups.length; j++) {
              if (groups[j].anchor === entry.target) { grp = groups[j]; break; }
            }
          }
          if (!grp) continue;
          if (entry.isIntersecting) {
            revealGroup(grp, false);
          } else if (entry.boundingClientRect.top > vh + 40) {
            resetGroup(grp);
          }
        }
      }, { rootMargin: '0px 0px -2% 0px', threshold: 0.01 });

      var initVh = window.innerHeight || 800;
      for (var gi = 0; gi < groups.length; gi++) {
        var g = groups[gi];
        if (groupMap) groupMap.set(g.anchor, g);
        if (g.anchor.getBoundingClientRect().top < initVh * 0.98) {
          revealGroup(g, true);
        }
        io.observe(g.anchor);
      }
    } else {
      for (var k = 0; k < groups.length; k++) {
        revealGroup(groups[k], true);
      }
    }

    wakeScrub = function (forceReveal) {
      if (!forceReveal) return;
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].revealed) {
          revealGroup(groups[i], true);
        }
      }
    };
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
    var modalReturnFocus = null;
    var swapRaf1 = 0;
    var swapRaf2 = 0;

    function setBackgroundInert(enable) {
      if (enable) {
        document.querySelectorAll('body > :not(#modal-fasilitas):not(script)').forEach(function (el) {
          if (!el.inert) {
            el.inert = true;
            el.setAttribute('data-modal-inert', 'true');
          }
        });
      } else {
        document.querySelectorAll('[data-modal-inert="true"]').forEach(function (el) {
          el.inert = false;
          el.removeAttribute('data-modal-inert');
        });
      }
    }

    if (typeof window.bukaFasilitas === 'function') {
      var origBuka = window.bukaFasilitas;
      window.bukaFasilitas = function (i) {
        var wasOpen = !!(modal && modal.classList.contains('show'));
        var activeBeforeStep = wasOpen ? document.activeElement : null;
        if (!wasOpen) {
          modalReturnFocus = document.activeElement;
        }
        currentIdx = i;
        origBuka(i);
        if (!wasOpen && modal && modal.classList.contains('show')) {
          setBackgroundInert(true);
          var closeBtn = modal.querySelector('.modal-close');
          if (closeBtn && typeof closeBtn.focus === 'function') {
            closeBtn.focus();
          }
        } else if (wasOpen && activeBeforeStep && modal && modal.contains(activeBeforeStep) && typeof activeBeforeStep.focus === 'function') {
          activeBeforeStep.focus();
        }
        if (body) {
          if (swapRaf1) cancelAnimationFrame(swapRaf1);
          if (swapRaf2) cancelAnimationFrame(swapRaf2);
          body.classList.remove('is-swapping');
          swapRaf1 = requestAnimationFrame(function () {
            swapRaf1 = 0;
            swapRaf2 = requestAnimationFrame(function () {
              swapRaf2 = 0;
              body.classList.add('is-swapping');
            });
          });
        }
      };
    }

    if (typeof window.tutupFasilitas === 'function') {
      var origTutup = window.tutupFasilitas;
      window.tutupFasilitas = function () {
        if (swapRaf1) { cancelAnimationFrame(swapRaf1); swapRaf1 = 0; }
        if (swapRaf2) { cancelAnimationFrame(swapRaf2); swapRaf2 = 0; }
        origTutup();
        setBackgroundInert(false);
        if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') {
          modalReturnFocus.focus();
        }
        modalReturnFocus = null;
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
      if (e.key === 'Escape') {
        e.preventDefault();
        if (typeof window.tutupFasilitas === 'function') window.tutupFasilitas();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepModal(-1);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepModal(1);
        return;
      }
      if (e.key === 'Tab') {
        var focusables = Array.prototype.slice.call(
          modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        ).filter(function (el) {
          return !el.hidden && !el.disabled && el.offsetParent !== null;
        });
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !modal.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !modal.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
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
            var lastGlide = 0;
            function glide(now) {
              var gdt = lastGlide ? Math.min(0.05, Math.max(0.002, (now - lastGlide) * 0.001)) : 0.016;
              lastGlide = now;
              var step60 = gdt * 60;
              v *= Math.pow(0.93, step60);
              row.scrollLeft -= v * step60;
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
      if (meterFill) meterFill.style.transform = 'scaleX(' + (pct / 100).toFixed(3) + ')';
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

    var isSyncingUnit = false;
    var unitRepAge = { pgtk: 5, sd: 6, smp: 12 };
    var waToUnit = { 'PG/TK': 'pgtk', 'SD': 'sd', 'SMP': 'smp' };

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
      if (jb) {
        if (jb.value !== currentRec.wa) {
          jb.value = currentRec.wa;
          jb.dispatchEvent(new Event('change'));
        } else if (typeof window.syncJenjangBeranda === 'function') {
          window.syncJenjangBeranda();
        }
      }
    }

    if (typeof window.switchUnitTab === 'function') {
      var origSwitchUnitTab = window.switchUnitTab;
      window.switchUnitTab = function (unitId) {
        origSwitchUnitTab(unitId);
        if (isSyncingUnit) return;
        isSyncingUnit = true;
        try {
          var targetAge = currentRec.unit === unitId ? currentRec.age : (unitRepAge[unitId] || 6);
          applyAge(targetAge);
        } finally {
          isSyncingUnit = false;
        }
      };
    }

    if (typeof window.pilihJenjang === 'function') {
      var origPilihJenjang = window.pilihJenjang;
      window.pilihJenjang = function (val) {
        origPilihJenjang(val);
        if (isSyncingUnit) return;
        isSyncingUnit = true;
        try {
          var unitId = waToUnit[val];
          if (unitId) {
            if (typeof window.switchUnitTab === 'function') {
              window.switchUnitTab(unitId);
            }
            var targetAge = currentRec.wa === val ? currentRec.age : (unitRepAge[unitId] || 6);
            applyAge(targetAge);
          } else if (typeof window.syncJenjangBeranda === 'function') {
            window.syncJenjangBeranda();
          }
        } finally {
          isSyncingUnit = false;
        }
      };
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
        var btnRect = null;
        var btnEpoch = -1;
        var magRaf = 0;
        var magX = 0;
        var magY = 0;

        el.addEventListener('mouseenter', function () {
          btnRect = el.getBoundingClientRect();
          btnEpoch = rectEpoch;
        });

        el.addEventListener('mousemove', function (e) {
          magX = e.clientX;
          magY = e.clientY;
          if (magRaf) return;
          magRaf = requestAnimationFrame(function () {
            magRaf = 0;
            if (!btnRect || btnEpoch !== rectEpoch || !btnRect.width || !btnRect.height) {
              btnRect = el.getBoundingClientRect();
              btnEpoch = rectEpoch;
            }
            if (!btnRect.width || !btnRect.height) return;
            var dx = ((magX - btnRect.left) / btnRect.width - 0.5) * 6;
            var dy = ((magY - btnRect.top) / btnRect.height - 0.5) * 4;
            el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0)';
          });
        });

        el.addEventListener('mouseleave', function () {
          if (magRaf) {
            cancelAnimationFrame(magRaf);
            magRaf = 0;
          }
          btnRect = null;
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
