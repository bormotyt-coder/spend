// ═══════════════════════════════════════════════════════════════
// What happens as you scroll. The header folds into a slim bar that keeps the
// figure you need in sight and follows where you are:
//   • Activity: the day you're on, over a strip of the pay period you can drag
//   • Plan: your salary counting down past each thing it pays for
//   • Insights and longer pages: the section you're in, one tap from the rest
// Charts draw when you reach them, and the tab bar steps back while you read.
//
// A screen can return `bar`: false for none, or any of
//   { label, sub, value, bad, lead }   what it says before you reach anything
//   { at: { id: [label, value] }, names: { id: short name } }   per section
//   { dates: [...] }              the day strip
//   { steps: [{ label, value, share, hue }] }   the countdown, one per row
//   { left: 0…1 }                 the line along the bottom
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { h, icon, amount, dayName } = A;
  const main = document.getElementById('screen'), bar = document.getElementById('bar'), tabs = document.querySelector('.tabbar');
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let conf = null, marks = [], now = -2, turn = 0, max = 0, high = 0, shown = false;
  let row = null, label = null, value = null, rail = null, bits = [];
  let last = 0, swing = 0, deepest = 0, queued = false, holding = false;

  // Where something sits in the page, whatever animation it's in the middle of.
  const topOf = (n) => { let y = 0; for (; n && n !== main; n = n.offsetParent) y += n.offsetTop; return y; };

  // The line that decides where you are. It sits just under the bar, then slides
  // down over the last screenful so the end of the page can be reached too.
  function lineAt(top) {
    const room = Math.min(max, main.clientHeight * .9) || 1;
    return top + high + 14 + clamp(1 - (max - top) / room, 0, 1) * Math.max(0, main.clientHeight - high - 14 - 110);
  }
  function seek(y) {
    let a = 0, b = max;
    for (let i = 0; i < 24; i++) { const mid = (a + b) / 2; if (lineAt(mid) < y) a = mid; else b = mid; }
    return Math.ceil(b);
  }
  const go = (top, smooth = true) => main.scrollTo({ top, behavior: smooth && !still() ? 'smooth' : 'instant' });

  function say(text, node, bad) {
    label.textContent = text;
    value.replaceChildren(node instanceof Node ? node.cloneNode(true) : document.createTextNode(node ?? ''));
    value.classList.toggle('bad', Boolean(bad));
  }

  // ── The three rails ────────────────────────────────────────
  function dayRail(dates) {
    bits = dates.map(() => h('span', null, h('i')));
    const strip = h('div.bar-days', { role: 'slider', tabindex: '0', 'aria-label': 'Day', 'aria-valuemin': '1', 'aria-valuemax': String(dates.length) }, bits);
    const near = (i) => marks.map((m, k) => [Math.abs(dates.indexOf(m.date) - i), k]).sort((a, b) => a[0] - b[0])[0];
    const pull = (ev) => {
      const box = strip.getBoundingClientRect(), hit = near(clamp(Math.floor((ev.clientX - box.left) / box.width * dates.length), 0, dates.length - 1));
      if (hit) go(seek(marks[hit[1]].y), false);
    };
    const drop = () => { holding = false; strip.classList.remove('held'); };
    strip.addEventListener('pointerdown', (ev) => { holding = true; strip.classList.add('held'); strip.setPointerCapture(ev.pointerId); pull(ev); });
    strip.addEventListener('pointermove', (ev) => { if (holding) pull(ev); });
    for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) strip.addEventListener(e, drop);
    strip.addEventListener('keydown', (ev) => {
      const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[ev.key];
      if (!step || !marks.length) return;
      ev.preventDefault();
      go(seek(marks[clamp(now + step, 0, marks.length - 1)].y), false);
    });
    return strip;
  }
  const chipRail = () => h('nav.bar-chips', { 'aria-label': 'On this page' }, bits = marks.map((m) => h('button', { onclick: () => go(seek(m.y)) }, m.name)));
  const stepRail = (steps) => h('div.bar-steps', { 'aria-hidden': 'true' }, bits = steps.map((s) => h('i', { style: { '--w': String(Math.max(s.share, .012) * 100), '--ch': String(s.hue) } })));

  // ── Reading the page ───────────────────────────────────────
  // Runs when the page's shape changes: a redraw, a search, something unfolding.
  function measure() {
    if (!conf || !row) return;
    max = main.scrollHeight - main.clientHeight;
    const body = main.querySelector(':scope > .body');
    if (conf.dates) {
      marks = [...body.querySelectorAll('.day-group[data-date]')].map((n) => ({ n, date: n.dataset.date, total: Number(n.dataset.total), y: topOf(n) }));
      const fits = marks.length > 1 && marks.every((m) => conf.dates.includes(m.date));
      if (fits !== Boolean(rail)) { if (rail) rail.remove(); rail = fits ? dayRail(conf.dates) : null; if (rail) bar.append(rail); }
      if (rail) {
        const by = new Map(marks.map((m) => [m.date, m.total])), top = Math.max(1, ...by.values());
        bits.forEach((b, i) => { const d = conf.dates[i]; b.classList.toggle('has', by.has(d)); b.firstChild.style.height = `${by.has(d) ? Math.max(14, by.get(d) / top * 100) : 0}%`; });
      }
    } else if (conf.steps) {
      marks = [...body.querySelectorAll('#breakdown .rows > li')].map((n) => ({ n, y: topOf(n) + n.offsetHeight / 2 }));
      if (!rail) bar.append(rail = stepRail(conf.steps));
    } else {
      const found = [...body.children].filter((n) => n.id && n.tagName === 'SECTION' && n.querySelector('h2'));
      const same = found.length === marks.length && found.every((n, i) => n === marks[i].n);
      marks = found.map((n) => ({ n, id: n.id, name: (conf.names || {})[n.id] || n.querySelector('h2').textContent, y: topOf(n) }));
      const wanted = marks.length > (conf.at ? 1 : 2) && max > main.clientHeight * .3;
      if (rail && (!wanted || !same)) { rail.remove(); rail = null; }
      if (wanted && !rail) bar.append(rail = chipRail());
      if (!wanted && !conf.at) marks = [];
    }
    high = bar.offsetHeight;
    main.style.scrollPaddingTop = `${high + 8}px`;
    const until = [...main.querySelectorAll('.top .hero-number, .top .segmented, .top .search')].pop() || main.querySelector('.top .title-row');
    turn = until ? Math.max(24, topOf(until) + until.offsetHeight - high) : 60;
    now = -2;
    follow();
  }

  // ── Following along ────────────────────────────────────────
  function follow() {
    const top = main.scrollTop;
    // The tab bar steps back as you read on, and returns as soon as you head back up.
    if (Math.sign(top - last) !== Math.sign(swing)) swing = 0;
    swing += top - last; last = top;
    if (top < 60 || swing < -30) tabs.classList.remove('small');
    else if (swing > 40 && conf && !holding) tabs.classList.add('small');
    if (!conf || !row) { show(false); return; }
    show(top > turn);
    const line = lineAt(top);
    let at = -1;
    for (let i = 0; i < marks.length && marks[i].y <= line; i++) at = i;
    if (at === now) return;
    now = at;
    const m = marks[at];
    if (conf.dates) {
      if (m) say(dayName(m.date), amount(m.total)); else say(conf.label, conf.value);
      const i = m ? conf.dates.indexOf(m.date) : -1;
      if (rail) {
        bits.forEach((b, k) => b.classList.toggle('on', k === i));
        if (m) { rail.setAttribute('aria-valuenow', String(i + 1)); rail.setAttribute('aria-valuetext', dayName(m.date)); }
      }
    } else if (conf.steps) {
      const s = conf.steps[at];
      if (s) say(s.label, s.value); else say(conf.label, conf.value);
      bits.forEach((b, k) => b.classList.toggle('gone', k < at));
      marks.forEach((x, k) => x.n.classList.toggle('counted', k === at));
    } else {
      const own = m && conf.at && conf.at[m.id];
      if (own) say(own[0], own[1]); else say(conf.label, conf.value ?? (m ? m.name : ''), conf.bad);
      bits.forEach((b, k) => { if (k === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      if (rail && bits[at]) rail.scrollTo({ left: bits[at].offsetLeft - (rail.clientWidth - bits[at].offsetWidth) / 2, behavior: still() || !shown ? 'instant' : 'smooth' });
    }
  }
  function show(on) {
    if (on === shown) return;
    shown = on;
    bar.classList.toggle('on', on);
    bar.inert = !on;
  }
  main.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; deepest = Math.max(deepest, main.scrollTop); follow(); });
  }, { passive: true });

  const sizes = new ResizeObserver(() => measure());

  // ── Charts draw when you get to them ───────────────────────
  const seen = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { e.target.classList.add('draw'); seen.unobserve(e.target); }
  }, { root: main, rootMargin: '0px 0px -30px 0px' });
  function charts(entering) {
    seen.disconnect();
    if (entering) deepest = 0;
    const reached = deepest + main.clientHeight - 30;
    for (const n of main.querySelectorAll('.meter-fill, .gantt-bar, .line-chart, .columns, .flow-art')) {
      // Anything already looked at stays as it is.
      if (topOf(n.closest('svg') ? n.parentElement : n) >= reached) seen.observe(n); else if (entering) n.classList.add('draw');
    }
  }

  // Called with every redraw, before any number starts rolling.
  function mount(wanted, entering) {
    sizes.disconnect();
    const head = main.querySelector('.top'), title = head.querySelector('h1');
    conf = wanted === false || !title ? null : Object.assign({}, wanted);
    marks = []; bits = []; rail = null; now = -2;
    if (entering) { last = 0; swing = 0; tabs.classList.remove('small'); }
    if (!conf) { row = null; bar.replaceChildren(); show(false); main.style.scrollPaddingTop = ''; charts(entering); return; }
    if (!conf.label) {
      const total = head.querySelector('#page-total');
      conf.label = title.textContent;
      if (total) conf.value = total.firstElementChild || total.textContent;
    }
    if (conf.value instanceof Node) conf.value = conf.value.cloneNode(true);
    const back = head.querySelector('#back');
    label = h('span.bar-label'); value = h('span.bar-value');
    row = h('div.bar-row', null,
      back && h('button.round', { 'aria-label': 'Back', onclick: () => A.back() }, icon('left')),
      h('button.bar-main', { 'aria-label': 'Back to the top', onclick: () => go(0) }, conf.lead, h('span.bar-text', null, h('span.bar-names', null, label, conf.sub && h('span.bar-sub', null, conf.sub)), value), !conf.act && icon('up')),
      conf.act);
    bar.replaceChildren(row);
    if (conf.left !== undefined) bar.append(h('div.bar-left', { 'aria-hidden': 'true' }, h('i', { style: { width: `${clamp(conf.left, 0, 1) * 100}%` } })));
    say(conf.label, conf.value, conf.bad);
    charts(entering);
    const body = main.querySelector(':scope > .body');
    if (body) sizes.observe(body);
    sizes.observe(main);
    measure();
  }

  A.journey = { mount, toTop: () => go(0) };
})(window.App);
