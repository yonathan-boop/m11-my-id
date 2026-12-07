import * as THREE from '../vendor/three.module.js';

const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|software|microsoft basic render|mesa|direct3d11 warp/i;

function canUseFastHardwareWebGL() {
  if (window.__FORCE_CSS3D__ === true) return false;
  try {
    if (new URLSearchParams(window.location.search).get('css3d') === '1') return false;
  } catch { /* ignore */ }

  let probeCanvas;
  try {
    probeCanvas = document.createElement('canvas');
    const opts = {
      alpha: true,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true
    };
    const gl = probeCanvas.getContext('webgl2', opts) || probeCanvas.getContext('webgl', opts);
    if (!gl) return false;

    const glRenderer = String(gl.getParameter(gl.RENDERER) || '');
    if (SOFTWARE_RENDERER_RE.test(glRenderer)) {
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return false;
    }

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (SOFTWARE_RENDERER_RE.test(rendererStr)) {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        return false;
      }
    }
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

function createCrestTexture(imgUrl, onCrestLoaded) {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  function paint(img) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy * 0.8, 16, cx, cy, size * 0.5);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(1, '#091326');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
    ctx.stroke();

    if (img) {
      const badgeR = size * 0.31;
      const halo = ctx.createRadialGradient(cx, cy, badgeR * 0.3, cx, cy, badgeR * 1.15);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      halo.addColorStop(0.85, 'rgba(239, 246, 255, 0.94)');
      halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, badgeR * 1.12, 0, Math.PI * 2);
      ctx.fill();

      const drawSize = size * 0.52;
      ctx.drawImage(img, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
    }
    tex.needsUpdate = true;
  }

  paint(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    paint(img);
    if (typeof onCrestLoaded === 'function') onCrestLoaded();
  };
  img.src = imgUrl;

  return tex;
}

