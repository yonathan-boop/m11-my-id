/**
 * Lightbox Smart Zoom & Pan Engine for Methodist-11 Website
 * Ringan, pure Vanilla JS (0 KB overhead, tanpa library eksternal).
 *
 * Fitur:
 * - Klik sekali pada gambar (atau double-tap di layar sentuh) untuk perbesar 2.2x / reset ke 1x.
 * - Scroll wheel mouse dan tombol keyboard (+ / - / 0) untuk perbesaran dinamis halus (1x - 4x).
 * - Drag/Pan dengan mouse atau 1 jari saat posisi ter-zoom (dengan soft clamp agar tidak hilang dari layar).
 * - Ekspos window.isLbZoomed() agar swipe navigasi tidak bentrok saat gambar sedang ter-zoom.
 * - Otomatis reset ke 1x saat modal ditutup (✕, background, Escape) atau berganti gambar (‹, ›).
 */

(function () {
  'use strict';

  function initLightboxZoom() {
    var lb = document.getElementById('lightbox');
    var lbImg = document.getElementById('lb-img');
    if (!lb || !lbImg) return;

    var reducedMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var scale = 1;
    var panX = 0;
    var panY = 0;
    var isDragging = false;
    var startX = 0;
    var startY = 0;
    var hasMoved = false;

    var lastTapTime = 0;
    var touchStartX = 0;
    var touchStartY = 0;
    var touchStartPanX = 0;
    var touchStartPanY = 0;
    var touchPanning = false;
    var touchMoved = false;
    var justDoubleTapped = false;
    var doubleTapResetTimer = 0;

    function clampPan() {
      var limitX = Math.max(window.innerWidth * 0.75, (lbImg.offsetWidth * scale) / 2);
      var limitY = Math.max(window.innerHeight * 0.75, (lbImg.offsetHeight * scale) / 2);
      panX = Math.max(-limitX, Math.min(limitX, panX));
      panY = Math.max(-limitY, Math.min(limitY, panY));
    }

    function applyZoom(smooth) {
      var allowSmooth = smooth && !(reducedMq && reducedMq.matches);
      lbImg.style.transition = allowSmooth ? 'transform 0.22s ease-out' : 'none';
      lbImg.style.transform = 'translate(' + panX + 'px, ' + panY + 'px) scale(' + scale + ')';
      lbImg.style.cursor = scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in';
    }

    function resetZoom(smooth) {
      scale = 1;
      panX = 0;
      panY = 0;
      isDragging = false;
      hasMoved = false;
      touchPanning = false;
      touchMoved = false;
      applyZoom(smooth !== false);
    }

    function setZoom(nextScale, smooth) {
      var clamped = Math.min(Math.max(1, nextScale), 4);
      var rounded = Math.round(clamped * 100) / 100;
      if (rounded === scale) return;
      scale = rounded;
      if (scale === 1) {
        panX = 0;
        panY = 0;
      } else {
        clampPan();
      }
      applyZoom(smooth !== false);
    }

    window.resetLbZoom = resetZoom;
    window.isLbZoomed = function () { return scale > 1; };

    // 1. Klik gambar untuk toggle zoom (PC)
    lbImg.addEventListener('click', function (e) {
      e.stopPropagation();
      if (justDoubleTapped) {
        justDoubleTapped = false;
        return;
      }
      if (hasMoved) {
        hasMoved = false;
        return;
      }
      if (scale === 1) {
        scale = 2.2;
        applyZoom(true);
      } else {
        resetZoom(true);
      }
    });

    // 2. Scroll wheel mouse untuk zoom halus
    lb.addEventListener('wheel', function (e) {
      if (!lb.classList.contains('open')) return;
      e.preventDefault();
      var delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom(scale + delta, false);
    }, { passive: false });

    // 3. Keyboard zoom (+ / - / 0) saat lightbox terbuka
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        e.preventDefault();
        setZoom(scale + 0.4, true);
      } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        setZoom(scale - 0.4, true);
      } else if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        resetZoom(true);
      }
    });

    // 4. Drag / Pan dengan mouse saat posisi ter-zoom
    lbImg.addEventListener('mousedown', function (e) {
      if (scale <= 1 || e.button !== 0) return;
      e.preventDefault();
      isDragging = true;
      hasMoved = false;
      startX = e.clientX - panX;
      startY = e.clientY - panY;
      applyZoom(false);
    });

    window.addEventListener('mousemove', function (e) {
      if (!isDragging) return;
      var currentX = e.clientX - startX;
      var currentY = e.clientY - startY;
      if (Math.abs(currentX - panX) > 4 || Math.abs(currentY - panY) > 4) {
        hasMoved = true;
      }
      panX = currentX;
      panY = currentY;
      clampPan();
      applyZoom(false);
    });

    window.addEventListener('mouseup', function () {
      if (!isDragging) return;
      isDragging = false;
      applyZoom(false);
    });

    // 5. Double-tap untuk zoom & 1-jari pan saat sudah ter-zoom (tanpa ganggu pinch-to-zoom)
    lbImg.addEventListener('touchstart', function (e) {
      if (e.touches.length > 1) {
        touchPanning = false;
        return;
      }
      var t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchMoved = false;
      if (scale > 1) {
        touchPanning = true;
        touchStartPanX = panX;
        touchStartPanY = panY;
      } else {
        touchPanning = false;
      }
    }, { passive: true });

    lbImg.addEventListener('touchmove', function (e) {
      if (e.touches.length > 1) {
        touchPanning = false;
        return;
      }
      var t = e.touches[0];
      var dx = t.clientX - touchStartX;
      var dy = t.clientY - touchStartY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        touchMoved = true;
      }
      if (touchPanning && scale > 1) {
        if (e.cancelable) e.preventDefault();
        panX = touchStartPanX + dx;
        panY = touchStartPanY + dy;
        clampPan();
        applyZoom(false);
      }
    }, { passive: false });

    lbImg.addEventListener('touchend', function (e) {
      touchPanning = false;
      if (e.touches.length > 0 || !e.changedTouches || e.changedTouches.length !== 1) return;
      if (!touchMoved) {
        var now = Date.now();
        if (lastTapTime && (now - lastTapTime) < 300) {
          if (e.cancelable) e.preventDefault();
          lastTapTime = 0;
          justDoubleTapped = true;
          if (doubleTapResetTimer) clearTimeout(doubleTapResetTimer);
          doubleTapResetTimer = setTimeout(function () {
            justDoubleTapped = false;
            doubleTapResetTimer = 0;
          }, 400);
          if (scale === 1) {
            scale = 2.2;
            applyZoom(true);
          } else {
            resetZoom(true);
          }
        } else {
          lastTapTime = now;
        }
      }
      touchMoved = false;
    }, { passive: false });

    // 6. Observer otomatis: reset saat lightbox ditutup atau gambar diganti
    if (window.MutationObserver) {
      var lbObserver = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          if (m.attributeName === 'class' && !lb.classList.contains('open')) {
            resetZoom(false);
          }
        });
      });
      lbObserver.observe(lb, { attributes: true, attributeFilter: ['class'] });

      var imgObserver = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          if (m.attributeName === 'src') {
            resetZoom(false);
          }
        });
      });
      imgObserver.observe(lbImg, { attributes: true, attributeFilter: ['src'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLightboxZoom);
  } else {
    initLightboxZoom();
  }
})();
