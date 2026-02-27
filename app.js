/* ═══════════════════════════════════════════════
   ◈ CALC — app.js
   Zero-lag calculator logic + PWA registration
═══════════════════════════════════════════════ */

'use strict';

/* ── DOM refs ─────────────────────────────────── */
const resEl   = document.getElementById('res');
const histEl  = document.getElementById('hist');
const acBtn   = document.getElementById('acBtn');
const acRing  = acBtn.querySelector('.ring');
const btnsEl  = document.getElementById('btns');
const dots    = [0, 1, 2].map(i => document.getElementById('d' + i));

/* ── Calculator state ──────────────────────────── */
let cur   = '0';
let prev  = null;
let op    = null;
let reset = false;

/* ═══════════════════════════════════════════════
   DISPLAY HELPERS
═══════════════════════════════════════════════ */

/** Activate a status dot with its color class */
function setDot(i) {
  dots.forEach((d, j) => {
    d.className = 'dot';
    if (j === i) {
      const cls = j === 0 ? 'on' : j === 1 ? 'on2' : 'on3';
      d.classList.add(cls);
    }
  });
}

/** Format a number for display — limit length, use precision if needed */
function fmt(n) {
  if (n === null) return '';
  const s = String(n);
  if (s.length > 13) return parseFloat(n.toPrecision(9)).toString();
  return s;
}

/** Update the result element and adjust font size */
function render() {
  resEl.textContent = cur;
  const l = cur.length;
  resEl.classList.remove('sm', 'xs');
  if      (l > 13) resEl.classList.add('xs');
  else if (l > 9)  resEl.classList.add('sm');
}

/** Trigger result flash animation */
function flash() {
  resEl.classList.remove('flash');
  resEl.getBoundingClientRect(); // Force single reflow
  resEl.classList.add('flash');
}

/** Set or clear history line */
function setHist(t) {
  histEl.textContent = t || '\u00a0';
}

/* ═══════════════════════════════════════════════
   CALCULATOR LOGIC
═══════════════════════════════════════════════ */

function compute(a, b, o) {
  switch (o) {
    case '+': return a + b;
    case '−': return a - b;
    case '×': return a * b;
    case '÷': return b === 0 ? null : a / b;
    default:  return b;
  }
}

function numIn(v) {
  if (reset)         { cur = v;        reset = false; }
  else if (cur === '0') { cur = v; }
  else               { if (cur.length >= 14) return; cur += v; }
  acRing.textContent = 'C';
  render();
  setDot(1);
}

function dotIn() {
  if (reset)              { cur = '0.'; reset = false; }
  else if (!cur.includes('.')) { cur += '.'; }
  acRing.textContent = 'C';
  render();
}

function delIn() {
  if (reset)        { cur = '0'; reset = false; }
  else              { cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
  acRing.textContent = cur !== '0' ? 'C' : 'AC';
  render();
}

function pctIn() {
  cur = String(parseFloat(cur) / 100);
  render();
  flash();
}

function acIn() {
  if (acRing.textContent === 'C' && cur !== '0') {
    /* First press: just clear current input */
    cur = '0';
    acRing.textContent = 'AC';
    render();
  } else {
    /* Second press / already at 0: full reset */
    cur   = '0';
    prev  = null;
    op    = null;
    reset = false;
    acRing.textContent = 'AC';
    hiOp(null);
    setHist('');
    render();
    setDot(0);
    flash();
  }
}

function hiOp(o) {
  document.querySelectorAll('.op').forEach(b =>
    b.classList.toggle('hi', b.dataset.op === o)
  );
}

function doOp(o) {
  if (op && !reset) doEq(true);
  else              prev = parseFloat(cur);
  op    = o;
  reset = true;
  hiOp(o);
  setHist(fmt(prev) + ' ' + o);
  setDot(1);
}

function doEq(chain = false) {
  if (op === null || prev === null) return;

  const b = parseFloat(cur);
  const h = fmt(prev) + ' ' + op + ' ' + fmt(b) + ' =';
  const r = compute(prev, b, op);

  if (r === null) {
    /* Division by zero */
    resEl.classList.add('err');
    cur   = '0';
    prev  = null;
    op    = null;
    setHist(h);
    render();
    hiOp(null);
    setDot(0);
    return;
  }

  cur = fmt(r);

  if (!chain) {
    /* Normal = press */
    setHist(h);
    render();
    prev  = null;
    op    = null;
    reset = true;
    hiOp(null);
    setDot(2);
    flash();
  } else {
    /* Chained operator — keep calculating */
    prev = r;
    setHist(fmt(r) + ' ');
    render();
  }
}

/* ═══════════════════════════════════════════════
   EVENT DISPATCH
═══════════════════════════════════════════════ */
function dispatch(btn) {
  resEl.classList.remove('err');
  const a = btn.dataset.a;
  if      (a === 'n')   numIn(btn.dataset.v);
  else if (a === 'dot') dotIn();
  else if (a === 'ac')  acIn();
  else if (a === 'del') delIn();
  else if (a === 'pct') pctIn();
  else if (a === 'op')  doOp(btn.dataset.op);
  else if (a === 'eq')  doEq();
}

/* ═══════════════════════════════════════════════
   RIPPLE
═══════════════════════════════════════════════ */
function spawnRipple(btn) {
  const ring = btn.querySelector('.ring');
  if (!ring) return;
  const r    = document.createElement('div');
  r.className = 'ripple';
  const size  = ring.getBoundingClientRect().width * .7;
  r.style.cssText = `
    width:${size}px;
    height:${size}px;
    top:50%;left:50%;
    margin:-${size / 2}px 0 0 -${size / 2}px
  `;
  ring.appendChild(r);
  r.addEventListener('animationend', () => r.remove(), { once: true });
}

/* ═══════════════════════════════════════════════
   ZERO-LAG POINTER EVENTS
   pointerdown → instant visual press
   pointerup   → action fires (no 300ms delay)
═══════════════════════════════════════════════ */
let activeBtn = null;

btnsEl.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn');
  if (!b) return;
  activeBtn = b;
  b.classList.add('p');
  b.setPointerCapture(e.pointerId);
  spawnRipple(b);
}, { passive: true });

