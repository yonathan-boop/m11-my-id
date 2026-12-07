'use strict';

// Shared behavior for the static school subpages (NOT loaded on index.html).
// Content and links work without JS.
const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function isReducedMotion() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function toggleTheme() {
  const mode = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = mode;
  try { localStorage.setItem('m11-theme', mode); } catch (_) {}
  syncTheme();
}

const ICON_SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.2M12 19.3v2.2M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2.5 12h2.2M19.3 12h2.2M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56"/></svg>';
const ICON_MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function syncTheme() {
  const button = document.getElementById('theme-toggle');
  if (!button) return;
  const dark = document.documentElement.dataset.theme === 'dark';
  button.innerHTML = dark ? ICON_SUN_SVG : ICON_MOON_SVG;
  button.setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
  button.setAttribute('title', dark ? 'Mode terang' : 'Mode gelap');
  button.setAttribute('aria-pressed', String(dark));
}

function toggleMenu(force) {
  const menu = document.getElementById('menu');
  if (!menu) return;
  const open = typeof force === 'boolean' ? force : !menu.classList.contains('open');
  menu.classList.toggle('open', open);
  const button = document.querySelector('.menu-toggle');
  if (button) {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-controls', 'menu');
    button.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    button.textContent = open ? '✕' : '☰';
  }
}

function closeMenu() {
  toggleMenu(false);
}

(function initHeaderControls() {
  syncTheme();
  const menu = document.getElementById('menu');
  const button = document.querySelector('.menu-toggle');
  if (button) {
    const isOpen = !!(menu && menu.classList.contains('open'));
    if (!button.hasAttribute('aria-expanded')) button.setAttribute('aria-expanded', String(isOpen));
    if (!button.hasAttribute('aria-controls')) button.setAttribute('aria-controls', 'menu');
  }
})();

// Cinematic Smooth Scroll Engine (Menghormati prefers-reduced-motion)
let scrollAnimId = null;
function smoothScrollToY(targetY, duration) {
  if (scrollAnimId) {
    cancelAnimationFrame(scrollAnimId);
    scrollAnimId = null;
  }

  const clampedY = Math.max(0, Math.round(targetY));
  if (isReducedMotion()) {
    window.scrollTo(0, clampedY);
    return;
  }

  const startY = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
  const distance = targetY - startY;
  if (Math.abs(distance) < 4) return;

  duration = duration || Math.min(850, Math.max(480, Math.round(Math.abs(distance) * 0.28)));
  let startTime = null;

  const prevHtmlSB = document.documentElement.style.scrollBehavior;
  const prevBodySB = document.body.style.scrollBehavior;
  document.documentElement.style.setProperty('scroll-behavior', 'auto', 'important');
  document.body.style.setProperty('scroll-behavior', 'auto', 'important');

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = easeInOutCubic(progress);
    const currentY = startY + (distance * ease);

    window.scrollTo(0, Math.round(currentY));

    if (progress < 1) {
      scrollAnimId = requestAnimationFrame(step);
    } else {
      window.scrollTo(0, clampedY);
      if (prevHtmlSB) document.documentElement.style.scrollBehavior = prevHtmlSB;
      else document.documentElement.style.removeProperty('scroll-behavior');
      if (prevBodySB) document.body.style.scrollBehavior = prevBodySB;
      else document.body.style.removeProperty('scroll-behavior');
      scrollAnimId = null;
    }
  }

  scrollAnimId = requestAnimationFrame(step);
}
window.smoothScrollToY = smoothScrollToY;

window.addEventListener('wheel', () => {
  if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = null; }
}, { passive: true });
window.addEventListener('touchmove', () => {
  if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = null; }
}, { passive: true });

document.querySelectorAll('#menu a, a[href*="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    if (!href || href === '#' || href.startsWith('http') || a.getAttribute('target') === '_blank') {
      if (a.closest('#menu')) toggleMenu(false);
      return;
    }
    const hash = href.includes('#') ? href.substring(href.indexOf('#')) : '';
    if (!hash || hash === '#') {
      if (a.closest('#menu')) toggleMenu(false);
      return;
    }
    let target = null;
    try { target = document.querySelector(hash); } catch (_) {}
    if (target) {
      e.preventDefault();
      toggleMenu(false);
      const header = document.querySelector('header');
      const offset = header ? header.offsetHeight : 76;
      const targetY = Math.max(0, target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - offset);
      smoothScrollToY(targetY);
    } else {
      toggleMenu(false);
    }
  });
});
document.addEventListener('click', event => {
  if (!event.target.closest('header')) toggleMenu(false);
});

