// ═══════════════════════════════════════════════════════════════
// Loading, saving, navigation.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { S, state, h, icon, toast, today, category } = A;
  const $ = (id) => document.getElementById(id);
  const TABS = { home: ['home', 'Home'], activity: ['list', 'Activity'], insights: ['chart', 'Insights'], plan: ['wallet', 'Plan'] };

  A.render = () => {
    if (!state.ready) return;                     // nothing loaded yet: keep the placeholder
    window.SpendLook.apply(state.settings.theme, state.settings.mode);
    const { head, body } = A.screens[state.tab]();
    $('screen').replaceChildren(
      h(`header.top.${state.tab}`, null, h('div.inner', null, head)),
      h('div.inner.body', null, state.notice && h('p.notice', { id: 'notice' }, icon('cloud'), state.notice), body));
    for (const b of document.querySelectorAll('[data-tab]')) {
      if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
  };

  // Go to a screen, optionally already filtered.
  A.show = (tab, filter) => {
    state.tab = tab;
    Object.assign(state, { category: null, day: null, query: '' }, filter);
    A.render();
    $('screen').classList.remove('enter');
    void $('screen').offsetWidth;                 // restart the entrance
    $('screen').classList.add('enter');
    window.scrollTo(0, 0);
  };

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
    b.addEventListener('click', () => A.show(id));
  }
  $('open-add').append(icon('plus'));
  $('open-add').addEventListener('click', () => A.sheets.entry(null));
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
    if (known !== undefined && known !== id) { state.rows = []; state.settings = Object.assign({}, S.DEFAULTS); }
    known = id;
    const last = S.cached();
    if (last) { state.rows = last.rows; state.settings = Object.assign({}, S.DEFAULTS, last.settings); state.ready = true; A.render(); }
    if (S.user) {
      try {
        const n = await S.uploadLocal();
        if (n) toast(`Moved ${n} from this phone to your account`);
      } catch (e) { toast(e.message); }
    }
    if (await A.refresh()) A.setup.maybe();
  }

  S.init(onAuth).then(onAuth, onAuth);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* the app works without it */ });
})(window.App);
