const EDITIONS = {
  murid: {
    key: 'murid',
    title: 'Buku Retreat 2027 (Murid)',
    totalPages: 24,
    aspect: 467.8 / 612.1,
    pagePrefix: '/buku/pages/p',
    thumbPrefix: '/buku/thumbs/t',
    pdfUrl: '/buku/buku-retreat-2027.pdf?v=202612010808',
    pdfName: 'Buku-Retreat-2027-Murid.pdf',
    ver: '202612010808',
  },
  guru: {
    key: 'guru',
    title: 'Buku Retreat 2027 (Guru)',
    totalPages: 24,
    aspect: 467.8 / 612.1,
    pagePrefix: '/buku/guru/pages/p',
    thumbPrefix: '/buku/guru/thumbs/t',
    pdfUrl: '/buku/buku-retreat-2027-guru.pdf?v=202612010808',
    pdfName: 'Buku-Retreat-2027-Guru.pdf',
    ver: '202612010808',
  },
};

const MAX_ZOOM = 3.0;

function getInitialEditionKey() {
  const params = new URLSearchParams(window.location.search);
  const q = (params.get('edisi') || '').toLowerCase();
  return q === 'guru' ? 'guru' : 'murid';
}

class InstantWebpFlipbook {
  constructor(el) {
    this.el = el;
    this.edition = EDITIONS[getInitialEditionKey()];
    this.numPages = this.edition.totalPages;
    this.totalLeaves = 0;
    this.currentLeaf = 0;
    this.singleMode = false;
    this.isTouchDevice =
      Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) ||
      (navigator.maxTouchPoints || 0) > 0 ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    this.userDisabledVirtualLandscape = false;
    this.virtualLandscape = false;
    this.compactLandscape = false;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.soundEnabled = true;

    this.pageAspect = this.edition.aspect;
    this.pageCssWidth = 360;
    this.pageCssHeight = 470;

    this.leaves = [];
    this.pageSlots = new Map();
    this.preloadedUrls = new Set();
    this.thumbsInitialized = false;
    this.flippingLeafIndex = -1;
    this.flipTimer = null;
    this.audioCtx = null;

    this.isPanning = false;
    this.didPanMove = false;
    this.panStartX = 0;
    this.panStartY = 0;

    this.touchMode = null; // 'swipe' | 'pan' | 'pinch'
    this.touchStartX = 0;
    this.pinchStartDist = 0;
    this.pinchStartZoom = 1;

    this.resizeObserver = new ResizeObserver(() => this.updateLayoutSize());
    this.resizeObserver.observe(this.el.stage);

