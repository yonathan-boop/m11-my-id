import * as THREE from '../vendor/three.module.js';

function createStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x091326);

  const panels = [
    { pos: [6, 7, 6], scale: [8, 8, 1], color: 0xffe4b5, intensity: 4.5 },
    { pos: [-7, 3, 5], scale: [7, 10, 1], color: 0x93c5fd, intensity: 3.2 },
    { pos: [0, -6, 3], scale: [14, 14, 1], color: 0x1e3a8a, intensity: 1.4 },
    { pos: [0, 6, -6], scale: [10, 6, 1], color: 0xfbbf24, intensity: 3.8 },
    { pos: [-5, -3, -5], scale: [6, 6, 1], color: 0x38bdf8, intensity: 2.0 }
  ];

  const geo = new THREE.PlaneGeometry(1, 1);
  panels.forEach((cfg) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cfg.color).multiplyScalar(cfg.intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    mesh.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  });

  const target = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  geo.dispose();
  return target.texture;
}

function createCrestTexture(imgUrl) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  function paint(img) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy * 0.8, 20, cx, cy, size * 0.5);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(1, '#091326');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
    ctx.stroke();

    if (img) {
      const badgeR = size * 0.31;
      const halo = ctx.createRadialGradient(cx, cy, badgeR * 0.3, cx, cy, badgeR * 1.15);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      halo.addColorStop(0.85, 'rgba(239, 246, 255, 0.92)');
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
  img.onload = () => paint(img);
  img.src = imgUrl;

  return tex;
}

function createSnowflakeTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const halo = ctx.createRadialGradient(c, c, 2, c, c, c);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  halo.addColorStop(0.35, 'rgba(224, 242, 254, 0.45)');
  halo.addColorStop(1, 'rgba(224, 242, 254, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.1;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.moveTo(0, -11);
    ctx.lineTo(-5.5, -16);
    ctx.moveTo(0, -11);
    ctx.lineTo(5.5, -16);
    ctx.moveTo(0, -18);
    ctx.lineTo(-4, -22);
    ctx.moveTo(0, -18);
    ctx.lineTo(4, -22);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftSnowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 1, c, c, c);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.45, 'rgba(224, 242, 254, 0.4)');
  grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function initHero3D() {
  const track = document.getElementById('beranda');
  const canvas = document.getElementById('hero-3d-canvas');
  const heroTop = document.getElementById('hero-3d-top');
  const heroBottom = document.getElementById('hero-3d-bottom');
  const callouts = Array.from(document.querySelectorAll('.hero-3d-callout'));
  if (!track || !canvas) return;

  const prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return;
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.environment = createStudioEnv(renderer);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0.08, 6.2);

  const keyLight = new THREE.DirectionalLight(0xfff3d6, 2.2);
  keyLight.position.set(4, 5, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.8);
  rimLight.position.set(-5, -2, -4);
  scene.add(rimLight);

  const root = new THREE.Group();
  scene.add(root);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.92,
    roughness: 0.16
  });
  const sapphireMat = new THREE.MeshStandardMaterial({
    color: 0x102a6b,
    metalness: 0.35,
    roughness: 0.25
  });

  const medallion = new THREE.Group();
  root.add(medallion);

  const rimGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.18, 48);
  rimGeo.rotateX(Math.PI / 2);
  medallion.add(new THREE.Mesh(rimGeo, goldMat));

  const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.055, 16, 56), goldMat);
  outerTorus.position.z = 0.09;
  medallion.add(outerTorus);

  const backTorus = outerTorus.clone();
  backTorus.position.z = -0.09;
  medallion.add(backTorus);

  const crestTex = createCrestTexture('assets/images/Picture1.png');
  const faceMat = new THREE.MeshStandardMaterial({
    map: crestTex,
    metalness: 0.2,
    roughness: 0.22
  });

  const faceGeo = new THREE.CircleGeometry(1.34, 48);
  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.z = 0.096;
  medallion.add(frontFace);

  const backFace = new THREE.Mesh(faceGeo, faceMat);
  backFace.position.z = -0.096;
  backFace.rotation.y = Math.PI;
  medallion.add(backFace);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.022, 12, 64), goldMat);
  ring1.rotation.set(0.55, 0.3, 0);
  root.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.016, 12, 64), sapphireMat);
  ring2.rotation.set(-0.65, -0.4, 0.2);
  root.add(ring2);

  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0
  });
  const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.032, 12, 64), pulseMat);
  pulseRing.visible = false;
  root.add(pulseRing);

  const snowFlakeTex = createSnowflakeTexture();
  const softSnowTex = createSoftSnowTexture();

  function createSnowLayer(count, opts) {
    const pos = new Float32Array(count * 3);
    const baseX = new Float32Array(count);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);
    const swayAmp = new Float32Array(count);
    const swayFreq = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() * 2 - 1) * opts.xHalf;
      const y = opts.yBottom + Math.random() * (opts.yTop - opts.yBottom);
      const z = opts.zMin + Math.random() * (opts.zMax - opts.zMin);
      baseX[i] = x;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      speed[i] = opts.speedMin + Math.random() * (opts.speedMax - opts.speedMin);
      phase[i] = Math.random() * Math.PI * 2;
      swayAmp[i] = opts.swayMin + Math.random() * (opts.swayMax - opts.swayMin);
      swayFreq[i] = opts.freqMin + Math.random() * (opts.freqMax - opts.freqMin);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: opts.color,
      size: opts.size,
      map: opts.map,
      transparent: true,
      opacity: opts.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    return {
      points,
      geo,
      pos,
      baseX,
      speed,
      phase,
      swayAmp,
      swayFreq,
      count,
      xHalf: opts.xHalf,
      yTop: opts.yTop,
      yBottom: opts.yBottom
    };
  }

  const snowCrystals = createSnowLayer(60, {
    size: 0.24,
    map: snowFlakeTex,
    color: 0xffffff,
    opacity: 0.92,
    xHalf: 5.6,
    yTop: 3.4,
    yBottom: -3.4,
    zMin: -1.8,
    zMax: 1.8,
    speedMin: 0.36,
    speedMax: 0.72,
    swayMin: 0.16,
    swayMax: 0.38,
    freqMin: 0.6,
    freqMax: 1.3
  });

  const snowFlurries = createSnowLayer(90, {
    size: 0.11,
    map: softSnowTex,
    color: 0xe0f2fe,
    opacity: 0.68,
    xHalf: 6.4,
    yTop: 3.6,
    yBottom: -3.6,
    zMin: -3.4,
    zMax: 0.8,
    speedMin: 0.22,
    speedMax: 0.48,
    swayMin: 0.10,
    swayMax: 0.24,
    freqMin: 0.4,
    freqMax: 1.0
  });

  const snowGlints = createSnowLayer(24, {
    size: 0.09,
    map: softSnowTex,
    color: 0xfde68a,
    opacity: 0.58,
    xHalf: 5.8,
    yTop: 3.4,
    yBottom: -3.4,
    zMin: -2.4,
    zMax: 1.2,
    speedMin: 0.16,
    speedMax: 0.34,
    swayMin: 0.12,
    swayMax: 0.28,
    freqMin: 0.5,
    freqMax: 1.1
  });

  function updateSnow(layer, dt, t, windX) {
    if (prefersReduced) return;
    const { pos, baseX, speed, phase, swayAmp, swayFreq, count, xHalf, yTop, yBottom } = layer;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      let y = pos[idx + 1] - speed[i] * dt;
      if (y < yBottom) {
        y = yTop;
        baseX[i] = (Math.random() * 2 - 1) * xHalf;
      }
      baseX[i] += windX * dt * 0.65;
      if (baseX[i] > xHalf) baseX[i] -= xHalf * 2;
      else if (baseX[i] < -xHalf) baseX[i] += xHalf * 2;

      pos[idx] = baseX[i] + Math.sin(t * swayFreq[i] + phase[i]) * swayAmp[i];
      pos[idx + 1] = y;
    }
    layer.geo.attributes.position.needsUpdate = true;
  }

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

  function computeScroll() {
    if (prefersReduced) {
      scrollTarget = 0;
      return;
    }
    const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const passed = Math.min(totalScrollable, Math.max(0, scrollY - trackTop));
    scrollTarget = passed / totalScrollable;
  }

  function resize() {
    const stage = canvas.parentElement;
    const w = Math.max(300, stage ? stage.clientWidth : window.innerWidth);
    const h = Math.max(300, stage ? stage.clientHeight : window.innerHeight);
    isMobile = w < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w >= 1024 ? 1.25 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    trackTop = track.getBoundingClientRect().top + scrollY;
    totalScrollable = Math.max(1, track.offsetHeight - window.innerHeight);
  }

  window.addEventListener('scroll', computeScroll, { passive: true });
  window.addEventListener('resize', () => {
    resize();
    computeScroll();
  }, { passive: true });
  window.addEventListener('load', () => {
    resize();
    computeScroll();
  }, { passive: true });
  window.addEventListener('pointermove', (e) => {
    targetPX = ((e.clientX / window.innerWidth) - 0.5) * 2;
    targetPY = ((e.clientY / window.innerHeight) - 0.5) * 2;
    if (!isDragging || prefersReduced) return;
    const dx = e.clientX - lastPX;
    const dy = e.clientY - lastPY;
    lastPX = e.clientX;
    lastPY = e.clientY;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) dragMoved = true;
    spinVelY = dx * 0.0085;
    spinVelX = dy * 0.005;
    userRotY += spinVelY;
    userRotX = Math.max(-0.55, Math.min(0.55, userRotX + spinVelX));
  }, { passive: true });

  canvas.addEventListener('pointerdown', (e) => {
    if (prefersReduced || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
    if (!isCancel && !dragMoved && !prefersReduced) {
      spinVelY += 0.24;
      pulseT = 1.0;
    }
  }
  window.addEventListener('pointerup', () => endCanvasDrag(false), { passive: true });
  window.addEventListener('pointercancel', () => endCanvasDrag(true), { passive: true });

  function stopLoop() {
    if (rafHandle) {
      cancelAnimationFrame(rafHandle);
      rafHandle = 0;
    }
    lastTime = 0;
  }

  function startLoop() {
    if (!rafHandle && isVisible && !document.hidden) {
      lastTime = 0;
      computeScroll();
      rafHandle = requestAnimationFrame(frame);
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

  resize();
  computeScroll();

  function frame(now) {
    if (!isVisible || document.hidden) {
      rafHandle = 0;
      lastTime = 0;
      return;
    }
    rafHandle = requestAnimationFrame(frame);

    const dt = lastTime ? Math.min(0.05, Math.max(0.004, (now - lastTime) * 0.001)) : 0.016;
    lastTime = now;
    const scrollAlpha = 1 - Math.exp(-24 * dt);
    const pointerAlpha = 1 - Math.exp(-14 * dt);
    const spinDecay = Math.pow(0.94, dt * 60);
    const tiltDecay = Math.pow(0.92, dt * 60);
    const spinXDecay = Math.pow(0.90, dt * 60);
    const pulseDecay = Math.pow(0.93, dt * 60);

    scrollLerp += (scrollTarget - scrollLerp) * scrollAlpha;
    if (Math.abs(scrollTarget - scrollLerp) < 0.0005) scrollLerp = scrollTarget;
    pointerX += (targetPX - pointerX) * pointerAlpha;
    pointerY += (targetPY - pointerY) * pointerAlpha;

    const p = prefersReduced ? 0 : scrollLerp;
    const t = prefersReduced ? 0 : (now - startClock) * 0.001;

    // Subtle lower Y offset at p=0 so gyro-rings never touch hero headline
    const baseScale = isMobile ? 0.35 : 0.504;
    const zoomScale = baseScale * (1 + Math.sin(p * Math.PI) * 0.08);
    root.scale.setScalar(zoomScale);
    const yStart = isMobile ? -0.08 : -0.22;
    const yMid = isMobile ? 0.14 : 0.02;
    root.position.y = yStart + (yMid - yStart) * Math.min(1, p * 2.2) + Math.sin(t * 1.4) * 0.05;

    if (!isDragging) {
      userRotY += spinVelY;
      spinVelY *= spinDecay;
      userRotX = Math.max(-0.55, Math.min(0.55, (userRotX + spinVelX) * tiltDecay));
      spinVelX *= spinXDecay;
    }

    medallion.rotation.y = p * Math.PI * 2 + userRotY + pxClamped(pointerX) * 0.26 + Math.sin(t * 0.6) * 0.07;
    medallion.rotation.x = Math.max(-0.55, Math.min(0.55, userRotX - pxClamped(pointerY) * 0.14 + Math.sin(p * Math.PI) * 0.16));

    ring1.rotation.z = t * 0.35 + p * 2.2;
    ring1.rotation.x = 0.55 + p * 0.65;
    ring2.rotation.z = -t * 0.25 - p * 1.8;
    ring2.rotation.y = -0.4 + p * 0.8;

    if (pulseT > 0.01) {
      pulseRing.visible = true;
      pulseT *= pulseDecay;
      pulseRing.scale.setScalar(1 + (1 - pulseT) * 1.15);
      pulseMat.opacity = pulseT * 0.85;
    } else {
      pulseRing.visible = false;
      pulseMat.opacity = 0;
    }

    updateSnow(snowCrystals, dt, t, pointerX * 0.35 + pulseT * 0.45);
    updateSnow(snowFlurries, dt, t, pointerX * 0.18 + pulseT * 0.2);
    updateSnow(snowGlints, dt, t, pointerX * 0.22 + pulseT * 0.3);
    snowCrystals.points.rotation.y = p * 0.25;
    snowFlurries.points.rotation.y = p * 0.12;
    snowGlints.points.rotation.y = p * 0.18;
    camera.position.z = (isMobile ? 7.0 : 6.1) - Math.sin(p * Math.PI) * 0.55;

    if (Math.abs(p - lastDomP) > 0.0005) {
      lastDomP = p;
      if (!prefersReduced && heroTop && heroBottom) {
        const fade = Math.max(0, 1 - p * 3.2);
        heroTop.style.opacity = fade.toFixed(3);
        heroTop.style.transform = `translate3d(0, ${(-p * 60).toFixed(1)}px, 0)`;
        heroTop.style.pointerEvents = fade > 0.25 ? '' : 'none';
        heroBottom.style.opacity = fade.toFixed(3);
        heroBottom.style.transform = `translate3d(0, ${(p * 42).toFixed(1)}px, 0)`;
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

    renderer.render(scene, camera);
  }

  function pxClamped(v) {
    return Math.max(-1, Math.min(1, v));
  }

  startLoop();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHero3D);
} else {
  initHero3D();
}