// Gliding smooth scroll saat mendarat dari halaman lain dengan hash di URL
window.addEventListener('load', () => {
  if (window.location.hash) {
    let target = null;
    try { target = document.querySelector(window.location.hash); } catch (_) {}
    if (target) {
      const jump = () => {
        const header = document.querySelector('header');
        const offset = header ? header.offsetHeight : 76;
        const targetY = Math.max(0, target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - offset);
        smoothScrollToY(targetY);
      };
      if (isReducedMotion()) jump();
      else setTimeout(jump, 150);
    }
  }
});

let lbItems = [];
let lbIdx = 0;
let lbReturnFocus = null;
let previousOverflow = '';

function normalizeImgUrl(u) {
  if (!u) return '';
  try { return new URL(u, window.location.href).href; } catch (_) { return String(u); }
}

function imgMatchesSrc(img, src, targetUrl) {
  if (!img || img.id === 'lb-img') return false;
  if (img.src === src || img.currentSrc === src || img.getAttribute('src') === src) return true;
  if (!targetUrl) return false;
  return normalizeImgUrl(img.src) === targetUrl || normalizeImgUrl(img.currentSrc) === targetUrl;
}

function isElementVisibleInGroup(el, group) {
  let cur = el;
  while (cur && cur !== group) {
    if (cur.hidden || cur.hasAttribute('hidden')) return false;
    if (cur.style && cur.style.display === 'none') return false;
    if (window.getComputedStyle && window.getComputedStyle(cur).display === 'none') return false;
    cur = cur.parentElement;
  }
  return true;
}

function openLightbox(src) {
  const box = document.getElementById('lightbox');
  if (!box) return;
  const targetUrl = normalizeImgUrl(src);
  const allImgs = Array.from(document.images).filter(img => img.id !== 'lb-img');
  const source = allImgs.find(img => imgMatchesSrc(img, src, targetUrl));
  const group = source && source.closest('.foto-grid, .galeri, .artikel, .feature, .list-row, .poster-flex');

  if (group) {
    if (group.classList.contains('list-row')) {
      lbItems = Array.from(group.querySelectorAll('img[onclick*="openLightbox"]'))
        .filter(img => isElementVisibleInGroup(img, group));
    } else {
      const candidates = Array.from(group.querySelectorAll('img'))
        .filter(img => isElementVisibleInGroup(img, group));
      const clickable = candidates.filter(img => (img.getAttribute('onclick') || '').includes('openLightbox'));
      lbItems = clickable.length ? clickable : candidates;
    }
  } else {
    lbItems = source ? [source] : [];
  }

  if (!lbItems.length) return;
  lbIdx = lbItems.indexOf(source);
  if (lbIdx === -1) {
    lbIdx = Math.max(0, lbItems.findIndex(img => imgMatchesSrc(img, src, targetUrl)));
  }

  lbReturnFocus = document.activeElement;
  previousOverflow = document.body.style.overflow;
  showLb();
  box.classList.add('open');
  document.body.style.overflow = 'hidden';
  document.querySelectorAll('body > :not(.lightbox):not(script)').forEach(el => {
    if (!el.inert) {
      el.inert = true;
      el.dataset.lbInert = 'true';
    }
  });
  const closeBtn = box.querySelector('.lb-close');
  if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();
}

function closeLightbox() {
  const box = document.getElementById('lightbox');
  if (!box || !box.classList.contains('open')) return;
  if (typeof window.resetLbZoom === 'function') window.resetLbZoom(false);
  box.classList.remove('open');
  document.body.style.overflow = previousOverflow;
  document.querySelectorAll('[data-lb-inert]').forEach(el => {
    el.inert = false;
    delete el.dataset.lbInert;
  });
  const image = document.getElementById('lb-img');
  if (image) {
    image.src = TRANSPARENT_PIXEL;
    image.alt = 'Foto dokumentasi Methodist-11';
  }
  if (lbReturnFocus && typeof lbReturnFocus.focus === 'function') {
    lbReturnFocus.focus();
  }
  lbReturnFocus = null;
}

function lightboxBg(event) {
  if (event.target && event.target.id === 'lightbox') closeLightbox();
}