    this.bindEvents();
  }

  pageUrl(pageNum) {
    return `${this.edition.pagePrefix}${String(pageNum).padStart(2, '0')}.webp?v=${this.edition.ver}`;
  }

  thumbUrl(pageNum) {
    return `${this.edition.thumbPrefix}${String(pageNum).padStart(2, '0')}.webp?v=${this.edition.ver}`;
  }

  bindEvents() {
    this.el.edMuridBtn.addEventListener('click', () => this.switchEdition('murid'));
    this.el.edGuruBtn.addEventListener('click', () => this.switchEdition('guru'));

    this.el.prevBtn.addEventListener('click', () => this.prev());
    this.el.nextBtn.addEventListener('click', () => this.next());

    this.el.scrubber.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (this.singleMode) this.goToPage(val + 1);
      else this.setLeaf(val);
    });

    this.el.jumpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const targetPage = Number(this.el.jumpInput.value);
      if (Number.isFinite(targetPage)) this.goToPage(targetPage);
    });

    this.el.modeToggleBtn.addEventListener('click', () => {
      this.setSingleMode(!this.singleMode);
    });

    this.el.zoomInBtn.addEventListener('click', () => this.setZoom(this.zoom + 0.25));
    this.el.zoomOutBtn.addEventListener('click', () => this.setZoom(this.zoom - 0.25));
    this.el.zoomResetBtn.addEventListener('click', () => this.setZoom(1));
    this.el.zoomSelect.addEventListener('change', (e) => {
      const pct = Number(e.target.value);
      if (Number.isFinite(pct) && pct >= 100) {
        this.setZoom(pct / 100);
      }
    });

    this.el.soundToggleBtn.addEventListener('click', () => {
      this.soundEnabled = !this.soundEnabled;
      this.el.soundToggleBtn.textContent = this.soundEnabled ? '🔊' : '🔇';
    });

    this.el.themeToggleBtn.addEventListener('click', () => {
      const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
      this.applyTheme(next);
    });

    this.el.drawerToggleBtn.addEventListener('click', () => {
      this.el.thumbDrawer.classList.toggle('hidden');
      if (!this.el.thumbDrawer.classList.contains('hidden')) {
        this.ensureThumbnails();
      }
      setTimeout(() => this.updateLayoutSize(), 30);
    });

    this.el.drawerCloseBtn.addEventListener('click', () => {
      this.el.thumbDrawer.classList.add('hidden');
      setTimeout(() => this.updateLayoutSize(), 30);
    });

    this.el.orientToggleBtn?.addEventListener('click', () => {
      this.userDisabledVirtualLandscape = !this.userDisabledVirtualLandscape;
      this.updateOrientationMode();
      this.updateLayoutSize();
    });

    this.el.fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        const req = document.documentElement.requestFullscreen?.();
        if (req && typeof req.then === 'function') {
          req
            .then(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {}))
            .catch(() => {});
        }
      } else {
        try {
          screen.orientation?.unlock?.();
        } catch {}
        document.exitFullscreen?.().catch(() => {});
      }
    });

    const handleViewportChange = () => {
      this.updateOrientationMode();
      this.updateLayoutSize();
    };
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    window.visualViewport?.addEventListener('resize', handleViewportChange);

    // Mouse pan when zoomed
    this.el.stage.addEventListener('mousedown', (e) => {
      if (this.zoom <= 1 || e.button !== 0) return;
      const pt = this.toLocalPoint(e.clientX, e.clientY);
      this.isPanning = true;
      this.didPanMove = false;
      this.panStartX = pt.x - this.panX;
      this.panStartY = pt.y - this.panY;
      this.el.stage.classList.add('panning');
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isPanning) return;
      const pt = this.toLocalPoint(e.clientX, e.clientY);
      const dx = pt.x - this.panStartX;
      const dy = pt.y - this.panStartY;
      if (Math.abs(dx - this.panX) > 4 || Math.abs(dy - this.panY) > 4) {
        this.didPanMove = true;
      }
      this.panX = dx;
      this.panY = dy;
      this.clampPan();
      this.applyViewportTransform();
    });

    window.addEventListener('mouseup', () => {
      if (!this.isPanning) return;
      this.isPanning = false;
      this.el.stage.classList.remove('panning');
      setTimeout(() => {
        this.didPanMove = false;
      }, 50);
    });

    // Ctrl + mouse wheel zoom
    this.el.stage.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.25 : -0.25;
        this.setZoom(this.zoom + delta);
      },
      { passive: false }
    );

    // Touch swipe, 1-finger pan when zoomed, and 2-finger pinch-to-zoom
    this.el.stage.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          this.touchMode = 'pinch';
          this.pinchStartDist = this.getTouchDistance(e.touches[0], e.touches[1]);
          this.pinchStartZoom = this.zoom;
        } else if (e.touches.length === 1) {
          const pt = this.toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
          if (this.zoom > 1) {
            this.touchMode = 'pan';
            this.panStartX = pt.x - this.panX;
            this.panStartY = pt.y - this.panY;
          } else {
            this.touchMode = 'swipe';
            this.touchStartX = pt.x;
          }
        }
      },
      { passive: true }
    );

    this.el.stage.addEventListener(
      'touchmove',
      (e) => {
        if (this.touchMode === 'pinch' && e.touches.length === 2) {
          e.preventDefault();
          const dist = this.getTouchDistance(e.touches[0], e.touches[1]);
          if (this.pinchStartDist > 0) {
            this.setZoom(this.pinchStartZoom * (dist / this.pinchStartDist));
          }
        } else if (this.touchMode === 'pan' && e.touches.length === 1 && this.zoom > 1) {
          e.preventDefault();
          const pt = this.toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
          this.panX = pt.x - this.panStartX;
          this.panY = pt.y - this.panStartY;
          this.clampPan();
          this.applyViewportTransform();
        }
      },
      { passive: false }
    );

    this.el.stage.addEventListener(
      'touchend',
      (e) => {
        if (this.touchMode === 'swipe' && this.zoom === 1 && e.changedTouches.length > 0) {
          const pt = this.toLocalPoint(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
          const delta = pt.x - this.touchStartX;
          if (delta < -40) this.next();
          else if (delta > 40) this.prev();
        }
        if (e.touches.length === 0) {
          this.touchMode = null;
        } else if (e.touches.length === 1 && this.zoom > 1) {
          const pt = this.toLocalPoint(e.touches[0].clientX, e.touches[0].clientY);
          this.touchMode = 'pan';
          this.panStartX = pt.x - this.panX;
          this.panStartY = pt.y - this.panY;
        }
      },
      { passive: true }
    );

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prev();
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.setLeaf(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        this.goToPage(this.numPages);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        this.setZoom(this.zoom + 0.25);
      } else if (e.key === '-') {
        e.preventDefault();
        this.setZoom(this.zoom - 0.25);
      } else if (e.key === '0') {
        e.preventDefault();
        this.setZoom(1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        this.el.fullscreenBtn.click();
      }
    });
  }

  getTouchDistance(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  toLocalPoint(clientX, clientY) {
    if (!this.virtualLandscape) return { x: clientX, y: clientY };
    return { x: clientY, y: -clientX };
  }

  updateOrientationMode() {
    const vw = window.visualViewport?.width || window.innerWidth;
    const vh = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty('--vw', `${vw}px`);
    document.documentElement.style.setProperty('--vh', `${vh}px`);

    const isPortrait = vh > vw;
    const isMobilePortrait = isPortrait && ((this.isTouchDevice && vw <= 900) || vw <= 540);
    if (!isPortrait) {
      this.userDisabledVirtualLandscape = false;
    }

    const nextVirtual = isMobilePortrait && !this.userDisabledVirtualLandscape;
    const effW = nextVirtual ? vh : vw;
    const effH = nextVirtual ? vw : vh;
    const nextCompact = nextVirtual || (effW > effH && effH <= 540);

    this.virtualLandscape = nextVirtual;
    this.compactLandscape = nextCompact;

    document.body.classList.toggle('virtual-landscape', nextVirtual);
    document.body.classList.toggle('compact-landscape', nextCompact);

    if (this.el.orientToggleBtn) {
      this.el.orientToggleBtn.classList.toggle('hidden', !isMobilePortrait);
      this.el.orientToggleBtn.textContent = nextVirtual ? '📱 Portrait' : '📱 Landscape';
    }
  }

  applyTheme(theme) {
    document.body.dataset.theme = theme;
    localStorage.setItem('ynm11-buku-theme', theme);
    this.el.themeToggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  syncEditionUi() {
    const isGuru = this.edition.key === 'guru';
    this.el.edMuridBtn.classList.toggle('active', !isGuru);
    this.el.edGuruBtn.classList.toggle('active', isGuru);
    this.el.readerTitle.textContent = this.edition.title;
    document.title = `${this.edition.title} — MY IDENTITY: JESUS' DISCIPLE`;
    this.el.downloadPdfBtn.href = this.edition.pdfUrl;
    this.el.downloadPdfBtn.download = this.edition.pdfName;
  }

  switchEdition(editionKey) {
    const next = EDITIONS[editionKey];
    if (!next || next.key === this.edition.key) return;
    if (this.flipTimer) {
      clearTimeout(this.flipTimer);
      this.flipTimer = null;
    }
    this.edition = next;
    this.numPages = next.totalPages;
    this.pageAspect = next.aspect;
    this.currentLeaf = 0;
    this.flippingLeafIndex = -1;
    this.thumbsInitialized = false;
    this.preloadedUrls.clear();
    this.el.thumbList.innerHTML = '';

    const targetUrl = next.key === 'guru' ? '/buku/?edisi=guru' : '/buku/';
    try {
      window.history.replaceState(null, '', targetUrl);
    } catch {}

    this.setZoom(1);
    this.syncEditionUi();
    this.buildBookDom();
    this.updateLayoutSize();
    this.updatePositions();
    this.loadVisibleImages();
    this.preloadAdjacent();
    if (!this.el.thumbDrawer.classList.contains('hidden')) {
      this.ensureThumbnails();
    }
  }

  init() {
    this.applyTheme(localStorage.getItem('ynm11-buku-theme') || 'dark');
    this.updateOrientationMode();
    this.syncEditionUi();
    this.updateModeButton();
    this.buildBookDom();
    this.updateLayoutSize();
    this.updatePositions();
    this.syncZoomUi();
    this.loadVisibleImages();
    this.preloadAdjacent();
    this.el.loading.classList.add('hidden');
  }

  setSingleMode(enabled) {
    if (this.singleMode === enabled) return;
    const anchor = this.getCurrentAnchorPage();
    this.singleMode = enabled;
    this.updateModeButton();
    this.buildBookDom();
    this.updateLayoutSize();
    this.goToPage(anchor, { silent: true });
  }

  updateModeButton() {
    this.el.modeToggleBtn.textContent = this.singleMode ? '📄 1 Hal' : '📖 2 Hal';
  }

  buildBookDom() {
    this.el.book.innerHTML = '';
    this.leaves = [];
    this.pageSlots.clear();

    if (this.singleMode) {
      this.el.book.classList.add('single-mode');
      this.totalLeaves = this.numPages;

      for (let i = 0; i < this.numPages; i++) {
        const leaf = document.createElement('div');
        leaf.className = 'leaf';
        const front = this.createFaceElement('leaf-front', i + 1, () => this.next());
        const back = this.createFaceElement('leaf-back', null, () => this.prev());
        leaf.append(front, back);
        this.el.book.appendChild(leaf);
        this.leaves.push(leaf);
      }
      this.el.scrubber.min = '0';
      this.el.scrubber.max = String(Math.max(0, this.numPages - 1));
    } else {
      this.el.book.classList.remove('single-mode');
      this.totalLeaves = Math.ceil(this.numPages / 2);

      for (let i = 0; i < this.totalLeaves; i++) {
        const frontPage = i * 2 + 1;
        const backPage = i * 2 + 2 <= this.numPages ? i * 2 + 2 : null;
        const leaf = document.createElement('div');
        leaf.className = 'leaf';
        const front = this.createFaceElement('leaf-front', frontPage, () => this.next());
        const back = this.createFaceElement('leaf-back', backPage, () => this.prev());
        leaf.append(front, back);
        this.el.book.appendChild(leaf);
        this.leaves.push(leaf);
      }
      this.el.scrubber.min = '0';
      this.el.scrubber.max = String(this.totalLeaves);
    }

    this.el.jumpInput.max = String(this.numPages);
  }

  createFaceElement(faceClass, pageNum, onClickAction) {
    const face = document.createElement('div');
    face.className = `leaf-face ${faceClass}`;
    if (pageNum === null) {
      face.classList.add('is-blank');
    } else {
      face.classList.add('is-loading');
      const img = document.createElement('img');
      img.alt = `Halaman ${pageNum}`;
      img.decoding = 'async';
      img.draggable = false;
      face.appendChild(img);
      this.pageSlots.set(pageNum, { img, face, loaded: false });
    }
    face.addEventListener('click', (e) => {
      if (this.didPanMove || this.zoom > 1) return;
      e.stopPropagation();
      onClickAction();
    });
    return face;
  }

  updateLayoutSize() {
    const stageW = this.el.stage.clientWidth;
    const stageH = this.el.stage.clientHeight;
    const padX = this.compactLandscape ? 16 : 28;
    const padY = this.compactLandscape ? 12 : 24;
    const availW = Math.max(200, stageW - padX);
    const availH = Math.max(160, stageH - padY);

    if (this.singleMode) {
      let pageW = availW;
      let pageH = pageW / this.pageAspect;
      if (pageH > availH) {
        pageH = availH;
        pageW = pageH * this.pageAspect;
      }
      this.pageCssWidth = Math.floor(pageW);
      this.pageCssHeight = Math.floor(pageH);
      this.el.book.style.width = `${this.pageCssWidth}px`;
      this.el.book.style.height = `${this.pageCssHeight}px`;
    } else {
      const spreadAspect = this.pageAspect * 2;
      let spreadW = availW;
      let spreadH = spreadW / spreadAspect;
      if (spreadH > availH) {
        spreadH = availH;
        spreadW = spreadH * spreadAspect;
      }
      this.pageCssWidth = Math.floor(spreadW / 2);
      this.pageCssHeight = Math.floor(spreadH);
      this.el.book.style.width = `${this.pageCssWidth * 2}px`;
      this.el.book.style.height = `${this.pageCssHeight}px`;
    }
    this.clampPan();
    this.applyViewportTransform();
  }

  setLeaf(targetLeaf, { silent = false } = {}) {
    const maxIndex = this.singleMode ? this.numPages - 1 : this.totalLeaves;
    const clamped = Math.max(0, Math.min(maxIndex, targetLeaf));
    if (clamped === this.currentLeaf && !silent) return;

    const prevLeaf = this.currentLeaf;
    this.currentLeaf = clamped;

    if (Math.abs(clamped - prevLeaf) === 1) {
      this.flippingLeafIndex = clamped > prevLeaf ? prevLeaf : clamped;
      if (this.flipTimer) clearTimeout(this.flipTimer);
      this.flipTimer = setTimeout(() => {
        this.flippingLeafIndex = -1;
        this.updatePositions();
        this.preloadAdjacent();
      }, 480);
      if (!silent) this.playFlipSound();
    } else {
      this.flippingLeafIndex = -1;
      setTimeout(() => this.preloadAdjacent(), 80);
    }

    this.updatePositions();
    this.loadVisibleImages();
  }

  next() {
    const maxIndex = this.singleMode ? this.numPages - 1 : this.totalLeaves;
    if (this.currentLeaf < maxIndex) this.setLeaf(this.currentLeaf + 1);
  }

  prev() {
    if (this.currentLeaf > 0) this.setLeaf(this.currentLeaf - 1);
  }

  goToPage(pageNum, options = {}) {
    const p = Math.max(1, Math.min(this.numPages, Math.floor(pageNum)));
    if (this.singleMode) this.setLeaf(p - 1, options);
    else this.setLeaf(Math.floor(p / 2), options);
  }

  getCurrentAnchorPage() {
    if (this.singleMode) return this.currentLeaf + 1;
    if (this.currentLeaf === 0) return 1;
    return Math.min(this.numPages, this.currentLeaf * 2);
  }

  updatePositions() {
    const n = this.leaves.length;
    const minVis = this.singleMode ? this.currentLeaf - 1 : this.currentLeaf - 2;
    const maxVis = this.currentLeaf + 1;

    for (let i = 0; i < n; i++) {
      const leaf = this.leaves[i];
      const turned = i < this.currentLeaf;
      const isFlipping = i === this.flippingLeafIndex;
      const visible = (i >= minVis && i <= maxVis) || isFlipping;

      leaf.style.visibility = visible ? 'visible' : 'hidden';
      leaf.classList.toggle('is-flipping', isFlipping);

      let zOffset;
      if (isFlipping) {
        zOffset = (n + 6) * 0.6;
        leaf.style.zIndex = String(n + 10);
      } else if (turned) {
        zOffset = (i + 1) * 0.5;
        leaf.style.zIndex = String(i + 1);
      } else {
        zOffset = (n - i) * 0.5;
        leaf.style.zIndex = String(n - i);
      }

      const rot = turned ? -180 : 0;
      leaf.style.transform = `translateZ(${zOffset}px) rotateY(${rot}deg)`;
    }

    if (this.singleMode) {
      this.el.book.classList.remove('pos-front-closed', 'pos-open', 'pos-back-closed');
      this.el.prevBtn.disabled = this.currentLeaf <= 0;
      this.el.nextBtn.disabled = this.currentLeaf >= this.numPages - 1;
      const p = this.currentLeaf + 1;
      this.el.pageIndicator.textContent = `Hal. ${p} / ${this.numPages}`;
      this.el.jumpInput.value = String(p);
      this.el.scrubber.value = String(this.currentLeaf);
      this.highlightThumbnail(p);
    } else {
      this.el.book.classList.remove('pos-front-closed', 'pos-open', 'pos-back-closed');
      if (this.currentLeaf === 0) this.el.book.classList.add('pos-front-closed');
      else if (this.currentLeaf === this.totalLeaves) this.el.book.classList.add('pos-back-closed');
      else this.el.book.classList.add('pos-open');

      this.el.prevBtn.disabled = this.currentLeaf <= 0;
      this.el.nextBtn.disabled = this.currentLeaf >= this.totalLeaves;

      let label;
      let anchor = 1;
      if (this.currentLeaf === 0) {
        label = `Sampul Depan (1 / ${this.numPages})`;
      } else if (this.currentLeaf === this.totalLeaves) {
        anchor = this.numPages;
        label = `Sampul Belakang (${anchor} / ${this.numPages})`;
      } else {
        const leftPage = this.currentLeaf * 2;
        const rightPage = leftPage + 1;
        anchor = leftPage;
        label =
          rightPage <= this.numPages
            ? `Hal. ${leftPage}–${rightPage} / ${this.numPages}`
            : `Hal. ${leftPage} / ${this.numPages}`;
      }

      this.el.pageIndicator.textContent = label;
      this.el.jumpInput.value = String(anchor);
      this.el.scrubber.value = String(this.currentLeaf);
      this.highlightThumbnail(anchor);
    }
  }

  getPageWindow() {
    if (this.singleMode) {
      const p = this.currentLeaf + 1;
      return { start: Math.max(1, p - 2), end: Math.min(this.numPages, p + 2) };
    }
    const center = this.currentLeaf === 0 ? 1 : this.currentLeaf * 2;
    return { start: Math.max(1, center - 4), end: Math.min(this.numPages, center + 5) };
  }

  loadVisibleImages() {
    const { start, end } = this.getPageWindow();
    for (let p = start; p <= end; p++) {
      this.ensurePageImage(p);
    }
  }

  ensurePageImage(pageNum) {
    const slot = this.pageSlots.get(pageNum);
    if (!slot || slot.loaded) return;
    slot.loaded = true;
    const img = slot.img;
    const markReady = () => slot.face.classList.remove('is-loading');
    img.addEventListener('load', markReady, { once: true });
    img.addEventListener('error', markReady, { once: true });
    img.src = this.pageUrl(pageNum);
    if (img.complete) markReady();
  }

  preloadAdjacent() {
    const { start, end } = this.getPageWindow();
    const candidates = [];
    for (let p = Math.max(1, start - 2); p <= Math.min(this.numPages, end + 2); p++) {
      candidates.push(p);
    }
    for (const p of candidates) {
      const url = this.pageUrl(p);
      if (this.preloadedUrls.has(url)) continue;
      this.preloadedUrls.add(url);
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      img.decode?.().catch(() => {});
    }
  }

  ensureThumbnails() {
    if (this.thumbsInitialized) return;
    this.thumbsInitialized = true;
    this.el.thumbList.innerHTML = '';

    for (let p = 1; p <= this.numPages; p++) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'thumb-item';
      item.dataset.page = String(p);

      const img = document.createElement('img');
      img.src = this.thumbUrl(p);
      img.alt = `Hal. ${p}`;
      img.loading = 'lazy';
      img.decoding = 'async';

      const num = document.createElement('div');
      num.className = 'thumb-num';
      num.textContent = `Hal. ${p}`;

      item.append(img, num);
      item.addEventListener('click', () => {
        this.goToPage(p);
        if (this.compactLandscape) {
          this.el.thumbDrawer.classList.add('hidden');
          setTimeout(() => this.updateLayoutSize(), 30);
        }
      });
      this.el.thumbList.appendChild(item);
    }
    this.highlightThumbnail(this.getCurrentAnchorPage());
  }

  highlightThumbnail(pageNum) {
    if (!this.thumbsInitialized) return;
    this.el.thumbList.querySelectorAll('.thumb-item').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.page) === pageNum);
    });
  }

  setZoom(nextZoom) {
    const clamped = Math.max(1, Math.min(MAX_ZOOM, Math.round(nextZoom * 100) / 100));
    this.zoom = clamped;
    if (this.zoom <= 1) {
      this.panX = 0;
      this.panY = 0;
      this.el.stage.classList.remove('zoomed');
    } else {
      this.el.stage.classList.add('zoomed');
      this.clampPan();
    }
    this.syncZoomUi();
    this.applyViewportTransform();
  }

  syncZoomUi() {
    const pct = String(Math.round(this.zoom * 100));
    const sel = this.el.zoomSelect;
    let custom = sel.querySelector('option[data-custom="1"]');
    const hasPreset = Array.from(sel.options).some((opt) => !opt.dataset.custom && opt.value === pct);
    if (hasPreset) {
      if (custom) custom.remove();
      sel.value = pct;
    } else {
      if (!custom) {
        custom = document.createElement('option');
        custom.dataset.custom = '1';
        sel.appendChild(custom);
      }
      custom.value = pct;
      custom.textContent = `${pct}%`;
      sel.value = pct;
    }
    this.el.zoomOutBtn.disabled = this.zoom <= 1;
    this.el.zoomInBtn.disabled = this.zoom >= MAX_ZOOM;
    this.el.zoomResetBtn.disabled = this.zoom <= 1;
  }

  clampPan() {
    if (this.zoom <= 1) {
      this.panX = 0;
      this.panY = 0;
      return;
    }
    const stageW = this.el.stage.clientWidth;
    const stageH = this.el.stage.clientHeight;
    const bookW = this.singleMode ? this.pageCssWidth : this.pageCssWidth * 2;
    const bookH = this.pageCssHeight;
    const maxPanX = Math.max(100, (bookW * this.zoom - stageW) / 2 + 80);
    const maxPanY = Math.max(100, (bookH * this.zoom - stageH) / 2 + 80);
    this.panX = Math.max(-maxPanX, Math.min(maxPanX, this.panX));
    this.panY = Math.max(-maxPanY, Math.min(maxPanY, this.panY));
  }

  applyViewportTransform() {
    this.el.bookViewport.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
  }

  playFlipSound() {
    if (!this.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});

      const ctx = this.audioCtx;
      const duration = 0.12;
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI) * 0.16;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, ctx.currentTime);
      filter.Q.setValueAtTime(1.4, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    } catch {}
  }
}

