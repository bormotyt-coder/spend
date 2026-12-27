// ═══════════════════════════════════════════════════════════════
// Shortcuts for your thumb, and the noises:
//   • Swipe a purchase left to file it or delete it
//   • Hold the + for more ways to add
//   • Pull a page down to check for new purchases
//   • 8-bit sounds, off until you turn them on
// Everything here can also be reached by tapping.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { P, S, state, h, icon, toast, category, badge } = A;
  const main = document.getElementById('screen');
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  // ── Sounds ─────────────────────────────────────────────────
  // Square waves, like an old handheld. Kept on this phone, not in your account.
  // Each note: [pitch, start, length].
  const TUNES = {
    tap: [[1320, 0, .025]], add: [[660, 0, .06], [990, .06, .09]], coin: [[988, 0, .07], [1319, .07, .2]], yes: [[784, 0, .06], [1175, .06, .1]], no: [[330, 0, .08], [247, .08, .12]],
    freeze: [[1568, 0, .05], [1319, .05, .05], [1047, .1, .05], [784, .15, .14]], win: [[523, 0, .08], [659, .08, .08], [784, .16, .08], [1047, .24, .24]], open: [[523, 0, .04], [784, .04, .06]],
  };
  let ctx = null;
  const on = () => { try { return localStorage.getItem('spend_sound') === '1'; } catch { return false; } };
  function play(name) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!on() || !TUNES[name] || !Audio) return;
    try {
      // Mix with your music, and stay quiet when the phone is on silent.
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      ctx = ctx || new Audio();
      if (ctx.state !== 'running') ctx.resume();
      const out = ctx.createGain();
      out.gain.value = name === 'tap' ? .018 : .05;
      out.connect(ctx.destination);
      for (const [pitch, start, long] of TUNES[name]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + .01 + start;
        o.type = 'square'; o.frequency.value = pitch;
        g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + long);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + long + .02);
      }
    } catch { /* no sound here */ }
  }
  A.sound = { play, on, set(yes) { try { localStorage.setItem('spend_sound', yes ? '1' : ''); } catch { /* storage off */ } if (yes) play('coin'); } };

  // ── Swipe a purchase ───────────────────────────────────────
  const WIDE = 156;
  let open = null, drag = null, swallow = false;
  function shut(li = open, now) {
    if (!li) return;
    if (open === li) open = null;
    const r = li.querySelector(':scope > .row'), acts = li.querySelector(':scope > .swipe-acts');
    li.classList.remove('dragging');
    if (r) r.style.translate = '';
    if (acts) setTimeout(() => { if (open !== li && !(drag && drag.li === li)) { acts.remove(); li.classList.remove('swiping'); } }, now ? 0 : 320);
  }
  const act = (t, run) => () => { const li = open; run(t); shut(li); };
  function reveal(li, t) {
    if (li.querySelector(':scope > .swipe-acts')) return;
    li.classList.add('swiping');
    li.append(h('div.swipe-acts', null,
      h('button', { 'data-act': 'file', onclick: act(t, file) }, icon('tag'), 'Category'),
      h('button.danger', { 'data-act': 'delete', onclick: act(t, (x) => A.sheets.drop(x).catch((e) => toast(e.message))) }, icon('trash'), 'Delete')));
  }
  main.addEventListener('touchstart', (ev) => {
    drag = null; swallow = false;
    const li = ev.target.closest('li[data-row]'), x = ev.touches[0].clientX;
    if (open && (!li || li !== open) && !ev.target.closest('.swipe-acts')) { shut(); swallow = true; return; }
    if (!li || ev.touches.length > 1 || x < 28 || ev.target.closest('.swipe-acts')) return;   // the left edge belongs to the phone's own Back swipe
    drag = { li, x, y: ev.touches[0].clientY, from: li === open ? -WIDE : 0, by: 0, going: false };
  }, { passive: true });
  main.addEventListener('touchmove', (ev) => {
    if (!drag) return;
    const dx = ev.touches[0].clientX - drag.x, dy = ev.touches[0].clientY - drag.y;
    if (!drag.going) {
      if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { if (drag.li === open) shut(); drag = null; return; }
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      if (dx > 0 && !drag.from) { drag = null; return; }
      const t = A.transactions().find((x) => x.row.id === drag.li.dataset.row);
      if (!t) { drag = null; return; }
      drag.going = true;
      reveal(drag.li, t);
      drag.li.classList.add('dragging');
    }
    if (ev.cancelable) ev.preventDefault();
    // Past the buttons it pulls back harder.
    const to = drag.from + dx;
    drag.by = to < -WIDE ? -WIDE + (to + WIDE) * .3 : Math.min(0, to);
    drag.li.querySelector(':scope > .row').style.translate = `${drag.by}px 0`;
  }, { passive: false });
  const release = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.going) return;
    swallow = true;
    d.li.classList.remove('dragging');
    if (d.by < (d.from ? -WIDE * .75 : -WIDE * .35)) { if (open !== d.li) A.feel.tick(); open = d.li; d.li.querySelector(':scope > .row').style.translate = `${-WIDE}px 0`; } else shut(d.li);
  };
  main.addEventListener('touchend', release);
  main.addEventListener('touchcancel', release);
  // Letting go of a swipe, or tapping away from an open one, isn't a tap on the row.
  main.addEventListener('click', (ev) => {
    if (ev.target.closest('.swipe-acts')) return;
    if (swallow || (open && open.contains(ev.target))) { swallow = false; shut(); ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  main.addEventListener('scroll', () => { if (open) shut(); }, { passive: true });

  // One tap files it. The shop is remembered too, unless you say otherwise.
  function file(t) {
    const key = P.merchantKey(t.merchant), always = h('input', { type: 'checkbox', name: 'always' });
    always.checked = true;
    let busy = false;
    const picker = A.sheets.categoryPicker(t.category, async () => {
      if (busy) return;
      busy = true;
      const id = picker.value(), edits = Object.assign({}, t.row.edits), rules = state.settings.rules;
      try {
        if (key && always.checked && !t.split) { delete edits.category; await S.update(t.row.id, { edits }); await A.save({ rules: Object.assign({}, rules, { [key]: id }) }); }
        else { edits.category = id; await S.update(t.row.id, { edits }); }
        state.fresh.add(t.row.id);
        await A.refresh();
        made.close();
        A.sound.play('add');
        setTimeout(() => toast(`Filed under ${category(id).name}`, { label: 'Undo', async run() { try { await S.update(t.row.id, { edits: t.row.edits || {} }); await A.save({ rules: rules || {} }); await A.refresh(); } catch (e) { toast(e.message); } } }), 0);
      } catch (e) { busy = false; made.error(e.message); }
    });
    const made = A.sheet({ id: 'file', title: t.merchant ? `File ${A.kit.calm(t.merchant)}` : 'File it', body: [picker.box, key && !t.split && h('label.check', null, always, h('span', null, 'Do the same for this shop from now on'))] });
  }

  // ── Hold the + ─────────────────────────────────────────────
  const add = document.getElementById('open-add');
  let timer = 0, menu = null, held = false;
  const choices = () => [
    ['snow', 'Sleep on it', () => A.rituals.wish()],
    ['calc', 'What if I buy…', () => A.open('whatif', 'buy')],
    ['message', A.play.playing() ? `Ask ${A.play.nameOf()}` : 'Ask', () => A.open('talk')],
    ['paste', 'Paste bank texts', () => A.sheets.paste()],
    ['receipt', 'Add a purchase', () => A.sheets.entry(null)],
  ];
  const close = () => { if (!menu) return; const m = menu; menu = null; add.classList.remove('turned'); if (A.calm()) { m.close(); return; } m.classList.add('closing'); setTimeout(() => m.close(), 180); };
  function show() {
    if (menu) return;
    A.feel.tick();
    A.sound.play('open');
    const items = choices();
    const m = menu = h('dialog.quick-menu', { id: 'quick-menu', 'aria-label': 'Quick add', onclose() { m.remove(); if (menu === m) menu = null; add.classList.remove('turned'); }, onclick: (ev) => { if (ev.target === m && !held) close(); } },
      h('div', null, items.map(([ic, text, run], i) => h('button', { style: { '--n': String(items.length - 1 - i) }, onclick() { close(); setTimeout(run, A.calm() ? 0 : 190); } }, icon(ic), text))));
    m.addEventListener('cancel', (ev) => { ev.preventDefault(); close(); });
    document.body.append(m);
    m.showModal();
    add.classList.add('turned');
  }
  // Slide from the + straight to what you want and let go, or lift and tap.
  const under = (ev) => { const n = document.elementFromPoint(ev.clientX, ev.clientY); return n && n.closest('#quick-menu button'); };
  add.addEventListener('pointerdown', (ev) => {
    held = false;
    clearTimeout(timer);
    if (ev.pointerType === 'mouse' && ev.button) return;
    timer = setTimeout(() => { held = true; show(); }, 380);
  });
  add.addEventListener('contextmenu', (ev) => { ev.preventDefault(); clearTimeout(timer); held = true; show(); });
  addEventListener('pointermove', (ev) => {
    if (!held || !menu) return;
    const n = under(ev);
    for (const b of menu.querySelectorAll('button')) { if (b === n && !b.classList.contains('on')) A.feel.tick(); b.classList.toggle('on', b === n); }
  });
  const lift = (ev) => { clearTimeout(timer); if (held && menu && ev.type === 'pointerup') { const n = under(ev); if (n) n.click(); } setTimeout(() => { held = false; }, 60); };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  add.addEventListener('click', (ev) => { if (held) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);

  // ── Pull down to check for new purchases ───────────────────
  const FAR = 105;                                // how far your finger goes before it counts
  const drop = h('div.pull', { id: 'pull', 'aria-hidden': 'true' }, window.SpendLogo.mark());
  document.body.append(drop);
  let pull = null, busy = false;
  const lower = (y, turn) => { drop.style.translate = `-50% ${y}px`; drop.style.setProperty('--turn', `${turn}deg`); drop.style.opacity = String(clamp(y / 34, 0, 1)); };
  main.addEventListener('touchstart', (ev) => { pull = !busy && state.ready && main.scrollTop <= 0 && state.tab !== 'talk' && ev.touches.length === 1 && !ev.target.closest('.scene, .strip, .deck, input') ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY, by: 0, sure: false } : null; }, { passive: true });
  main.addEventListener('touchmove', (ev) => {
    if (!pull) return;
    const dy = ev.touches[0].clientY - pull.y, dx = Math.abs(ev.touches[0].clientX - pull.x);
    if (!pull.sure) { if (dy < -6 || dx > 14 && dx > dy || main.scrollTop > 0) { pull = null; return; } if (dy < 14) return; pull.sure = true; drop.classList.add('held'); }
    const was = pull.by;
    pull.by = Math.max(0, dy - 14);
    lower(Math.min(74, pull.by * .5), pull.by * 2.4);
    if (was < FAR && pull.by >= FAR) { A.feel.tick(); drop.classList.add('ready'); } else if (was >= FAR && pull.by < FAR) drop.classList.remove('ready');
  }, { passive: true });
  async function letGo(ev) {
    if (!pull) return;
    const go = ev.type === 'touchend' && pull.by >= FAR;
    pull = null;
    drop.classList.remove('held', 'ready');
    if (!go) { lower(0, 0); return; }
    busy = true;
    drop.classList.add('busy');
    lower(58, 0);
    const had = new Set(state.rows.map((r) => r.id));
    const [ok] = await Promise.all([A.refresh(), new Promise((done) => setTimeout(done, 650))]);
    const n = state.rows.filter((r) => !had.has(r.id)).length;
    drop.classList.remove('busy');
    lower(0, 0);
    busy = false;
    if (ok === false && state.notice) toast('Couldn’t check just now.'); else { if (n) A.sound.play('coin'); toast(n ? `${A.kit.plural(n, 'new purchase')}` : 'You’re up to date.'); }
  }
  main.addEventListener('touchend', letGo);
  main.addEventListener('touchcancel', letGo);
})(window.App);