function showLb() {
  if (typeof window.resetLbZoom === 'function') window.resetLbZoom(false);
  const original = lbItems[lbIdx];
  const image = document.getElementById('lb-img');
  if (image && original) {
    image.src = original.currentSrc || original.src;
    image.alt = original.alt || 'Foto dokumentasi Methodist-11';
  }
  const counter = document.getElementById('lb-counter');
  if (counter) {
    const altText = original && original.alt ? original.alt : '';
    counter.textContent = lbItems.length > 1 ? `${lbIdx + 1} / ${lbItems.length}${altText ? ' — ' + altText : ''}` : '';
    counter.hidden = lbItems.length < 2;
  }
  document.querySelectorAll('.lb-prev, .lb-next').forEach(button => {
    button.hidden = lbItems.length < 2;
  });
}

function lbNav(direction) {
  if (!lbItems.length) return;
  lbIdx = (lbIdx + direction + lbItems.length) % lbItems.length;
  showLb();
}

// Touch swipe navigation inside #lightbox (disabled while zoomed)
(function initLightboxSwipe() {
  const box = document.getElementById('lightbox');
  if (!box) return;
  let touchStartX = 0;
  let touchStartY = 0;
  let tracking = false;

  box.addEventListener('touchstart', e => {
    if (!box.classList.contains('open') || e.touches.length !== 1) {
      tracking = false;
      return;
    }
    if (typeof window.isLbZoomed === 'function' && window.isLbZoomed()) {
      tracking = false;
      return;
    }
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  box.addEventListener('touchmove', e => {
    if (!tracking) return;
    if (e.touches.length !== 1 || (typeof window.isLbZoomed === 'function' && window.isLbZoomed())) {
      tracking = false;
    }
  }, { passive: true });

  box.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    if (!box.classList.contains('open') || lbItems.length < 2) return;
    if (typeof window.isLbZoomed === 'function' && window.isLbZoomed()) return;
    if (!e.changedTouches || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      lbNav(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  box.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });
})();

document.querySelectorAll('img[onclick*="openLightbox"]').forEach(img => {
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  img.setAttribute('aria-label', img.alt ? 'Perbesar foto: ' + img.alt : 'Perbesar foto');
  img.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openLightbox(img.src);
    }
  });
});

document.addEventListener('keydown', event => {
  const box = document.getElementById('lightbox');
  if (box && box.classList.contains('open')) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLightbox();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      lbNav(-1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      lbNav(1);
      return;
    }
    if (event.key === 'Tab') {
      const focusables = Array.from(box.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])'))
        .filter(b => !b.hidden && !b.disabled);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !box.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !box.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    }
  } else if (event.key === 'Escape') {
    const menu = document.getElementById('menu');
    const wasOpen = !!(menu && menu.classList.contains('open'));
    toggleMenu(false);
    if (wasOpen) {
      const toggleBtn = document.querySelector('.menu-toggle');
      if (toggleBtn && typeof toggleBtn.focus === 'function') toggleBtn.focus();
    }
  }
});

document.querySelectorAll('.scroll-row').forEach((row, index) => {
  row.id ||= `card-row-${index}`;
  const sectionTitle = row.closest('section')?.querySelector('h2')?.textContent || 'kartu';
  const controls = document.createElement('div');
  controls.className = 'row-controls';
  const hint = document.createElement('span');
  hint.textContent = 'Jelajahi ' + sectionTitle.toLowerCase();
  controls.append(hint);
  const buttons = [-1, 1].map(direction => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = direction < 0 ? '←' : '→';
    button.setAttribute('aria-label', `${sectionTitle} ${direction < 0 ? 'sebelumnya' : 'berikutnya'}`);
    button.setAttribute('aria-controls', row.id);
    button.addEventListener('click', () => {
      const firstChild = row.firstElementChild;
      const stepWidth = firstChild ? firstChild.getBoundingClientRect().width : 280;
      const gap = parseFloat(getComputedStyle(row).gap) || 20;
      row.scrollBy({
        left: direction * (stepWidth + gap),
        behavior: isReducedMotion() ? 'auto' : 'smooth'
      });
    });
    controls.append(button);
    return button;
  });
  row.before(controls);
  const update = () => {
    controls.hidden = row.scrollWidth <= row.clientWidth + 2;
    buttons[0].disabled = row.scrollLeft <= 2;
    buttons[1].disabled = row.scrollLeft >= row.scrollWidth - row.clientWidth - 2;
  };
  row.addEventListener('scroll', update, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(row);
  update();
});

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
document.querySelectorAll('[data-event-end]').forEach(card => {
  const body = card.querySelector('.kartu-badan') || card.querySelector('div');
  if (!body || body.querySelector('.event-status')) return;
  const label = today > card.dataset.eventEnd ? 'Kegiatan selesai' : card.dataset.eventStart && today < card.dataset.eventStart ? 'Akan datang' : 'Agenda sekolah';
  const badge = document.createElement('span');
  badge.className = 'event-status';
  badge.textContent = label;
  body.prepend(badge);
});