const reader = new InstantWebpFlipbook({
  stage: document.getElementById('stage'),
  loading: document.getElementById('reader-loading'),
  bookViewport: document.getElementById('book-viewport'),
  book: document.getElementById('book'),
  readerTitle: document.getElementById('reader-title'),
  edMuridBtn: document.getElementById('ed-murid-btn'),
  edGuruBtn: document.getElementById('ed-guru-btn'),
  downloadPdfBtn: document.getElementById('download-pdf-btn'),
  prevBtn: document.getElementById('prev-btn'),
  nextBtn: document.getElementById('next-btn'),
  scrubber: document.getElementById('page-scrubber'),
  pageIndicator: document.getElementById('page-indicator'),
  jumpForm: document.getElementById('jump-form'),
  jumpInput: document.getElementById('jump-input'),
  modeToggleBtn: document.getElementById('mode-toggle-btn'),
  zoomOutBtn: document.getElementById('zoom-out-btn'),
  zoomSelect: document.getElementById('zoom-select'),
  zoomInBtn: document.getElementById('zoom-in-btn'),
  zoomResetBtn: document.getElementById('zoom-reset-btn'),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  drawerToggleBtn: document.getElementById('drawer-toggle-btn'),
  drawerCloseBtn: document.getElementById('drawer-close-btn'),
  thumbDrawer: document.getElementById('thumb-drawer'),
  thumbList: document.getElementById('thumb-list'),
  orientToggleBtn: document.getElementById('orient-toggle-btn'),
  fullscreenBtn: document.getElementById('fullscreen-btn'),
});

reader.init();
