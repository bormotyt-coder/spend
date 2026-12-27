// ═══════════════════════════════════════════════════════════════
// Loading, saving, navigation.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { S, state, h, icon, toast, today, category } = A;
  const $ = (id) => document.getElementById(id);
  const TABS = { home: ['home', 'Home'], activity: ['list', 'Activity'], insights: ['chart', 'Insights'], plan: ['wallet', 'Plan'] };

  const counts = new Map();                       // last value of each rolling number
  let settle = 0, arrived = false, fade = 0;

  // Plays the entrance once; later redraws stay still.
  // dir: 'in' and 'out' of something, or 'next' and 'prev' between tabs.
  function enter(dir = '') {
    const screen = $('screen');
    A.feel.leave(dir);
    screen.dataset.dir = dir;
    screen.classList.remove('enter');
    void screen.offsetWidth;                      // restart the animations
    screen.classList.add('enter');
    clearTimeout(settle);
    settle = setTimeout(() => screen.classList.remove('enter'), 1300);
  }
  // Pages opened from a tab still belong to it.
  const root = () => state.trail.length ? state.trail[0].tab : state.tab;
  // The marker that slides under the current tab.
  function slidePill() {
    const pill = document.querySelector('.tabbar .pill');
    const on = document.querySelector(`[data-tab="${root()}"]`);
    pill.style.opacity = on ? '1' : '0';
    if (!on) return;
    const x = `${on.offsetLeft + on.offsetWidth / 2 - pill.offsetWidth / 2}px 0`;
    // It stretches as it goes, like a drop of water.
    if (pill.style.translate && pill.style.translate !== x && !A.calm()) pill.animate([{ scale: '1 1' }, { scale: '1.22 .86', offset: .35 }, { scale: '.96 1.05', offset: .75 }, { scale: '1 1' }], { duration: 480, easing: 'ease-out' });
    pill.style.translate = x;
  }
  addEventListener('resize', slidePill);

  // The strip behind the clock only shows once content has scrolled under it.
  const shade = () => { document.querySelector('.status-strip').style.opacity = String(Math.min(1, $('screen').scrollTop / 60)); };
  $('screen').addEventListener('scroll', shade, { passive: true });

  // On some iOS versions a Home Screen app's view ends a status bar's height above
  // the bottom of the screen. Nothing can be drawn there, so don't pad for the home bar too.
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const fit = () => document.documentElement.classList.toggle('short', installed() && innerHeight > innerWidth && screen.height - innerHeight > 20);
  addEventListener('resize', fit);
  addEventListener('pageshow', fit);
  fit();

  let opening;                                    // waiting for the opening animation
  A.render = (entering) => {
    if (!state.ready) return;                     // nothing loaded yet: keep the placeholder
    if (!window.SpendLogo.open) { opening = opening || window.SpendLogo.ready.then(() => A.render()); return; }
    requestAnimationFrame(window.SpendLogo.lift);
    window.SpendLook.apply(state.settings.theme, state.settings.mode, state.settings.pattern);
    if (state.tab === 'talk' && !entering && A.talk.typing()) { state.settings = A.L.settleCardBill(A.transactions(), state.settings); A.talk.draw(); return; }
    const first = !arrived;
    arrived = true;
    if (first) enter();
    state.settings = A.L.settleCardBill(A.transactions(), state.settings);
    if (state.tab === 'den' && !A.play.playing()) state.tab = 'home';
    const view = A.screens[state.tab]();
    if (!view) { A.back(true); return; }          // what it showed has been deleted
    const { head, body, cls, bar } = view;
    $('screen').replaceChildren(
      h(`header.top.${state.tab}${cls ? `.${cls}` : ''}`, null, h('div.inner', null, head)),
      h('div.inner.body', null, state.notice && h('p.notice', { id: 'notice' }, icon('cloud'), state.notice), body));
    for (const b of document.querySelectorAll('[data-tab]')) {
      if (b.dataset.tab === root()) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    for (const rows of $('screen').querySelectorAll('.rows')) [...rows.children].slice(0, 9).forEach((li, i) => li.style.setProperty('--n', String(i)));
    slidePill();
    A.journey.mount(bar, entering || first);
    shade();
    for (const n of $('screen').querySelectorAll('[data-count]')) {
      const to = Number(n.dataset.count), from = counts.get(n.dataset.key);
      counts.set(n.dataset.key, to);
      if (entering || first) A.countUp(n, 0, to);
      else if (from !== undefined) A.countUp(n, from, to);
    }
    if (state.fresh.size && !fade) fade = setTimeout(() => { state.fresh.clear(); fade = 0; }, 1500);
  };

  // Go to a screen, optionally already filtered.
  A.show = (tab, filter) => {
    const order = Object.keys(TABS), was = order.indexOf(root()), will = order.indexOf(tab);
    state.trail = [];
    state.tab = tab;
    Object.assign(state, { category: null, account: null, day: null, query: '' }, filter);
    enter(was === will || was < 0 || will < 0 ? '' : will > was ? 'next' : 'prev');
    $('screen').scrollTop = 0;
    A.render(true);
  };

  // Go into something, keeping your place. Also works with the swipe-back gesture.
  A.open = (name, id) => {
    const { tab, page, period, day, category: cat, account, query, planTab, listView } = state;
    state.trail.push({ tab, page, period, day, category: cat, account, query, planTab, listView, top: $('screen').scrollTop });
    if (A.screens[name]) state.tab = name; else Object.assign(state, { tab: 'page', page: { name, id } });
    history.pushState({ spend: state.trail.length }, '');
    enter('in');
    $('screen').scrollTop = 0;
    A.render(true);
  };
  // `swiped`: the phone has already slid the old page away itself.
  function pop(swiped) {
    const was = state.trail.pop();
    if (!was) { if (state.tab === 'page' || !TABS[state.tab]) A.show('home'); return; }
    const { top, ...place } = was;
    Object.assign(state, place);
    enter(swiped ? '' : 'out');
    A.render();
    $('screen').scrollTop = top;
  }
  // `now`: the page can't be shown, so leave without waiting for the browser.
  A.back = (now) => { if (now || !state.trail.length || !history.state) pop(); else history.back(); };
  addEventListener('popstate', (ev) => { if (state.trail.length) pop(ev.hasUAVisualTransition); });

  let saves = 0;
  A.save = async (changes) => {
    try {
      // Build on what is stored now. If that can't be read, nothing is saved,
      // so a failed load can never overwrite your account with blanks.
      const next = Object.assign(await S.getSettings(), changes);
      await S.saveSettings(next);
      state.settings = next;
      saves++;
    } catch (e) { A.render(); throw e; }
    S.remember(state.rows, state.settings);
    A.render();
    A.play.check();
  };

  let loading = 0;
  A.refresh = async () => {
    const mine = ++loading, savesBefore = saves;
    let ok = true;
    try {
      const [rows, settings] = await Promise.all([S.list(), S.getSettings()]);
      if (mine !== loading) return false;         // a newer refresh won
      state.rows = rows; state.notice = '';
      if (saves === savesBefore) state.settings = settings;   // else ours is newer
      S.remember(rows, state.settings);
    } catch (e) {
      if (mine !== loading) return false;
      ok = false;
      state.notice = navigator.onLine === false ? "You're offline. Showing what was last saved here." : `Could not load your data: ${e.message}`;
    }
    state.ready = true;
    A.render();
    if (ok) window.SpendLogo.ready.then(() => A.play.check());
    return ok;
  };

  A.hidden = () => document.documentElement.classList.contains('hide-amounts');
  A.toggleHidden = () => {
    const on = document.documentElement.classList.toggle('hide-amounts');
    try { localStorage.setItem('spend_hide', on ? '1' : ''); } catch { /* storage off */ }
    A.render();
  };

  A.exportCsv = () => {
    const cell = (v) => {
      let s = String(v ?? '');
      if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;   // no spreadsheet formulas from SMS text
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = A.transactions().reverse().map(t => [t.date, t.kind, t.amount, t.currency, t.merchant, category(t.category).name, t.note, t.row.raw_text].map(cell).join(','));
    const csv = ['date,type,amount,currency,merchant,category,note,message', ...rows].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    h('a', { href: url, download: `spend-${today()}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ── Start ──────────────────────────────────────────────────
  for (const [id, [ic, name]] of Object.entries(TABS)) {
    const b = document.querySelector(`[data-tab="${id}"]`);
    b.append(icon(ic), h('span', null, name));
    b.addEventListener('click', () => { A.feel.tick(); if (state.tab === id && $('screen').scrollTop > 60) A.journey.toTop(); else A.show(id); });
  }
  $('open-add').append(icon('plus'));
  document.querySelector('.tabbar').prepend(h('span.pill', { 'aria-hidden': 'true' }));
  $('open-add').addEventListener('click', () => { A.feel.tick(); A.sheets.entry(null); });
  document.body.prepend(h('div.drift', { 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, i) => h('i', { style: { '--x': `${(i * 37 + 9) % 100}%`, '--t': `${13 + (i * 7) % 11}s`, '--w': `${-(i * 5) % 19}s` } }))));
  document.addEventListener('click', (ev) => { if (ev.clientX && ev.target.closest('.primary, .quick button, .tabbar button, .chip, .jump button, .wide, .good, .way button')) A.sparks(ev.clientX, ev.clientY); }, true);
  try { if (localStorage.getItem('spend_hide')) document.documentElement.classList.add('hide-amounts'); } catch { /* storage off */ }

  // Texts arrive while the app is in the background.
  let lastDay = today();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || document.activeElement?.id === 'your-name') return;
    if (today() !== lastDay) { lastDay = today(); state.period = null; }
    A.refresh();
  });

  let known;                                      // whose data is on screen
  async function onAuth() {
    const id = S.user ? S.user.id : null;
    if (known !== undefined && known !== id) { A.talk.clear(); state.rows = []; state.settings = Object.assign({}, S.DEFAULTS); counts.clear(); }
    known = id;
    const last = S.cached();
    if (last) { state.rows = last.rows; state.settings = Object.assign({}, S.DEFAULTS, last.settings); state.ready = true; A.render(); }
    if (S.user) {
      try {
        const n = await S.uploadLocal();
        if (n) toast(`Moved ${n} from this phone to your account`);
      } catch (e) { toast(e.message); }
    }
    if (await A.refresh()) { await window.SpendLogo.ready; A.setup.maybe(); }
  }

  S.init(onAuth).then(onAuth, onAuth);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* the app works without it */ });
})(window.App);
