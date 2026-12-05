'use strict';

// Shared behavior for the static school pages. Content and links work without JS.
function toggleTheme() {
  const mode = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = mode;
  try { localStorage.setItem('m11-theme', mode); } catch (_) {}
  syncTheme();
}
function syncTheme() {
  const button = document.getElementById('theme-toggle');
  if (!button) return;
  const dark = document.documentElement.dataset.theme === 'dark';
  button.textContent = dark ? '☀️' : '🌙';
  button.setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
}
function toggleMenu(force) {
  const menu = document.getElementById('menu');
  if (!menu) return;
  const open = typeof force === 'boolean' ? force : !menu.classList.contains('open');
  menu.classList.toggle('open', open);
  const button = document.querySelector('.menu-toggle');
  if (button) {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    button.textContent = open ? '✕' : '☰';
  }
}
syncTheme();

// Cinematic Smooth Scroll Engine (Mencegah Teleportasi & Menghasilkan Efek Meluncur Mulus)
let scrollAnimId = null;
function smoothScrollToY(targetY, duration) {
  if (scrollAnimId) cancelAnimationFrame(scrollAnimId);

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
      window.scrollTo(0, Math.round(targetY));
      if (prevHtmlSB) document.documentElement.style.scrollBehavior = prevHtmlSB;
      else document.documentElement.style.removeProperty('scroll-behavior');
      if (prevBodySB) document.body.style.scrollBehavior = prevBodySB;
      else document.body.style.removeProperty('scroll-behavior');
      scrollAnimId = null;
    }
  }

  scrollAnimId = requestAnimationFrame(step);
}

window.addEventListener('wheel', () => {
  if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = null; }
}, { passive: true });
window.addEventListener('touchmove', () => {
  if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = null; }
}, { passive: true });

document.querySelectorAll('#menu a, a[href*="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    if (!href || href === '#' || href.startsWith('http') || a.getAttribute('target') === '_blank') return;
    const hash = href.includes('#') ? href.substring(href.indexOf('#')) : '';
    if (!hash || hash === '#') return;
    const target = document.querySelector(hash);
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
    const target = document.querySelector(window.location.hash);
    if (target) {
      setTimeout(() => {
        const header = document.querySelector('header');
        const offset = header ? header.offsetHeight : 76;
        const targetY = Math.max(0, target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - offset);
        smoothScrollToY(targetY);
      }, 150);
    }
  }
});

let lbItems = [];
let lbIdx = 0;
let lbReturnFocus;
let previousOverflow = '';
function openLightbox(src) {
  const box = document.getElementById('lightbox');
  if (!box) return;
  const source = Array.from(document.images).find(img => img.src === src && img.id !== 'lb-img');
  const group = source && source.closest('.foto-grid, .galeri, .artikel, .feature');
  lbItems = group ? Array.from(group.querySelectorAll('img')) : source ? [source] : [];
  if (!lbItems.length) return;
  lbIdx = Math.max(0, lbItems.findIndex(img => img.src === src));
  lbReturnFocus = document.activeElement;
  previousOverflow = document.body.style.overflow;
  showLb();
  box.classList.add('open');
  document.body.style.overflow = 'hidden';
  document.querySelectorAll('body > :not(.lightbox):not(script)').forEach(el => {
    if (!el.inert) { el.inert = true; el.dataset.lbInert = 'true'; }
  });
  box.querySelector('.lb-close').focus();
}
function closeLightbox() {
  const box = document.getElementById('lightbox');
  if (!box || !box.classList.contains('open')) return;
  if (typeof window.resetLbZoom === 'function') window.resetLbZoom(false);
  box.classList.remove('open');
  document.body.style.overflow = previousOverflow;
  document.querySelectorAll('[data-lb-inert]').forEach(el => { el.inert = false; delete el.dataset.lbInert; });
  if (lbReturnFocus) lbReturnFocus.focus();
}
function lightboxBg(event) { if (event.target.id === 'lightbox') closeLightbox(); }
function showLb() {
  if (typeof window.resetLbZoom === 'function') window.resetLbZoom(false);
  const original = lbItems[lbIdx];
  const image = document.getElementById('lb-img');
  image.src = original.src;
  image.alt = original.alt;
  document.getElementById('lb-counter').textContent = `${lbIdx + 1} / ${lbItems.length} — ${original.alt}`;
  document.querySelectorAll('.lb-prev, .lb-next').forEach(button => { button.hidden = lbItems.length < 2; });
}
function lbNav(direction) {
  if (!lbItems.length) return;
  lbIdx = (lbIdx + direction + lbItems.length) % lbItems.length;
  showLb();
}
document.querySelectorAll('img[onclick*="openLightbox"]').forEach(img => {
  img.tabIndex = 0;
  img.setAttribute('role', 'button');

  img.setAttribute('aria-label', 'Perbesar foto: ' + img.alt);
  img.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openLightbox(img.src); }
  });
});
document.addEventListener('keydown', event => {
  const box = document.getElementById('lightbox');
  if (box && box.classList.contains('open')) {
    if (event.key === 'Escape') closeLightbox();
    if (event.key === 'ArrowLeft') { event.preventDefault(); lbNav(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); lbNav(1); }
    if (event.key === 'Tab') {
      const buttons = Array.from(box.querySelectorAll('button')).filter(b => !b.hidden);
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  } else if (event.key === 'Escape') {
    const wasOpen = document.getElementById('menu')?.classList.contains('open');
    toggleMenu(false);
    if (wasOpen) document.querySelector('.menu-toggle').focus();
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
    button.addEventListener('click', () => row.scrollBy({left: direction * (row.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(row).gap)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'}));
    controls.append(button);
    return button;
  });
  row.before(controls);
  const update = () => {
    controls.hidden = row.scrollWidth <= row.clientWidth + 2;
    buttons[0].disabled = row.scrollLeft <= 2;
    buttons[1].disabled = row.scrollLeft >= row.scrollWidth - row.clientWidth - 2;
  };
  row.addEventListener('scroll', update, {passive:true});
  new ResizeObserver(update).observe(row);
  update();
});

const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Jakarta', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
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
function syncAdmissionChat() {
  if (!jenjang || !admissionChat) return;
  admissionChat.href = 'https://wa.me/6285261053664?text=' + encodeURIComponent(`Halo Miss, saya ingin informasi pendaftaran ${jenjang.value} Methodist-11 T.A. 2027/2028 (promo gratis biaya pendaftaran bulan Januari). Mohon info rincian biaya, ketersediaan kuota, dan jadwal kunjungan ke sekolah. Terima kasih.`);
}
if (jenjang) {
  syncAdmissionChat();
  jenjang.addEventListener('change', syncAdmissionChat);
}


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
  announcementDialog.querySelector('[data-close-announcement]').addEventListener('click', () => announcementDialog.close());
  announcementDialog.addEventListener('click', event => {
    const rect = announcementDialog.getBoundingClientRect();
    if (event.target === announcementDialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) announcementDialog.close();
  });
  announcementDialog.addEventListener('close', () => {
    document.body.style.overflow = announcementOverflow;
    if (announcementFocus) announcementFocus.focus();
  });
  let seen = false;
  try { seen = sessionStorage.getItem(seenKey) === 'seen'; } catch (_) {}
  if (!seen && today <= announcementDialog.dataset.expires) showAnnouncement();
}