btnsEl.addEventListener('pointerup', e => {
  const b = activeBtn;
  if (!b) return;
  b.classList.remove('p');
  b.classList.add('release');
  b.addEventListener('animationend', () => b.classList.remove('release'), { once: true });
  activeBtn = null;
  dispatch(b);
}, { passive: true });

btnsEl.addEventListener('pointercancel', () => {
  if (activeBtn) {
    activeBtn.classList.remove('p');
    activeBtn = null;
  }
}, { passive: true });

/* ═══════════════════════════════════════════════
   KEYBOARD SUPPORT
═══════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key >= '0' && e.key <= '9')       numIn(e.key);
  else if (e.key === '.')                  dotIn();
  else if (e.key === '+')                  doOp('+');
  else if (e.key === '-')                  doOp('−');
  else if (e.key === '*')                  doOp('×');
  else if (e.key === '/') { e.preventDefault(); doOp('÷'); }
  else if (e.key === 'Enter' || e.key === '=') doEq();
  else if (e.key === 'Backspace')          delIn();
  else if (e.key === 'Escape')             acIn();
  else if (e.key === '%')                  pctIn();
});

/* ═══════════════════════════════════════════════
   ZERO BUTTON HEIGHT FIX
   Make pill-shaped zero button same height as circles
═══════════════════════════════════════════════ */
function sizeZero() {
  const sample = document.querySelector('.btn.num:not(.zero)');
  const zero   = document.querySelector('.zero');
  if (!sample || !zero) return;
  const h = sample.getBoundingClientRect().height;
  if (h > 0) zero.style.height = h + 'px';
}

window.addEventListener('resize', sizeZero);
requestAnimationFrame(() => requestAnimationFrame(sizeZero));

/* ═══════════════════════════════════════════════
   PWA — SERVICE WORKER REGISTRATION
═══════════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then(reg => {
        console.log('[PWA] Service Worker registered:', reg.scope);

        /* Check for updates every 60 seconds */
        setInterval(() => reg.update(), 60_000);
      })
      .catch(err => {
        console.warn('[PWA] Service Worker registration failed:', err);
      });
  });
}

/* ═══════════════════════════════════════════════
   PWA — INSTALL BANNER
   Zeigt einen schönen "App installieren" Banner
═══════════════════════════════════════════════ */
let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  showInstallBanner();
});

function showInstallBanner() {
  const banner = document.getElementById('install-banner');
  if (!banner) return;
  setTimeout(() => banner.classList.add('visible'), 2000);
}

function hideInstallBanner() {
  const banner = document.getElementById('install-banner');
  if (banner) banner.classList.remove('visible');
}

document.getElementById('install-btn')?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  console.log('[PWA] Install outcome:', outcome);
  deferredPrompt = null;
  hideInstallBanner();
});

document.getElementById('dismiss-btn')?.addEventListener('click', () => {
  hideInstallBanner();
  deferredPrompt = null;
});

/* App successfully installed */
window.addEventListener('appinstalled', () => {
  console.log('[PWA] ◈ CALC installed!');
  hideInstallBanner();
});
