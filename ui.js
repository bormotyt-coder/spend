// ═══════════════════════════════════════════════════════════════
// Shared state and building blocks. All bank and user text is inserted as
// text nodes, never HTML: anyone can text your phone.
// ═══════════════════════════════════════════════════════════════
window.App = (function () {
  'use strict';

  const P = window.SpendParser, L = window.SpendPlan, S = window.SpendStore;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const USD_TO_AED = 3.6725;                      // the dirham is pegged to the dollar

  const state = {
    ready: false, rows: [], settings: Object.assign({}, S.DEFAULTS, window.SpendLook.current),
    tab: 'home', period: null, category: null, day: null, query: '', notice: '',
    fresh: new Set(), shown: null, planTab: 'money', listView: 'list', account: null, page: null, trail: [], denTab: 'play', find: '',
    whatif: { price: '', parts: '4', months: '3', cuts: {}, dropped: [] },
  };

  // ── DOM ────────────────────────────────────────────────────
  // h('button.primary', { onclick }, 'Save'): children are nodes or plain text.
  function h(spec, props, ...children) {
    const [tag, ...classes] = spec.split('.');
    const n = document.createElement(tag || 'div');
    if (classes.length) n.className = classes.join(' ');
    if (tag === 'button') n.type = 'button';
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'style') for (const [p, x] of Object.entries(v)) n.style.setProperty(p, x);
      else if (k in n && typeof v !== 'string') n[k] = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...children.flat(3).filter(c => c !== null && c !== undefined && c !== false && c !== ''));
    return n;
  }
  function svg(tag, attrs, ...children) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    n.append(...children);
    return n;
  }
  function icon(name) {
    const pixels = window.SpendPixicons.icon(name);
    if (pixels) return pixels;
    const shapes = window.SpendIcons[name] || window.SpendIcons.other;
    return svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, ...shapes.map(([t, a]) => svg(t, a)));
  }

  // ── Dates (local time, not UTC) ────────────────────────────
  const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => localDate(new Date());
  const periodOf = (date) => L.periodStart(date, state.settings.payday);
  const shortDate = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
  const monthYear = (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
  const periodName = (start) => `${shortDate(start)} – ${shortDate(L.addDays(L.shiftPeriod(start, 1), -1))}`;
  const weekday = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${d}T00:00:00Z`).getUTCDay()];
  function dayName(date) {
    if (date === today()) return 'Today';
    if (date === L.addDays(today(), -1)) return 'Yesterday';
    if (date === L.addDays(today(), 1)) return 'Tomorrow';
    return `${weekday(date)} ${shortDate(date)}`;
  }
  // Noon keeps the chosen day stable across time zones.
  // `n` keeps several added together in order.
  const atNoon = (date, n = 0) => new Date((date === today() ? Date.now() : Date.parse(`${date}T12:00:00`)) + n * 1000).toISOString();

  // ── Money ──────────────────────────────────────────────────
  // Decimals only when there are some: "AED 45", "AED 45.50".
  function number(n, currency) {
    const digits = ['KWD', 'BHD', 'OMR', 'JOD'].includes(currency) ? 3 : 2;
    const whole = Math.abs(n - Math.round(n)) < 0.001;
    return Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : digits, maximumFractionDigits: whole ? 0 : digits });
  }
  const money = (n, currency = state.settings.currency) => `${n < -0.0005 ? '−' : ''}${currency} ${number(n, currency)}`;
  // Whole units. Rounds what you have down, never up.
  const whole = (n) => money(Math.floor(n + 1e-6));
  const wholeUp = (n) => money(Math.ceil(n - 1e-6));
  function amount(n, opts = {}) {
    const cur = opts.currency || state.settings.currency;
    const sign = opts.plus ? '+' : n < -0.0005 ? '−' : '';
    return h(`span.amt${opts.cls ? `.${opts.cls}` : ''}`, null, sign, h('span.cur', null, cur), ` ${number(n, cur)}`);
  }
  // The amount in your currency, or null if there is no reliable rate.
  function inHome(n, currency) {
    if (n === null) return null;
    if (currency === state.settings.currency) return n;
    if (state.settings.currency === 'AED' && currency === 'USD') return Math.round(n * USD_TO_AED * 100) / 100;
    return null;
  }
  function amountFrom(text, currency) {
    const clean = String(text).trim().replace(/\s/g, '');
    if (!/^\d[\d.,]*$/.test(clean)) return null;
    const n = P.toNumber(clean, currency);
    return n > 0 ? n : null;
  }
  // Blank counts as zero; anything that isn't a number is an error (null).
  function optionalAmount(text, currency) {
    const raw = String(text).trim();
    return !raw || /^0+([.,]0+)?$/.test(raw) ? 0 : amountFrom(raw, currency);
  }
  const sum = (list) => list.reduce((a, t) => a + Math.round((t.value || 0) * 1000), 0) / 1000;

  // ── Categories ─────────────────────────────────────────────
  const LOOK = {
    delivery: ['delivery', 45], fun: ['fun', 330], dining: ['dining', 25], groceries: ['groceries', 145],
    transport: ['transport', 235], shopping: ['shopping', 305], travel: ['travel', 205], health: ['health', 10],
    home: ['rent', 75], loans: ['loans', 265], bills: ['bills', 95], subs: ['subs', 285],
    family: ['family', 180], cash: ['cash', 125], transfer: ['transfer', 220], fees: ['fees', 15], other: ['other', 250],
  };
  const categories = () => [
    ...P.CATEGORIES.map(([id, name]) => ({ id, name, icon: LOOK[id][0], hue: LOOK[id][1] })),
    ...(state.settings.cats || []),
  ];
  const category = (id) => categories().find(c => c.id === id) || categories().find(c => c.id === 'other');
  const badge = (c) => h('span.badge', { style: { '--ch': String(c.hue) } }, icon(c.icon));
  // The shop's own mark when we have it, otherwise the fallback (a category badge).
  function logo(name, fallback) {
    const b = window.SpendBrands.find(name);
    if (!b) return fallback;
    const art = b.kind === 'text' ? h(`span.brand-text.len${Math.min(5, b.text.length)}`, null, b.text)
      : svg('svg', { viewBox: b.box, 'aria-hidden': 'true' }, ...b.shapes.map(([t, a]) => svg(t, a)));
    return h(`span.badge.brand.${b.kind}`, { style: { '--brand': b.bg, '--brand-ink': b.fg }, role: 'img', 'aria-label': b.name }, art);
  }
  // Something without a mark of its own: its first letter, always in the same colour.
  function letter(name) {
    const text = String(name || '').trim();
    if (/insur|shield|takaful/i.test(text)) return badge({ icon: 'shield', hue: 205 });
    const first = (text.match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase();
    let hue = 7;
    for (const c of text.toLowerCase()) hue = (hue * 31 + c.codePointAt(0)) % 360;
    return h('span.badge.letter', { style: { '--ch': String(hue) }, 'aria-hidden': 'true' }, first);
  }
  const heading = (name, text) => h('h2', null, icon(name), h('span', null, text));

  // ── Model: stored row → transaction ────────────────────────
  function model(row) {
    const p = row.raw_text ? P.parse(row.raw_text) : {};
    const e = row.edits || {};
    const t = {
      row, parsed: p,
      amount: e.amount ?? p.amount ?? null,
      currency: e.currency ?? p.currency ?? state.settings.currency,
      merchant: e.merchant ?? p.merchant ?? '',
      kind: e.kind ?? p.kind ?? 'expense',
      date: e.date ?? localDate(new Date(row.received_at)),
      note: e.note ?? '',
      at: row.received_at,
      side: e.account ?? p.account ?? '',          // which account, if known
      worth: e.worth ?? null,                      // would you buy it again? null until you say
      split: e.bnpl || null,                       // { id, by, total, parts } for Tabby and Tamara
    };
    t.account = t.side || state.settings.defaultAccount;
    if (t.amount === null && ['expense', 'income', 'refund'].includes(t.kind)) t.kind = 'review';
    t.value = inHome(t.amount, t.currency);
    t.commit = t.split || !['expense', 'refund'].includes(t.kind) ? null : L.findCommitment(state.settings, `${t.merchant} ${row.raw_text || ''}`, t.value);
    // A transfer you've told me about before: same amount, same answer.
    const told = p.transfer && t.amount !== null && e.kind === undefined && !e.category && (state.settings.transfers || {})[t.amount];
    if (told === 'own') { t.kind = 'ignored'; t.parsed = Object.assign({}, p, { reason: 'Moved to your own account' }); }
    else if (told) t.kind = 'expense';
    t.category = category(e.category ?? (told && told !== 'own' ? told : null)
      ?? (t.commit && t.commit.category)
      ?? P.categorize(t.merchant, state.settings.rules, row.raw_text)).id;
    return t;
  }
  const transactions = () => {
    const list = window.SpendStats.tidy(state.rows.map(model), state.settings)
      .sort((a, b) => b.date.localeCompare(a.date) || b.row.received_at.localeCompare(a.row.received_at));
    L.learnPaydays(list, state.settings);
    return list;
  };

  // The newest text your iPhone forwarded by itself.
  const lastText = () => state.rows.reduce((a, r) => r.source === 'sms' && r.received_at > a ? r.received_at : a, '') || null;
  function ago(at) {
    const mins = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 6e4));
    const say = (n, word) => `${n} ${word}${n === 1 ? '' : 's'} ago`;
    return mins < 2 ? 'just now' : mins < 60 ? say(mins, 'minute') : mins < 48 * 60 ? say(Math.round(mins / 60), 'hour') : say(Math.round(mins / 1440), 'day');
  }

  // ── Small pieces ───────────────────────────────────────────
  const meter = (share, over) => h('span.meter', null,
    h(`span.meter-fill${over ? '.over' : ''}`, { style: { width: `${Math.max(0, Math.min(1, share || 0)) * 100}%` } }));
  // A limit's bar: green, amber when it's going faster than the days, red when
  // it's gone. `day` (0 to 1) puts a tick where you'd be if you spent evenly.
  // Nothing under a quarter counts as fast, or one lunch on payday would set it off.
  const tooFast = (share, day) => day !== null && share <= 1 && share > Math.max(0.25, day + 0.05);
  const limitMeter = (share, day) => h('span.meter.limit', null,
    h(`span.meter-fill${share > 1 ? '.over' : tooFast(share, day) ? '.fast' : '.fine'}`, { style: { width: `${Math.max(0, Math.min(1, share)) * 100}%` } }),
    day !== null && h('i.tick', { style: { left: `${Math.min(1, day) * 100}%` }, 'aria-hidden': 'true' }));
  let slid = null;                                // the last one picked
  function segmented(options, value, onPick, label) {
    const box = h('div.segmented', { role: 'group', 'aria-label': label }), thumb = h('span.thumb', { 'aria-hidden': 'true' });
    const buttons = options.map(([id, text]) => h('button', {
      'aria-pressed': String(id === value), 'data-value': id,
      onclick(ev) {
        const from = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true'), to = buttons.indexOf(ev.currentTarget);
        if (from === to) return;
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
        window.App.feel.tick();
        slid = { label, from, at: performance.now() };
        const page = box.closest('.top');
        onPick(id);
        if (box.isConnected) window.App.feel.glide(thumb, buttons[to]);
        else if (page) window.App.feel.swap(to > from ? 1 : -1);
      },
    }, text));
    box.append(thumb, ...buttons);
    // Picking often redraws the page, so the new copy starts where the old one was.
    requestAnimationFrame(() => {
      const from = slid && slid.label === label && performance.now() - slid.at < 400 ? buttons[slid.from] : null;
      const on = buttons.find(b => b.getAttribute('aria-pressed') === 'true');
      if (box.isConnected && window.App.feel.glide(thumb, on, from)) box.classList.add('glides');
    });
    return box;
  }
  const field = (label, input, hint) => h('label.field', null, h('span', null, label), input, hint && h('small', null, hint));
  const input = (name, props) => h('input', Object.assign({ name, autocomplete: 'off' }, props));
  const moneyInput = (name, value, props) => input(name, Object.assign({ inputmode: 'decimal', value: value ? String(value) : '', placeholder: '0' }, props));

  let toastTimer;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The top open sheet, which anything floating must sit inside to be seen.
  const layer = () => [...document.querySelectorAll('dialog[open]:not(.closing)')].pop() || document.body;

  // Rolls a number from one value to another. The node's last child is the text.
  function countUp(node, from, to, currency = state.settings.currency) {
    if (!node || calm() || from === to) return;
    const label = node.lastChild, end = label.nodeValue, began = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - began) / 700);
      if (k === 1) { label.nodeValue = end; return; }
      label.nodeValue = ` ${number(Math.round(from + (to - from) * (1 - (1 - k) ** 3)), currency)}`;
      requestAnimationFrame(step);
    };
    step(began);
  }
  // A tick that pops after you add something.
  function burst(name = 'check') {
    window.App.sound.play(name === 'snow' ? 'freeze' : 'add');
    if (calm()) return;
    const n = window.App.play.playing() ? h('div.burst.pet', { 'aria-hidden': 'true' }, window.App.play.portrait()) : h('div.burst', { 'aria-hidden': 'true' }, icon(name));
    layer().append(n);
    setTimeout(() => n.remove(), 900);
  }
  function confetti() {
    window.App.sound.play('win');
    if (calm()) return;
    const box = h('div.confetti', { 'aria-hidden': 'true' }, Array.from({ length: 36 }, (_, i) => h('i', { style: {
      '--x': `${(Math.random() - .5) * 340}px`, '--y': `${-80 - Math.random() * 260}px`, '--r': `${Math.random() * 720 - 360}deg`,
      '--d': `${Math.random() * .15}s`, '--ch': String((i * 47) % 360),
    } })));
    layer().append(box);
    setTimeout(() => box.remove(), 1600);
  }

  // A few pixels that jump from under your finger.
  function sparks(x, y) {
    if (calm() || !document.body.animate) return;
    const tones = ['var(--accent)', 'var(--glow)', '#ffd34d'];
    for (let i = 0; i < 7; i++) {
      const n = h('i.spark', { 'aria-hidden': 'true', style: { left: `${x}px`, top: `${y}px`, background: tones[i % 3] } }), a = i / 7 * Math.PI * 2 + Math.random(), far = 22 + Math.random() * 22;
      layer().append(n);
      n.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * far}px, ${Math.sin(a) * far}px) scale(.4)`, opacity: 0 }], { duration: 380, easing: 'steps(7)' }).finished.finally(() => n.remove());
    }
  }

  function toast(text, action) {
    const box = document.getElementById('toast');
    // Inside an open sheet, or the sheet would cover it.
    layer().append(box);
    box.replaceChildren(text, ...(action ? [h('button', { onclick() { box.classList.remove('show'); action.run(); } }, action.label)] : []));
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), action ? 6000 : 2500);
  }

  // A bottom sheet. Closes by ✕, Esc, tapping outside or dragging it down.
  function sheet({ title, body, submit, onSubmit, remove, id }) {
    const err = h('p.err', { role: 'alert' });
    const close = () => {
      if (!dlg.isConnected || dlg.classList.contains('closing')) return;
      document.body.append(document.getElementById('toast'));
      if (calm()) { dlg.close(); return; }
      dlg.classList.add('closing');                 // slide away, then close
      setTimeout(() => dlg.close(), 230);
    };
    const save = submit && h('button.primary', {}, submit);
    if (save) save.type = 'submit';
    const form = h('form', { novalidate: true, async onsubmit(ev) {
      ev.preventDefault();
      if (!onSubmit) return;
      err.textContent = '';
      if (save) save.disabled = true;
      try {
        const problem = await onSubmit(form.elements);
        if (problem) err.textContent = problem; else close();
      } catch (e) { err.textContent = e.message; }
      if (save) save.disabled = false;
    } },
    h('header', null, h('h2', null, title), h('button.round', { 'aria-label': 'Close', onclick: () => close() }, icon('x'))),
    h('div.sheet-body', null, body),
    err,
    (save || remove) && h('footer', null,
      remove && h('button.quiet.danger', { async onclick() { try { await remove(); close(); } catch (e) { err.textContent = e.message; } } }, icon('trash'), 'Delete'),
      save));
    const grab = h('div.grab', { 'aria-hidden': 'true' });
    const dlg = h('dialog.sheet', { id, 'aria-label': title, onclose() { if (dlg.querySelector('#toast')) document.body.append(document.getElementById('toast')); dlg.remove(); }, onclick: (ev) => { if (ev.target === dlg) close(); } }, grab, form);

    // Follows your finger down, resists going up, and springs back or flies off on a flick.
    let from = null, y = 0, seen = 0, flick = 0;
    const settle = () => { from = null; dlg.classList.remove('held'); dlg.style.translate = ''; };
    grab.addEventListener('pointerdown', (ev) => { from = y = ev.clientY; seen = ev.timeStamp; flick = 0; dlg.classList.add('held'); grab.setPointerCapture(ev.pointerId); });
    grab.addEventListener('pointermove', (ev) => {
      if (from === null) return;
      if (ev.timeStamp > seen) flick = (ev.clientY - y) / (ev.timeStamp - seen);
      y = ev.clientY; seen = ev.timeStamp;
      const by = y - from;
      dlg.style.translate = `0 ${by > 0 ? by : -4 * Math.sqrt(-by)}px`;
    });
    grab.addEventListener('pointerup', (ev) => { if (from === null) return; const by = ev.clientY - from; if (by > 110 || (by > 24 && flick > .6)) { from = null; dlg.classList.remove('held'); close(); } else settle(); });
    grab.addEventListener('pointercancel', settle);

    document.body.append(dlg);
    dlg.showModal();
    return { dlg, form, close, error: (text) => { err.textContent = text; } };
  }

  return {
    P, L, S, T: window.SpendStats, state, h, svg, icon, localDate, today, periodOf, shortDate, monthYear, periodName, weekday, dayName, atNoon,
    number, money, whole, wholeUp, amount, amountFrom, optionalAmount, sum, categories, category, badge, transactions, lastText, ago,
    logo, letter, heading, meter, limitMeter, tooFast, segmented, field, input, moneyInput, toast, sheet, countUp, burst, confetti, sparks, calm, MONTHS,
  };
})();