function initHero3D() {
  const track = document.getElementById('beranda');
  const canvas = document.getElementById('hero-3d-canvas');
  const stage = canvas ? canvas.parentElement : null;
  const heroTop = document.getElementById('hero-3d-top');
  const heroBottom = document.getElementById('hero-3d-bottom');
  const crestSlot = document.getElementById('hero-3d-crest-slot');
  const callouts = Array.from(document.querySelectorAll('.hero-3d-callout'));
  if (!track || !canvas || !stage) return;

  let stageW = Math.max(300, stage.clientWidth || window.innerWidth);
  let stageH = Math.max(300, stage.clientHeight || window.innerHeight);
  let slotOffsetYPx = 0;
  let slotMaxDiaPx = 176;
  let slotNdcY = 0;

  function measureCrestSlot() {
    const stageRect = stage.getBoundingClientRect();
    if (!stageRect.height) return;
    stageW = Math.max(300, Math.round(stageRect.width));
    stageH = Math.max(300, Math.round(stageRect.height));
    const maxCap = stageW >= 768 ? 186 : (stageW >= 561 ? 162 : 132);
    if (crestSlot) {
      const slotRect = crestSlot.getBoundingClientRect();
      const slotMidY = slotRect.top + slotRect.height * 0.5;
      const stageMidY = stageRect.top + stageRect.height * 0.5;
      slotOffsetYPx = slotMidY - stageMidY;
      const fitDia = Math.floor(slotRect.height * (stageW < 561 ? 0.76 : 0.72));
      const minFloor = slotRect.height < 112 ? Math.max(76, Math.floor(slotRect.height * 0.80)) : 96;
      slotMaxDiaPx = Math.max(minFloor, Math.min(maxCap, fitDia));
      slotNdcY = -((slotMidY - stageMidY) / (stageRect.height * 0.5));
    } else {
      slotOffsetYPx = isMobile ? 6 : 12;
      slotMaxDiaPx = Math.min(maxCap, isMobile ? 128 : 176);
      slotNdcY = isMobile ? -0.02 : -0.04;
    }
  }

  const reducedMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let prefersReduced = !!(reducedMq && reducedMq.matches);

  let scrollTarget = 0;
  let scrollLerp = 0;
  let pointerX = 0;
  let pointerY = 0;
  let targetPX = 0;
  let targetPY = 0;
  let userRotY = 0;
  let userRotX = 0;
  let spinVelY = 0;
  let spinVelX = 0;
  let pulseT = 0;
  let isDragging = false;
  let dragMoved = false;
  let downX = 0;
  let downY = 0;
  let lastPX = 0;
  let lastPY = 0;
  let isVisible = true;
  let isMobile = window.innerWidth < 768;
  let trackTop = 0;
  let totalScrollable = 1;
  let rafHandle = 0;
  let lastTime = 0;
  let lastDomP = -1;
  const calloutThresholds = callouts.map((el) => parseFloat(el.dataset.at || '0.3'));
  const calloutShown = callouts.map(() => false);
  const startClock = performance.now();

  function pxClamped(v) {
    return Math.max(-1, Math.min(1, v));
  }

  function updateHeroDom(p) {
    if (Math.abs(p - lastDomP) <= 0.0005) return;
    lastDomP = p;
    if (!prefersReduced && heroTop && heroBottom) {
      const fade = Math.max(0, 1 - p * 3.2);
      heroTop.style.opacity = fade.toFixed(3);
      heroTop.style.transform = `translate3d(0, ${(-p * 56).toFixed(1)}px, 0)`;
      heroTop.style.pointerEvents = fade > 0.25 ? '' : 'none';
      heroBottom.style.opacity = fade.toFixed(3);
      heroBottom.style.transform = `translate3d(0, ${(p * 40).toFixed(1)}px, 0)`;
      heroBottom.style.pointerEvents = fade > 0.25 ? 'auto' : 'none';
    }
    for (let ci = 0; ci < callouts.length; ci++) {
      const shown = !prefersReduced && p >= calloutThresholds[ci];
      if (shown !== calloutShown[ci]) {
        calloutShown[ci] = shown;
        callouts[ci].classList.toggle('is-shown', shown);
      }
    }
  }

  function resetHeroDomForReduced() {
    lastDomP = -1;
    if (heroTop) {
      heroTop.style.opacity = '';
      heroTop.style.transform = '';
      heroTop.style.pointerEvents = '';
    }
    if (heroBottom) {
      heroBottom.style.opacity = '';
      heroBottom.style.transform = '';
      heroBottom.style.pointerEvents = '';
    }
    for (let ci = 0; ci < callouts.length; ci++) {
      calloutShown[ci] = false;
      callouts[ci].classList.remove('is-shown');
    }
  }

  function computeScroll() {
    if (prefersReduced) {
      scrollTarget = 0;
      return;
    }
    const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const passed = Math.min(totalScrollable, Math.max(0, scrollY - trackTop));
    scrollTarget = passed / totalScrollable;
  }

  function measureTrack() {
    const w = Math.max(300, stage.clientWidth || window.innerWidth);
    isMobile = w < 768;
    const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    trackTop = track.getBoundingClientRect().top + scrollY;
    totalScrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    measureCrestSlot();
  }

  /* ======================================================================
     MODE A: Pure CSS 3D Medallion Engine (60-144 FPS Zero-WebGL Overhead)
     ====================================================================== */
  let cssEl = null;
  let cssRig = null;
  let cssCoin = null;
  let cssRing1 = null;
  let cssRing2 = null;
  let cssPulse = null;
  let activeMode = 'none'; // 'webgl' | 'css3d'
  let webglDisposeFn = null;
  let webglResizeFn = null;
  let activeRenderStaticFn = null;
  let activeFrameFn = null;

  function mountCss3D() {
    if (activeMode === 'css3d') return;
    if (webglDisposeFn) {
      webglDisposeFn();
      webglDisposeFn = null;
    }
    canvas.classList.add('is-hidden');
    activeMode = 'css3d';
    window.hero3DMode = 'css3d';
    window.isHero3DReady = true;

    if (!cssEl) {
      cssEl = document.createElement('div');
      cssEl.className = 'hero-css3d-stage';
      cssEl.setAttribute('aria-hidden', 'true');
      cssEl.innerHTML =
        '<div class="hero-css3d-rig">' +
          '<div class="hero-css3d-ring hero-css3d-ring--gold"></div>' +
          '<div class="hero-css3d-ring hero-css3d-ring--blue"></div>' +
          '<div class="hero-css3d-pulse"></div>' +
          '<div class="hero-css3d-coin">' +
            '<div class="hero-css3d-edge"></div>' +
            '<div class="hero-css3d-face hero-css3d-face--front"><div class="hero-css3d-crest-halo"><img src="assets/images/Picture1.png" alt=""></div></div>' +
            '<div class="hero-css3d-face hero-css3d-face--back"><div class="hero-css3d-crest-halo"><img src="assets/images/Picture1.png" alt=""></div></div>' +
          '</div>' +
        '</div>';
      stage.insertBefore(cssEl, canvas.nextSibling);
      cssRig = cssEl.querySelector('.hero-css3d-rig');
      cssCoin = cssEl.querySelector('.hero-css3d-coin');
      cssRing1 = cssEl.querySelector('.hero-css3d-ring--gold');
      cssRing2 = cssEl.querySelector('.hero-css3d-ring--blue');
      cssPulse = cssEl.querySelector('.hero-css3d-pulse');

      cssEl.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        isDragging = true;
        dragMoved = false;
        downX = e.clientX;
        downY = e.clientY;
        lastPX = e.clientX;
        lastPY = e.clientY;
        cssEl.classList.add('is-grabbing');
      }, { passive: true });
    }

    function applyCssTransform(p, t) {
      const yShift = slotOffsetYPx * (1 - Math.min(1, p * 2.2)) + (prefersReduced ? 0 : Math.sin(t * 1.4) * 4);
      const baseScale = slotMaxDiaPx / 176;
      const scale = baseScale * (1 + Math.sin(p * Math.PI) * 0.14);
      if (cssRig) {
        cssRig.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }
      const rotYDeg = (p * 360) + (userRotY * 57.2958) + (prefersReduced ? 0 : pxClamped(pointerX) * 14 + Math.sin(t * 0.6) * 4);
      const rotXDeg = Math.max(-24, Math.min(24, (userRotX * 57.2958) - (prefersReduced ? 0 : pxClamped(pointerY) * 7) + Math.sin(p * Math.PI) * 8));
      if (cssCoin) {
        cssCoin.style.transform = `rotateX(${rotXDeg.toFixed(2)}deg) rotateY(${rotYDeg.toFixed(2)}deg)`;
      }
      if (cssRing1) {
        const r1z = prefersReduced ? 0 : (t * 16 + p * 90);
        cssRing1.style.transform = `translateZ(-22px) rotateZ(${r1z.toFixed(1)}deg)`;
      }
      if (cssRing2) {
        const r2z = prefersReduced ? 0 : (-t * 12 - p * 75);
        cssRing2.style.transform = `translateZ(-28px) rotateZ(${r2z.toFixed(1)}deg)`;
      }
    }

    activeRenderStaticFn = function () {
      resetHeroDomForReduced();
      applyCssTransform(0, 0);
    };

    activeFrameFn = function (dt, t, p) {
      applyCssTransform(p, t);
      updateHeroDom(p);
    };

    if (prefersReduced) {
      activeRenderStaticFn();
    } else {
      startLoop();
    }
  }

  /* ======================================================================
     MODE B: Ultra-Light Hardware WebGL (with Runtime Frame-Time Watchdog)
     ====================================================================== */
  function tryMountWebGL() {
    if (!canUseFastHardwareWebGL()) {
      mountCss3D();
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: window.innerWidth < 768,
        alpha: true,
        depth: true,
        stencil: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: true
      });
    } catch {
      mountCss3D();
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 0, 6.2);

    const ambLight = new THREE.HemisphereLight(0xfffbeb, 0x1e3a8a, 1.35);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xfff3d6, 1.85);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde68a, 1.0);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    const goldMat = new THREE.MeshPhongMaterial({
      color: 0xf59e0b,
      specular: 0xfff3c4,
      shininess: 95
    });
    const sapphireMat = new THREE.MeshPhongMaterial({
      color: 0x1e3a8a,
      specular: 0x93c5fd,
      shininess: 65
    });

    const medallion = new THREE.Group();
    root.add(medallion);

    const rimGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.18, 32);
    rimGeo.rotateX(Math.PI / 2);
    medallion.add(new THREE.Mesh(rimGeo, goldMat));

    const outerTorusGeo = new THREE.TorusGeometry(1.42, 0.055, 10, 36);
    const outerTorus = new THREE.Mesh(outerTorusGeo, goldMat);
    outerTorus.position.z = 0.09;
    medallion.add(outerTorus);

    const backTorus = outerTorus.clone();
    backTorus.position.z = -0.09;
    medallion.add(backTorus);

    const crestTex = createCrestTexture('assets/images/Picture1.png', () => {
      if (prefersReduced && activeMode === 'webgl' && typeof activeRenderStaticFn === 'function') {
        activeRenderStaticFn();
      }
    });
    const faceMat = new THREE.MeshPhongMaterial({
      map: crestTex,
      specular: 0x475569,
      shininess: 35
    });

    const faceGeo = new THREE.CircleGeometry(1.34, 32);
    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = 0.096;
    medallion.add(frontFace);

    const backFace = new THREE.Mesh(faceGeo, faceMat);
    backFace.position.z = -0.096;
    backFace.rotation.y = Math.PI;
    medallion.add(backFace);

    const ring1Geo = new THREE.TorusGeometry(1.66, 0.022, 8, 40);
    const ring1 = new THREE.Mesh(ring1Geo, goldMat);
    ring1.position.z = -0.22;
    root.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(1.88, 0.015, 8, 40);
    const ring2 = new THREE.Mesh(ring2Geo, sapphireMat);
    ring2.position.z = -0.28;
    root.add(ring2);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0
    });
    const pulseGeo = new THREE.TorusGeometry(1.48, 0.032, 8, 36);
    const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
    pulseRing.visible = false;
    root.add(pulseRing);

    let lastStageW = 0;
    let lastStageH = 0;
    let cachedFit = { camZ: 6.1, worldY: 0, baseScale: 0.34 };

    function computeWorldFit() {
      const h = Math.max(300, stageH);
      const camZ = isMobile ? 7.0 : 6.1;
      const visH = 2 * Math.tan((42 * Math.PI) / 360) * camZ;
      const worldY = slotNdcY * (visH * 0.5);
      const worldDia = (slotMaxDiaPx / h) * visH;
      const baseScale = Math.max(0.22, Math.min(0.46, worldDia / 3.25));
      return { camZ, worldY, baseScale };
    }

    function resizeWebGL() {
      const w = Math.max(300, stageW);
      const h = Math.max(300, stageH);
      isMobile = w < 768;
      if (w !== lastStageW || h !== lastStageH) {
        lastStageW = w;
        lastStageH = h;
        const capDpr = w >= 768 ? 1.0 : 1.25;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, capDpr));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      cachedFit = computeWorldFit();
    }

    webglResizeFn = resizeWebGL;
    resizeWebGL();
    activeMode = 'webgl';
    window.hero3DMode = 'webgl';
    window.isHero3DReady = true;

    let wdFrames = 0;
    let wdRenderSum = 0;
    let wdDeltaSum = 0;
    let wdDone = false;

    webglDisposeFn = function () {
      stopLoop();
      webglResizeFn = null;
      rimGeo.dispose();
      outerTorusGeo.dispose();
      faceGeo.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      pulseGeo.dispose();
      goldMat.dispose();
      sapphireMat.dispose();
      faceMat.dispose();
      pulseMat.dispose();
      crestTex.dispose();
      renderer.dispose();
    };

    activeRenderStaticFn = function () {
      measureCrestSlot();
      resizeWebGL();
      const fit = cachedFit;
      root.scale.setScalar(fit.baseScale);
      root.position.y = fit.worldY;
      medallion.rotation.y = userRotY;
      medallion.rotation.x = Math.max(-0.42, Math.min(0.42, userRotX));
      ring1.rotation.set(0, 0, 0);
      ring2.rotation.set(0, 0, 0);
      pulseRing.visible = false;
      pulseMat.opacity = 0;
      camera.position.z = fit.camZ;
      resetHeroDomForReduced();
      renderer.render(scene, camera);
    };

    activeFrameFn = function (dt, t, p, rawDeltaMs) {
      const fit = cachedFit;
      const zoomScale = fit.baseScale * (1 + Math.sin(p * Math.PI) * 0.14);
      root.scale.setScalar(zoomScale);
      const yMid = 0.02;
      root.position.y = fit.worldY + (yMid - fit.worldY) * Math.min(1, p * 2.2) + Math.sin(t * 1.4) * 0.04;

      medallion.rotation.y = p * Math.PI * 2 + userRotY + pxClamped(pointerX) * 0.24 + Math.sin(t * 0.6) * 0.07;
      medallion.rotation.x = Math.max(-0.42, Math.min(0.42, userRotX - pxClamped(pointerY) * 0.12 + Math.sin(p * Math.PI) * 0.14));

      ring1.rotation.set(0, 0, t * 0.35 + p * 1.8);
      ring2.rotation.set(0, 0, -t * 0.24 - p * 1.4);

      if (pulseT > 0.01) {
        pulseRing.visible = true;
        pulseT *= Math.pow(0.93, dt * 60);
        pulseRing.scale.setScalar(1 + (1 - pulseT) * 1.15);
        pulseMat.opacity = pulseT * 0.85;
      } else {
        pulseRing.visible = false;
        pulseMat.opacity = 0;
      }

      camera.position.z = fit.camZ - Math.sin(p * Math.PI) * 0.45;
      updateHeroDom(p);

      const t0 = performance.now();
      renderer.render(scene, camera);
      const renderMs = performance.now() - t0;

      // Runtime Frame-Time Watchdog: drop WebGL if slow on desktop Chrome
      if (!wdDone && rawDeltaMs > 0 && rawDeltaMs < 250) {
        wdFrames++;
        if (wdFrames > 3) {
          wdRenderSum += renderMs;
          wdDeltaSum += rawDeltaMs;
        }
        if (wdFrames >= 18) {
          wdDone = true;
          const avgRender = wdRenderSum / 15;
          const avgDelta = wdDeltaSum / 15;
          if (avgRender > 12 || avgDelta > 30) {
            mountCss3D();
          }
        }
      }
    };

    if (prefersReduced) {
      activeRenderStaticFn();
    } else {
      startLoop();
    }
  }

  /* ======================================================================
     SHARED LOOP, POINTER & LIFECYCLE MANAGEMENT
     ====================================================================== */
  function stopLoop() {
    if (rafHandle) {
      cancelAnimationFrame(rafHandle);
      rafHandle = 0;
    }
    lastTime = 0;
  }

  function frame(now) {
    if (prefersReduced || !isVisible || document.hidden || !activeFrameFn) {
      rafHandle = 0;
      lastTime = 0;
      if (prefersReduced && activeRenderStaticFn) activeRenderStaticFn();
      return;
    }
    rafHandle = requestAnimationFrame(frame);

    const rawDeltaMs = lastTime ? (now - lastTime) : 16.6;
    const dt = lastTime ? Math.min(0.05, Math.max(0.004, rawDeltaMs * 0.001)) : 0.016;
    lastTime = now;

    const scrollAlpha = 1 - Math.exp(-22 * dt);
    const pointerAlpha = 1 - Math.exp(-12 * dt);
    const spinDecay = Math.pow(0.94, dt * 60);
    const tiltDecay = Math.pow(0.92, dt * 60);
    const spinXDecay = Math.pow(0.90, dt * 60);

    scrollLerp += (scrollTarget - scrollLerp) * scrollAlpha;
    if (Math.abs(scrollTarget - scrollLerp) < 0.0005) scrollLerp = scrollTarget;
    pointerX += (targetPX - pointerX) * pointerAlpha;
    pointerY += (targetPY - pointerY) * pointerAlpha;

    if (!isDragging) {
      userRotY += spinVelY;
      spinVelY *= spinDecay;
      userRotX = Math.max(-0.55, Math.min(0.55, (userRotX + spinVelX) * tiltDecay));
      spinVelX *= spinXDecay;
    }

    const p = scrollLerp;
    const t = (now - startClock) * 0.001;
    activeFrameFn(dt, t, p, rawDeltaMs);
  }

  function startLoop() {
    if (prefersReduced) {
      stopLoop();
      if (activeRenderStaticFn) activeRenderStaticFn();
      return;
    }
    if (!rafHandle && isVisible && !document.hidden) {
      lastTime = 0;
      computeScroll();
      rafHandle = requestAnimationFrame(frame);
    }
  }

  function handleViewportChange() {
    measureTrack();
    if (typeof webglResizeFn === 'function') webglResizeFn();
    computeScroll();
    if (prefersReduced && activeRenderStaticFn) activeRenderStaticFn();
  }

  window.addEventListener('scroll', computeScroll, { passive: true });
  window.addEventListener('resize', handleViewportChange, { passive: true });
  window.addEventListener('orientationchange', () => {
    handleViewportChange();
    requestAnimationFrame(handleViewportChange);
  }, { passive: true });
  window.addEventListener('load', handleViewportChange, { passive: true });

  window.addEventListener('pointermove', (e) => {
    targetPX = ((e.clientX / window.innerWidth) - 0.5) * 2;
    targetPY = ((e.clientY / window.innerHeight) - 0.5) * 2;
    if (!isDragging) return;
    const dx = e.clientX - lastPX;
    const dy = e.clientY - lastPY;
    lastPX = e.clientX;
    lastPY = e.clientY;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) dragMoved = true;
    spinVelY = dx * 0.0085;
    spinVelX = dy * 0.005;
    userRotY += spinVelY;
    userRotX = Math.max(-0.55, Math.min(0.55, userRotX + spinVelX));
    if (prefersReduced && activeRenderStaticFn) {
      spinVelY = 0;
      spinVelX = 0;
      activeRenderStaticFn();
    }
  }, { passive: true });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    isDragging = true;
    dragMoved = false;
    downX = e.clientX;
    downY = e.clientY;
    lastPX = e.clientX;
    lastPY = e.clientY;
    canvas.classList.add('is-grabbing');
  }, { passive: true });

  function endCanvasDrag(isCancel) {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove('is-grabbing');
    if (cssEl) cssEl.classList.remove('is-grabbing');
    if (!isCancel && !dragMoved) {
      if (prefersReduced) {
        userRotY += 0.35;
        if (activeRenderStaticFn) activeRenderStaticFn();
      } else {
        spinVelY += 0.24;
        pulseT = 1.0;
        if (cssPulse) {
          cssPulse.classList.remove('is-pulsing');
          void cssPulse.offsetWidth;
          cssPulse.classList.add('is-pulsing');
        }
      }
    }
  }
  window.addEventListener('pointerup', () => endCanvasDrag(false), { passive: true });
  window.addEventListener('pointercancel', () => endCanvasDrag(true), { passive: true });

  if (reducedMq) {
    const onMotionChange = (e) => {
      prefersReduced = !!(e && e.matches);
      if (prefersReduced) {
        stopLoop();
        scrollTarget = 0;
        scrollLerp = 0;
        if (activeRenderStaticFn) activeRenderStaticFn();
      } else {
        startLoop();
      }
    };
    if (typeof reducedMq.addEventListener === 'function') {
      reducedMq.addEventListener('change', onMotionChange);
    } else if (typeof reducedMq.addListener === 'function') {
      reducedMq.addListener(onMotionChange);
    }
  }

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      isVisible = !!(entries[0] && entries[0].isIntersecting);
      if (isVisible) startLoop();
      else stopLoop();
    }, { threshold: 0.01 });
    obs.observe(track);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  measureTrack();
  computeScroll();
  tryMountWebGL();
  requestAnimationFrame(handleViewportChange);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHero3D);
} else {
  initHero3D();
}