const jenjang = document.getElementById('jenjang');
const admissionChat = document.getElementById('admission-chat');
const waNameInput = document.getElementById('wa-nama-anak');
const waTopicChips = Array.from(document.querySelectorAll('.wa-topic-chip[data-topic]'));
const waPreview = document.getElementById('wa-live-preview');

function syncAdmissionChat() {
  if (!jenjang || !admissionChat) return;
  const level = jenjang.value || 'SD';
  if (waNameInput || waTopicChips.length || waPreview) {
    const childName = waNameInput ? waNameInput.value.trim() : '';
    const topics = waTopicChips
      .filter(c => c.classList.contains('active'))
      .map(c => c.getAttribute('data-topic'));
    let msg = 'Halo Miss, saya ';
    if (childName) msg += 'orang tua dari ' + childName + ' ';
    msg += 'ingin informasi pendaftaran jenjang ' + level + ' Methodist-11 T.A. 2027/2028';
    if (topics.length) msg += ' terkait ' + topics.join(', ');
    msg += '. Mohon penjelasan lengkapnya. Terima kasih.';
    if (waPreview) waPreview.textContent = msg;
    admissionChat.href = 'https://wa.me/6285261053664?text=' + encodeURIComponent(msg);
  } else {
    admissionChat.href = 'https://wa.me/6285261053664?text=' + encodeURIComponent(`Halo Miss, saya ingin informasi pendaftaran ${level} Methodist-11 T.A. 2027/2028 (promo gratis biaya pendaftaran bulan Januari). Mohon info rincian biaya sekolah, ketentuan promo, dan ketersediaan kuota. Terima kasih.`);
  }
}
if (jenjang) {
  syncAdmissionChat();
  jenjang.addEventListener('change', syncAdmissionChat);
  if (waNameInput) waNameInput.addEventListener('input', syncAdmissionChat);
  waTopicChips.forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      syncAdmissionChat();
    });
  });
}

// Interactive PPDB Checklist + Progress Meter on Subpages (e.g. pages/pendaftaran.html)
(function initSubpagePpdbChecklist() {
  const lists = document.querySelectorAll('#syarat-ppdb ul.ppdb-list');
  if (!lists.length) return;
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem('m11-fx-checks') || '{}'); } catch (_) {}

  let idx = 0;
  const allItems = [];
  const baruItems = [];
  const meterFill = document.getElementById('ppdb-meter-fill');
  const meterLabel = document.getElementById('ppdb-meter-label');
  const meterStatus = document.getElementById('ppdb-meter-status');

  function updateMeter() {
    const baruChecked = baruItems.filter(el => el.classList.contains('is-checked')).length;
    const totalChecked = allItems.filter(el => el.classList.contains('is-checked')).length;
    const baruTotal = Math.max(1, baruItems.length);
    const ratio = Math.min(1, baruChecked / baruTotal);
    if (meterFill) meterFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
    if (meterLabel) meterLabel.textContent = `${baruChecked}/${baruTotal} Berkas Siswa Baru Siap · Total ${totalChecked}/${allItems.length}`;
    if (meterStatus) {
      const done = baruChecked >= baruTotal;
      meterStatus.classList.toggle('is-complete', done);
      meterStatus.textContent = done ? '✓ Siap Daftar!' : 'Checklist Berkas';
    }
  }

  lists.forEach((ul, listIdx) => {
    ul.classList.add('is-interactive');
    ul.querySelectorAll('li').forEach(li => {
      const key = 'doc-' + (++idx);
      const origHtml = li.innerHTML;
      li.innerHTML = '<span class="ppdb-tick" aria-hidden="true">✓</span><span class="ppdb-txt">' + origHtml + '</span>';
      li.setAttribute('role', 'checkbox');
      li.setAttribute('tabindex', '0');
      const checked = !!saved[key];
      li.classList.toggle('is-checked', checked);
      li.setAttribute('aria-checked', String(checked));
      allItems.push(li);
      if (listIdx === 0) baruItems.push(li);

      function toggle() {
        const next = !li.classList.contains('is-checked');
        li.classList.toggle('is-checked', next);
        li.setAttribute('aria-checked', String(next));
        saved[key] = next;
        try { sessionStorage.setItem('m11-fx-checks', JSON.stringify(saved)); } catch (_) {}
        updateMeter();
      }
      li.addEventListener('click', toggle);
      li.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });
    });
  });
  updateMeter();
})();

