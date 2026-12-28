// ═══════════════════════════════════════════════════════════════
// When the keyboard opens, iOS slides the whole app up, tab bar and all.
// Instead, the app ends where the keyboard starts: the tab bar steps aside,
// the chat box sits on the keyboard and the header stays put.
// Only for fields on a page. Sheets look after themselves.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const view = window.visualViewport, main = document.getElementById('screen'), root = document.documentElement, body = document.body;
  if (!view) return;
  const FIELD = 'textarea, input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=button], [type=submit], [type=color])';
  let tall = view.height, wide = view.width, usual = 0, guess = 0, later = 0;
  const field = () => { const n = document.activeElement; return n && main.contains(n) && n.matches(FIELD) ? n : null; };
  const chatting = () => A.state.tab === 'talk';

  function fit() {
    if (view.scale > 1.05) return;                 // zoomed in, not typing
    const n = field();
    if (Math.abs(view.width - wide) > 40) { wide = view.width; tall = view.height; usual = 0; }   // turned sideways
    if (!n) tall = Math.max(tall, view.height);
    const real = tall - view.height, keys = n && real > 120 ? real : 0;
    if (keys) { usual = keys; guess = 0; }
    const up = keys || (n ? guess : 0), was = root.classList.contains('typing');
    if (!up) {
      if (!was) return;
      root.classList.remove('typing');
      for (const p of ['top', 'bottom', 'height']) body.style.removeProperty(p);
      root.style.removeProperty('--keys');
      return;
    }
    const end = chatting() && (!was || main.scrollHeight - main.scrollTop - main.clientHeight < 80);
    const high = Math.round(tall - up), top = Math.round(view.offsetTop);
    root.classList.add('typing');
    body.style.top = `${top}px`;
    body.style.bottom = 'auto';
    body.style.height = `${high}px`;
    root.style.setProperty('--keys', `${Math.max(0, Math.round(tall - high - top))}px`);
    if (end) main.scrollTop = main.scrollHeight;
    else if (!was) n.scrollIntoView({ block: 'nearest' });
  }
  // Everything fits above the keyboard now, so undo the slide iOS already made.
  const settle = () => { fit(); if (root.classList.contains('typing') && (view.offsetTop || scrollY)) { scrollTo(0, 0); fit(); } };
  view.addEventListener('resize', settle);
  view.addEventListener('scroll', fit);
  main.addEventListener('focusin', () => {
    clearTimeout(later);
    if (!field()) return;
    // Make room before the keyboard arrives, going by last time, so nothing slides.
    // If none shows up (a real keyboard, say), take the room back.
    if (usual && !root.classList.contains('typing')) { guess = usual; fit(); setTimeout(() => { if (guess) { guess = 0; fit(); } }, 900); }
  });
  // A moment later, so a tap that closes the keyboard still lands where you aimed.
  main.addEventListener('focusout', () => { clearTimeout(later); later = setTimeout(() => { guess = field() ? guess : 0; fit(); }, 90); });
})(window.App);
