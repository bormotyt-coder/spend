// ═══════════════════════════════════════════════════════════════
// How the app feels in the hand: cards that trail your finger and settle,
// pages that slide over each other, controls that glide, a tick you can feel.
// Everything here is decoration. With Reduce Motion on, none of it runs.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { h } = A;
  const main = document.getElementById('screen');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const GLIDE = 'cubic-bezier(.32, .72, 0, 1)';   // the curve iOS moves its own screens with

  // iPhones only show pressed states when something listens for touches.
  document.addEventListener('touchstart', () => {}, { passive: true });

  // ── Cards on springs ───────────────────────────────────────
  // Scrolling pulls every card a little behind, more the further it is from your
  // finger. When the page slows, or hits an end, they swing back into place.
  let pull = 0, speed = 0, was = 0, at = 0, moving = 0, finger = null, items = [];
  const hold = (ev) => { finger = ev.touches[0].clientY; };
  main.addEventListener('touchstart', hold, { passive: true });
  main.addEventListener('touchmove', hold, { passive: true });

  function gather() {
    const body = main.querySelector(':scope > .body');
    if (!body) return [];
    const top = main.getBoundingClientRect().top - main.scrollTop;
    return [...body.children].flatMap((n) => n.id === 'results' ? [...n.children] : [n]).filter((n) => n.offsetHeight).map((n) => {
      const y = n.getBoundingClientRect().top - top;
      return { n, y, end: y + n.offsetHeight, badges: [...n.querySelectorAll('.badge')] };
    });
  }
  function place(x) {
    const from = main.scrollTop, tall = main.clientHeight, f = finger === null ? tall / 2 : finger;
    for (const it of items) {
      const a = it.y - from, b = it.end - from;
      if (b < -60 || a > tall + 60) { if (it.on) clear(it); continue; }
      it.on = true;
      const middle = (clamp(a, 0, tall) + clamp(b, 0, tall)) / 2;
      it.n.style.translate = `0 ${(x * (.12 + Math.abs(middle - f) / tall)).toFixed(2)}px`;
      for (const s of it.badges) s.style.rotate = `${clamp(x * .3, -7, 7).toFixed(2)}deg`;
    }
  }
  const clear = (it) => { it.on = false; it.n.style.translate = ''; for (const s of it.badges) s.style.rotate = ''; };
  function rest() { cancelAnimationFrame(moving); moving = 0; pull = speed = 0; for (const it of items) if (it.on) clear(it); items = []; was = main.scrollTop; }
  function step(now) {
    const ms = clamp(now - at, 4, 34), top = main.scrollTop, v = (top - was) / ms;
    at = now; was = top;
    const goal = clamp(v * 13, -30, 30);
    // Small steps keep the spring steady if a frame is late.
    for (let left = ms; left > 0; left -= 8) {
      const dt = Math.min(8, left) / 1000;
      speed += ((goal - pull) * 210 - speed * 14) * dt;
      pull += speed * dt;
    }
    if (Math.abs(pull) < .08 && Math.abs(speed) < 1.5 && !v) { rest(); return; }
    place(pull);
    moving = requestAnimationFrame(step);
  }
  main.addEventListener('scroll', () => {
    if (moving || still()) { if (!moving) was = main.scrollTop; return; }
    items = gather();
    at = performance.now();
    moving = requestAnimationFrame(step);
  }, { passive: true });

  // ── Pages slide over each other ────────────────────────────
  // The page you leave is set aside, exactly as it was, while the next one moves in.
  let ghost = null;
  function leave(dir) {
    const top = main.scrollTop, bar = document.getElementById('bar');
    rest();
    if (ghost) { ghost.remove(); ghost = null; }
    for (const a of main.getAnimations()) a.cancel();
    if (!dir || still() || !main.firstChild) return;
    const page = h('div', null, [...main.childNodes]), g = ghost = h('div.outgoing', { 'aria-hidden': 'true' }, page);
    g.inert = true;
    page.style.translate = `0 ${-top}px`;
    if (bar.classList.contains('on')) g.append(h('div.bar.on', { style: { opacity: '1' } }, [...bar.childNodes]));
    for (const n of g.querySelectorAll('[id]')) n.removeAttribute('id');
    main.after(g);   // after, so anything looking for the page finds the live one
    const time = { duration: 430, easing: GLIDE, fill: 'both' };
    let out;
    if (dir === 'in') {
      out = g.animate([{ translate: '0 0', clipPath: 'inset(0 0 0 0)' }, { translate: '-28% 0', clipPath: 'inset(0 72% 0 0)' }], time);
      main.animate([{ translate: '100% 0' }, { translate: '0 0' }], { duration: 430, easing: GLIDE });
    } else if (dir === 'out') {
      g.classList.add('over');
      out = g.animate([{ translate: '0 0' }, { translate: '100% 0' }], time);
      main.animate([{ translate: '-28% 0', clipPath: 'inset(0 72% 0 0)' }, { translate: '0 0', clipPath: 'inset(0 0 0 0)' }], { duration: 430, easing: GLIDE });
    } else {
      const x = dir === 'next' ? -1 : 1;
      out = g.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${x * 26}px 0` }], { duration: 170, easing: 'ease-out', fill: 'both' });
      main.animate([{ opacity: 0, translate: `${x * -34}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 360, easing: GLIDE });
    }
    const done = () => { g.remove(); if (ghost === g) ghost = null; };
    out.finished.then(done, done);
  }

  // The cards change but the page stays: a different section or pay period.
  function swap(dir) {
    const body = main.querySelector(':scope > .body');
    if (still() || !body) return;
    [...body.children].slice(0, 6).forEach((n, i) => n.animate([{ opacity: 0, translate: `${dir * 36}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 380, delay: i * 35, easing: GLIDE, fill: 'backwards' }));
  }

  // ── Markers that glide ─────────────────────────────────────
  // Slides `mark` to sit behind `to`, starting behind `from` when there is one.
  function glide(mark, to, from) {
    const put = (n) => { mark.style.translate = `${n.offsetLeft}px 0`; mark.style.width = `${n.offsetWidth}px`; };
    if (!to || !to.offsetWidth) return false;
    if (from) { mark.style.transition = 'none'; put(from); void mark.offsetWidth; }
    mark.style.transition = from === null ? 'none' : '';
    put(to);
    return true;
  }

  // ── A tick you can feel ────────────────────────────────────
  // Android has an API for this. On an iPhone, a hidden switch makes the same tick
  // when it flips, on the versions that allow it. Elsewhere nothing happens.
  const flip = h('input', { type: 'checkbox', tabindex: '-1' }), lever = h('label.lever', { 'aria-hidden': 'true' }, flip);
  flip.setAttribute('switch', '');
  document.body.append(lever);
  lever.addEventListener('click', (ev) => ev.stopPropagation());
  function tick() {
    A.sound.play('tap');
    if (still()) return;
    try { if (navigator.vibrate) navigator.vibrate(8); else lever.click(); } catch { /* not here */ }
  }

  A.feel = { leave, swap, glide, tick, rest, GLIDE };
})(window.App);