// Top Scroll Progress Hairline on Subpages (GPU scaleX only)
(function initSubpageProgress() {
  if (document.getElementById('fx-progress')) return;
  const bar = document.createElement('div');
  bar.id = 'fx-progress';
  bar.className = 'fx-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.prepend(bar);
  let ticking = false;
  let lastRatio = -1;
  function update() {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    const ratio = Math.min(1, Math.max(0, y / max));
    if (Math.abs(ratio - lastRatio) > 0.001) {
      lastRatio = ratio;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
})();

// Live WIB Office Status Badge (#office-inline-badge)
(function initOfficeInlineBadge() {
  const badge = document.getElementById('office-inline-badge');
  if (!badge) return;
  const updateOffice = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Jakarta',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      const mins = (parseInt(map.hour, 10) || 0) * 60 + (parseInt(map.minute, 10) || 0);
      const isOpen = map.weekday !== 'Sun' && mins >= 450 && mins <= 735;
      badge.className = 'office-inline-badge ' + (isOpen ? 'is-open' : 'is-closed');
      badge.innerHTML = '<span class="office-inline-dot" aria-hidden="true"></span>' +
        (isOpen ? 'Buka sekarang (WIB)' : 'Tutup · Buka 07.30–12.15 WIB');
    } catch (_) {
      badge.textContent = '07.30–12.15 WIB';
    }
  };
  updateOffice();
  setInterval(updateOffice, 60000);
})();

// 1-Click Copy Chips (.copy-chip[data-copy]) + Mini Toast (#fx-mini-toast)
(function initSubpageCopyChips() {
  let toastTimer = null;
  function showMiniToast(msg) {
    let toast = document.getElementById('fx-mini-toast');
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
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2200);
  }

  function fallbackCopy(txt, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (_) {}
  }

  document.querySelectorAll('.copy-chip[data-copy]').forEach(btn => {
    btn.addEventListener('click', () => {
      const txt = btn.getAttribute('data-copy');
      const label = btn.getAttribute('data-copy-label') || 'Info';
      if (!txt) return;
      const done = () => showMiniToast('✓ ' + label + ' disalin');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy(txt, done));
      } else {
        fallbackCopy(txt, done);
      }
    });
  });
})();

// Show the current announcement once per tab session; keep a manual opener.
const announcementDialog = document.getElementById('announcement-dialog');
if (announcementDialog) {
  const seenKey = 'm11-announcement-' + announcementDialog.dataset.announcement;
  let announcementFocus;
  let announcementOverflow;
  const showAnnouncement = () => {
    if (announcementDialog.open) return;
    announcementFocus = document.activeElement;
    announcementOverflow = document.body.style.overflow;
    announcementDialog.showModal();
    document.body.style.overflow = 'hidden';
    try { sessionStorage.setItem(seenKey, 'seen'); } catch (_) {}
  };
  document.querySelectorAll('[data-open-announcement]').forEach(button => button.addEventListener('click', showAnnouncement));
  const closeDialogBtn = announcementDialog.querySelector('[data-close-announcement]');
  if (closeDialogBtn) closeDialogBtn.addEventListener('click', () => announcementDialog.close());
  announcementDialog.addEventListener('click', event => {
    const rect = announcementDialog.getBoundingClientRect();
    if (event.target === announcementDialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) announcementDialog.close();
  });
  announcementDialog.addEventListener('close', () => {
    document.body.style.overflow = announcementOverflow;
    if (announcementFocus && typeof announcementFocus.focus === 'function') announcementFocus.focus();
  });
  let seen = false;
  try { seen = sessionStorage.getItem(seenKey) === 'seen'; } catch (_) {}
  if (!seen && today <= announcementDialog.dataset.expires) showAnnouncement();
}
