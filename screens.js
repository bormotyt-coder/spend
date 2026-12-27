// ═══════════════════════════════════════════════════════════════
// The screens: Home, Activity, Insights, Plan, You.
// Each returns { head, body } for the view it is given.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, S, T, state, h, svg, icon, today, shortDate, monthYear, periodName, weekday, dayName, money, whole, wholeUp, amount, sum,
    category, badge, card, meter, segmented, toast, MONTHS } = A;
  // Banks shout: "CARREFOUR" reads better as "Carrefour".
  const calm = (name) => name === name.toUpperCase() && name.length > 4 ? name.toLowerCase().replace(/(^|[\s\-.&])\p{L}/gu, (x) => x.toUpperCase()) : name;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const spentOnly = (list) => list.filter(t => t.kind === 'expense' && t.value !== null);
  const TYPES = { loan: 'Bank loan', bnpl: 'Buy now, pay later', card: 'Card instalment' };

  // Everything a screen needs to know about the pay period on show.
  function view() {
    const s = state.settings;
    const all = A.transactions();
    const now = A.periodOf(today());
    // A new payday setting moves the period boundaries.
    state.period = !state.period || state.period >= now ? now : A.periodOf(state.period.slice(0, 8) + String(s.payday).padStart(2, '0'));
    const start = state.period;
    const items = all.filter(t => A.periodOf(t.date) === start);
    const current = start === now;
    const pot = L.pot(s, start);
    const lastStart = L.shiftPeriod(start, -1);
    // Compare like with like: the same number of days into the last period.
    const cutoff = current ? L.addDays(lastStart, T.daysBetween(start, today())) : start;
    const before = all.filter(t => A.periodOf(t.date) === lastStart && (!current || t.date <= cutoff));
    return {
      all, items, before, start, current, pot, last: lastStart,
      state: current ? L.today(items, s, today()) : null,
      charge: L.charge(items, L.asides(s, start)),
      history: T.days(items, s, start, current ? today() : L.addDays(L.shiftPeriod(start, 1), -1)),
      firstEntry: all.length ? all[all.length - 1].date : null,
    };
  }

  // ── Voice ──────────────────────────────────────────────────
  const VOICE = {
    blunt: {
      blown: (x, day) => `You've blown this period by ${x}. Spend nothing until ${day}.`,
      over: (x, y) => `Over by ${x}. ${y ? `Tomorrow drops to ${y}.` : 'Payday is tomorrow.'}`,
      short: (day, n) => `At this pace the money's gone by ${day}, ${plural(n, 'day')} before payday.`,
      fine: (x) => `On pace to finish with ${x} left. Keep it there.`,
      streak: (n) => n ? `${plural(n, 'day')} in a row within your daily amount.` : 'No streak. Yesterday went over.',
    },
    gentle: {
      blown: (x, day) => `This period's money is used up, by ${x}. A fresh start comes on ${day}.`,
      over: (x, y) => `A bigger day, ${x} past your amount. ${y ? `Ease off a little: tomorrow is ${y}.` : 'Payday is tomorrow.'}`,
      short: (day, n) => `Slowing down a little would help. At this pace the money lasts until ${day}, ${plural(n, 'day')} short of payday.`,
      fine: (x) => `Nicely done. You're heading for ${x} left at payday.`,
      streak: (n) => n ? `${plural(n, 'day')} in a row within your daily amount. Lovely.` : 'A new streak can start today.',
    },
    numbers: {
      blown: (x, day) => `−${x} this period · payday ${day}`,
      over: (x, y) => `−${x} today${y ? ` · ${y} tomorrow` : ''}`,
      short: (day, n) => `Runs out ${day} · ${plural(n, 'day')} early`,
      fine: (x) => `Projected left: ${x}`,
      streak: (n) => `Streak: ${plural(n, 'day')}`,
    },
  };
  const say = () => VOICE[state.settings.tone] || VOICE.blunt;

  // ── Shared pieces ──────────────────────────────────────────
  function row({ lead, title, sub, end, onclick, extra }) {
    return h('li', null, h(onclick ? 'button.row' : 'div.row', { onclick }, lead,
      h('span.row-main', null, h('span.row-title', null, title), sub && h('span.sub', null, sub)), end), extra);
  }
  function txRow(t) {
    const c = category(t.category), plus = t.kind === 'income' || t.kind === 'refund';
    const foreign = t.value !== null && t.currency !== state.settings.currency;
    const title = calm(t.merchant) || { income: 'Money in', refund: 'Refund', expense: c.name }[t.kind] || t.row.raw_text || c.name;
    const sub = t.kind === 'review' ? t.parsed.reason || 'Add the amount'
      : t.kind === 'ignored' ? t.parsed.reason || 'Ignored'
        : [t.kind === 'income' ? 'Money in' : t.kind === 'refund' ? 'Refund' : c.name !== title && c.name, t.note,
          foreign && `≈ ${money(t.value)}`, t.value === null && 'not counted'].filter(Boolean).join(' · ');
    const look = t.kind === 'income' ? { icon: 'salary', hue: 150 } : t.kind === 'review' ? { icon: 'alert', hue: 70 } : c;
    return row({ lead: badge(look), title, sub, onclick: () => A.sheets.entry(t),
      end: t.amount === null ? h('span.amt', null, '?') : amount(t.amount, { currency: t.currency, plus, cls: plus ? 'in' : '' }) });
  }
  const list = (rows) => h('ul.rows', null, rows);
  const more = (text, onclick) => h('button.link', { onclick }, text);
  const empty = (name, title, text, action) => h('div.empty', null, icon(name), h('h3', null, title), h('p', null, text), action);
  const title = (text, right) => h('div.title-row', null, h('h1', null, text), right);
  const periodNav = (v) => h('div.period-nav', null,
    h('button.round', { id: 'prev', 'aria-label': 'Previous pay period', onclick() { state.period = L.shiftPeriod(v.start, -1); state.day = null; A.render(); } }, icon('left')),
    h('span', { id: 'period-label' }, periodName(v.start)),
    h('button.round', { id: 'next', 'aria-label': 'Next pay period', disabled: v.current, onclick() { state.period = L.shiftPeriod(v.start, 1); state.day = null; A.render(); } }, icon('right')));

  // ── Home ───────────────────────────────────────────────────
  // The pay period as a row of days. Drag across it to read each one.
  function dayStrip(v) {
    const top = Math.max(1, ...v.history.map(d => d.spent), (v.state.daily || 0) * .6);
    const caption = h('p.strip-caption.private', { id: 'strip-caption' });
    const rest = () => { caption.textContent = `${whole(Math.max(0, v.state.leftInPeriod))} left · ${plural(v.state.daysLeft, 'day')} to payday`; };
    const bars = v.history.map(d => h(`span.day${d.future ? '.future' : ''}${d.over ? '.over' : ''}${d.date === today() ? '.today' : ''}`, null,
      h('span', { style: { height: `${Math.max(0, d.spent) / top * 100}%` } })));
    const strip = h('div.strip', { role: 'img', 'aria-label': `Spending by day, ${periodName(v.start)}. ${plural(v.history.filter(d => d.over).length, 'day')} over the daily amount.` }, bars);
    const read = (ev) => {
      const box = strip.getBoundingClientRect();
      const i = Math.max(0, Math.min(bars.length - 1, Math.floor((ev.clientX - box.left) / box.width * bars.length)));
      bars.forEach((b, k) => b.classList.toggle('picked', k === i));
      const d = v.history[i];
      caption.textContent = d.future ? `${dayName(d.date)}: still to come` : `${dayName(d.date)}: ${money(Math.max(0, d.spent))} of ${whole(d.allowance)}`;
    };
    const stop = () => { bars.forEach(b => b.classList.remove('picked')); rest(); };
    strip.addEventListener('pointerdown', (ev) => { strip.setPointerCapture(ev.pointerId); read(ev); });
    strip.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) read(ev); });
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) strip.addEventListener(e, stop);
    rest();
    return [strip, h('div.strip-ends', null, h('span', null, shortDate(v.start)), caption, h('span', null, shortDate(L.shiftPeriod(v.start, 1))))];
  }

  function hero(v) {
    const st = v.state;
    if (!st) {
      return h('div.hero-main', null, h('p.hero-label', null, 'Spent this pay period'),
        h('p.hero-number', { id: 'total' }, amount(sum(spentOnly(v.items)))),
        h('p', null, 'Tell me your salary and I can work out what is safe to spend each day.'),
        h('button.on-hero', { id: 'setup-plan', onclick: () => A.sheets.income() }, 'Set up my daily amount'));
    }
    let message, bad = false, number = Math.max(0, Math.floor(st.leftToday + 1e-6));
    if (st.pot <= 0) { bad = true; number = 0; message = 'Bills, debts and savings take your whole salary. Check your plan.'; }
    else if (st.leftInPeriod < 0) { bad = true; number = 0; message = say().blown(wholeUp(-st.leftInPeriod), shortDate(L.shiftPeriod(v.start, 1))); }
    else if (st.leftToday < -0.005) { bad = true; message = say().over(wholeUp(-st.leftToday), st.tomorrow === null ? '' : whole(st.tomorrow)); }
    else message = st.spentToday > 0 ? `${money(st.spentToday)} spent of today's ${whole(st.daily)}.` : 'Nothing spent today.';
    return h('div.hero-main', null, h('p.hero-label', null, 'Safe to spend today'),
      h('p.hero-number', { id: 'total' }, amount(number)),
      h(`p.hero-message.private${bad ? '.bad' : ''}`, { id: 'message' }, bad && icon('alert'), h('span', null, message)),
      st.pot > 0 && dayStrip(v));
  }

  const HOME = {
    watch(v) {
      const ids = state.settings.watch.filter(id => category(id).id === id);
      const anyBefore = spentOnly(v.before).length > 0;
      return ids.length > 0 && h('section.tiles', { id: 'watch', 'aria-label': 'Watch list' }, ids.map(id => {
        const c = category(id), mine = spentOnly(v.items).filter(t => t.category === id);
        const diff = sum(mine) - sum(spentOnly(v.before).filter(t => t.category === id));
        return h('button.tile', { 'data-id': id, onclick: () => A.show('activity', { category: id }) },
          badge(c), h('span.sub', null, c.name), h('span.tile-value', null, amount(sum(mine))),
          h(`span.sub${anyBefore && diff > 0.5 ? '.worse' : ''}`, null, !anyBefore ? plural(mine.length, 'time')
            : Math.abs(diff) < 0.5 ? 'Same as last time' : `${diff > 0 ? '▲' : '▼'} ${whole(Math.abs(diff))} vs last`));
      }));
    },
    pace(v) {
      const p = T.pace(v.history, v.pot, today());
      const n = T.streak(v.history, today(), v.firstEntry);
      const settled = v.firstEntry && v.firstEntry < today() && v.pot > 0;
      if (!p && !settled) return null;
      return h('section.card.pace', { id: 'pace' },
        settled && h('div.pace-line', null, h(`span.badge${n ? '' : '.off'}`, { style: { '--ch': '45' } }, icon('flame')), h('p', null, say().streak(n))),
        p && h('div.pace-line', null, h('span.badge', { style: { '--ch': p.runsOut ? '20' : '155' } }, icon('gauge')),
          h('p.private', null, p.runsOut ? say().short(shortDate(p.runsOut), T.daysBetween(p.runsOut, L.shiftPeriod(v.start, 1))) : say().fine(whole(p.left)))));
    },
    upcoming(v) {
      const next = L.upcoming(state.settings, today(), 30);
      if (!next.length) return null;
      const payday = L.shiftPeriod(v.start, 1);
      const due = next.filter(u => u.date < payday).reduce((a, u) => a + u.amount, 0);
      return h('section.card', { id: 'upcoming' }, h('h2', null, 'Coming up'),
        h('p.sub.private', null, due ? `${money(due)} due before payday, already set aside.` : 'Nothing more due before payday.'),
        list(next.slice(0, 4).map(u => row({
          lead: h('span.date-chip', null, h('b', null, String(Number(u.date.slice(8)))), MONTHS[Number(u.date.slice(5, 7)) - 1]),
          title: u.name, sub: u.date < payday ? dayName(u.date) : 'After payday', end: amount(u.amount),
        }))));
    },
    limits(v) {
      const rows = limitRows(v);
      return rows.length > 0 && h('section.card', { id: 'home-limits' }, h('h2', null, 'Limits'), list(rows));
    },
    goals() {
      const goals = state.settings.goals || [];
      return goals.length > 0 && h('section.card', { id: 'home-goals' }, h('h2', null, 'Savings goals'), list(goals.map(goalRow)));
    },
    recent(v) {
      const shown = v.items.filter(t => ['expense', 'income', 'refund'].includes(t.kind)).slice(0, 5);
      return h('section.card', { id: 'recent' }, h('h2', null, 'Latest activity'),
        shown.length ? [list(shown.map(txRow)), more('See all', () => A.show('activity'))]
          : empty('paste', 'No spending yet', 'Paste the bank texts you have had since payday to make your daily amount accurate.',
            h('button', { onclick: () => A.sheets.paste() }, 'Paste bank texts')));
    },
  };

  function home() {
    state.period = null;                          // Home is always about now
    const v = view(), s = state.settings;
    const hour = new Date().getHours();
    const hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const review = v.all.filter(t => t.kind === 'review');
    const uncounted = v.items.filter(t => t.kind === 'expense' && t.value === null);
    const notes = [
      ...v.charge.overruns.map(o => `${o.label} ran ${money(o.amount)} over what you set aside. It comes out of your daily money.`),
      ...(uncounted.length ? [`${uncounted.map(t => money(t.amount, t.currency)).join(', ')} not counted. Open each one and enter it in ${s.currency}.`] : []),
    ];
    return {
      head: [
        h('div.title-row', null, h('h1.hello', { id: 'hello' }, s.name ? `${hello}, ${s.name}` : hello),
          h('button.round', { id: 'hide', 'aria-label': A.hidden() ? 'Show amounts' : 'Hide amounts', onclick: () => A.toggleHidden() }, icon(A.hidden() ? 'eyeoff' : 'eye')),
          h('button.avatar', { id: 'open-you', 'aria-label': 'You and settings', onclick: () => A.show('you') }, s.name ? [...s.name][0].toUpperCase() : icon('sliders'))),
        hero(v),
      ],
      body: [
        h('div.quick', null,
          v.state && v.state.pot > 0 && h('button', { id: 'open-afford', onclick: () => A.sheets.afford() }, icon('calc'), 'Can I afford it?'),
          h('button', { id: 'open-paste', onclick: () => A.sheets.paste() }, icon('paste'), 'Paste bank texts')),
        notes.length > 0 && h('section.card.note.private', { id: 'notes' }, notes.map(n => h('p', null, n))),
        review.length > 0 && h('section.card', { id: 'review' }, h('h2', null, 'Needs a look'), h('p.sub', null, "I couldn't read these, so they aren't counted yet."), list(review.map(txRow))),
        s.home.map(id => HOME[id] && HOME[id](v)),
        more('Change this screen', () => A.sheets.homeLayout()),
      ],
    };
  }

  // ── Activity ───────────────────────────────────────────────
  function activityList(v) {
    const q = state.query.trim().toLowerCase();
    const pool = q ? v.all : v.items;             // a search looks through everything
    const shown = pool.filter(t => ['expense', 'income', 'refund'].includes(t.kind)
      && (!state.category || (t.category === state.category && t.kind !== 'income'))
      && (!state.day || t.date === state.day || q)
      && (!q || `${t.merchant} ${t.note} ${category(t.category).name} ${t.amount} ${t.row.raw_text || ''}`.toLowerCase().includes(q)));
    const ignored = q || state.category || state.day ? [] : v.items.filter(t => t.kind === 'ignored');
    const days = new Map();
    for (const t of shown) days.set(t.date, [...(days.get(t.date) || []), t]);
    const out = spentOnly(shown);
    return [
      h('p.sub.count', { id: 'count' }, `${plural(shown.length, 'transaction')} · `, amount(sum(out)), q ? ' across all time' : ''),
      ...[...days].map(([date, group]) => h('section.day-group', null,
        h('h3', null, h('span', null, dayName(date)), amount(sum(spentOnly(group)))), h('div.card', null, list(group.map(txRow))))),
      !shown.length && (q || state.category || state.day
        ? empty('search', 'Nothing matches', 'Try another word, or clear the filters.')
        : empty('list', 'Nothing in this pay period', 'Paste a bank text or add an expense with +.', h('button', { onclick: () => A.sheets.paste() }, 'Paste bank texts'))),
      ignored.length > 0 && h('details.card', { id: 'ignored' }, h('summary', null, `Not counted (${ignored.length})`), list(ignored.map(txRow))),
    ];
  }
  function activity() {
    const v = view();
    const results = h('div', { id: 'results' }, activityList(v));
    const search = h('input', { type: 'search', id: 'search', placeholder: 'Shop, note or amount', 'aria-label': 'Search all transactions', value: state.query,
      oninput() { state.query = search.value; results.replaceChildren(...activityList(v).filter(Boolean)); } });
    const used = new Map();
    for (const t of spentOnly(v.items)) used.set(t.category, (used.get(t.category) || 0) + t.value);
    if (state.category) used.set(state.category, Infinity);
    const chip = (text, on, onclick, id) => h('button.chip', { 'aria-pressed': String(on), 'data-id': id, onclick }, text);
    return {
      head: [title('Activity'), periodNav(v), h('label.search', null, icon('search'), search)],
      body: [
        h('div.chips', { role: 'group', 'aria-label': 'Filter' },
          state.day && chip([dayName(state.day), icon('x')], true, () => { state.day = null; A.render(); }, 'day'),
          chip('All', !state.category, () => { state.category = null; A.render(); }, 'all'),
          [...used].sort((a, b) => b[1] - a[1]).map(([id]) => chip(category(id).name, state.category === id,
            () => { state.category = state.category === id ? null : id; A.render(); }, id))),
        results,
      ],
    };
  }

  // ── Insights ───────────────────────────────────────────────
  // This period against the last one, running total by day.
  function paceChart(v) {
    const lastItems = v.all.filter(t => A.periodOf(t.date) === v.last);
    const past = T.days(lastItems, state.settings, v.last, L.addDays(v.start, -1));
    const mine = v.history.filter(d => !d.future);
    const hasPast = lastItems.length > 0;
    const pot = v.pot > 0 ? v.pot : null;
    const top = Math.max(1, ...mine.map(d => d.total), ...(hasPast ? past.map(d => d.total) : []), pot || 0) * 1.05;
    const W = 320, H = 150, n = Math.max(v.history.length, past.length);
    const px = (i) => i / (n - 1) * W, py = (y) => H - Math.max(0, y) / top * H;
    const line = (days, cls) => svg('polyline', { class: cls, points: days.map((d, i) => `${px(i).toFixed(1)},${py(d.total).toFixed(1)}`).join(' ') });
    const cursor = svg('line', { class: 'cursor', y1: 0, y2: H, x1: -9, x2: -9 });
    const end = mine[mine.length - 1];
    const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'line-chart', role: 'img',
      'aria-label': `Running total: ${money(end.total)} so far${hasPast ? `, ${money(past[Math.min(mine.length, past.length) - 1].total)} at this point last period` : ''}${pot ? `, out of ${money(pot)}` : ''}.` },
    svg('line', { class: 'axis', x1: 0, x2: W, y1: H, y2: H }));
    if (pot) chart.append(svg('line', { class: 'pot', x1: 0, x2: W, y1: py(pot), y2: py(pot) }));
    if (hasPast) chart.append(line(past, 'past'));
    chart.append(line(mine, 'mine'), svg('circle', { class: 'dot', cx: px(mine.length - 1), cy: py(end.total), r: 4.5 }), cursor);
    const caption = h('p.chart-caption.private', { id: 'chart-caption' });
    const tell = (i) => {
      const d = v.history[i], p = past[i];
      caption.textContent = [`Day ${i + 1}`, d && !d.future && `now ${money(d.total)}`, hasPast && p && `last ${money(p.total)}`].filter(Boolean).join(' · ');
    };
    const read = (ev) => {
      const b = chart.getBoundingClientRect();
      const i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - b.left) / b.width * (n - 1))));
      cursor.style.opacity = 1;
      cursor.setAttribute('x1', px(i)); cursor.setAttribute('x2', px(i));
      tell(i);
    };
    const stop = () => { cursor.style.opacity = 0; tell(mine.length - 1); };
    chart.addEventListener('pointerdown', (ev) => { chart.setPointerCapture(ev.pointerId); read(ev); });
    chart.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) read(ev); });
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) chart.addEventListener(e, stop);
    stop();
    return h('section.card', { id: 'pace-chart' }, h('h2', null, 'Running total'), h('p.sub', null, 'Set-aside bills and savings are left out.'), caption, chart,
      h('div.legend', null, h('span.key.mine', null, 'This period'), hasPast && h('span.key.past', null, 'Last period'), pot && h('span.key.pot', null, 'All you have')));
  }

  function calendar(v) {
    const offset = (new Date(`${v.start}T00:00:00Z`).getUTCDay() + 6) % 7;
    const max = Math.max(1, ...v.history.map(d => d.spent));
    return h('section.card', { id: 'calendar' }, h('h2', null, 'Day by day'),
      h('div.cal', null, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => h('span.cal-head', { 'aria-hidden': 'true' }, d)),
        Array.from({ length: offset }, () => h('span')),
        v.history.map(d => h(`button.cal-day${d.over ? '.over' : ''}${d.date === today() ? '.today' : ''}`, {
          disabled: d.future, style: { '--t': `${d.future || d.spent <= 0 ? 0 : Math.round(12 + d.spent / max * 46)}%` },
          'aria-label': `${dayName(d.date)}: ${money(Math.max(0, d.spent))}${d.over ? ', over' : ''}`,
          onclick: () => A.show('activity', { day: d.date }),
        }, String(Number(d.date.slice(8)))))),
      h('p.sub', null, v.pot > 0 ? 'Stronger colour means more spent. A ring marks a day over its amount.' : 'Stronger colour means more spent.'));
  }

  function insights() {
    const v = view();
    const mine = spentOnly(v.items), total = sum(mine);
    const elapsed = v.history.filter(d => !d.future);
    if (!v.all.length) {
      return { head: [title('Insights'), periodNav(v)], body: [empty('chart', 'Nothing to show yet', 'Add some spending and this fills up with where it goes, and how fast.',
        h('button', { onclick: () => A.sheets.paste() }, 'Paste bank texts'))] };
    }
    const byCat = A.categories().map(c => {
      const value = sum(mine.filter(t => t.category === c.id));
      return { c, value, diff: value - sum(spentOnly(v.before).filter(t => t.category === c.id)) };
    }).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
    const anyBefore = spentOnly(v.before).length > 0;
    const biggest = mine.reduce((a, t) => !a || t.value > a.value ? t : a, null);
    const shops = T.shops(v.items).slice(0, 5);
    const periods = [-5, -4, -3, -2, -1, 0].map(n => L.shiftPeriod(v.start, n));
    const totals = periods.map(p => sum(spentOnly(v.all).filter(t => A.periodOf(t.date) === p)));
    const change = total - sum(spentOnly(v.before));
    return {
      head: [title('Insights'), periodNav(v), h('div.hero-main', null, h('p.hero-label', null, 'Spent in total'), h('p.hero-number.small', { id: 'insight-total' }, amount(total)),
        anyBefore && h('p.hero-message.private', null, `${whole(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than ${v.current ? 'this point last period' : 'the period before'}`))],
      body: [
        h('dl.stats', null,
          h('div', null, h('dt', null, 'A day'), h('dd', null, amount(Math.round(total / elapsed.length)))),
          h('div', null, h('dt', null, 'Biggest'), h('dd', null, biggest ? amount(Math.round(biggest.value)) : '–')),
          h('div', null, h('dt', null, 'No-spend days'), h('dd', null, String(elapsed.filter(d => d.spent <= 0 && d.date >= v.firstEntry).length)))),
        paceChart(v),
        byCat.length > 0 && h('section.card', { id: 'cats' }, h('h2', null, 'Where it goes'), list(byCat.map(({ c, value, diff }) => row({
          lead: badge(c), title: c.name, sub: `${Math.round(value / total * 100)}%${anyBefore && Math.abs(diff) >= 1 ? ` · ${diff > 0 ? '▲' : '▼'} ${whole(Math.abs(diff))}` : ''}`,
          end: amount(value), onclick: () => A.show('activity', { category: c.id }), extra: meter(value / byCat[0].value),
        })))),
        calendar(v),
        shops.length > 0 && h('section.card', { id: 'shops' }, h('h2', null, 'Top shops'), list(shops.map(x => row({
          lead: badge(category(x.category)), title: calm(x.name), sub: plural(x.count, 'visit'), end: amount(x.total), onclick: () => A.show('activity', { query: x.name }),
        })))),
        totals.filter(n => n > 0).length > 1 && h('section.card', { id: 'trend' }, h('h2', null, 'Last 6 pay periods'),
          h('div.columns', null, periods.map((p, i) => h(`button.col${p === v.start ? '.current' : ''}`, {
            'aria-label': `${periodName(p)}: ${money(totals[i])}`, title: `${periodName(p)}: ${money(totals[i])}`, onclick() { state.period = p; A.render(); },
          }, h('span.private', null, totals[i] ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(totals[i]) : ''),
          h('span.col-track', null, h('span', { style: { height: `${totals[i] / Math.max(...totals) * 100}%` } })), MONTHS[Number(p.slice(5, 7)) - 1])))),
      ],
    };
  }

  // ── Plan ───────────────────────────────────────────────────
  function limitRows(v) {
    return Object.entries(state.settings.limits || {}).filter(([id]) => category(id).id === id).map(([id, max]) => {
      const c = category(id), used = sum(spentOnly(v.items).filter(t => t.category === id));
      return row({ lead: badge(c), title: c.name, sub: h('span.private', null, used > max ? `Over by ${wholeUp(used - max)}` : `${whole(max - used)} left`),
        end: h('span.amt', null, `${A.number(Math.round(used))} / ${A.number(max)}`), onclick: () => A.sheets.limit(id), extra: meter(used / max, used > max) });
    });
  }
  function goalRow(goal) {
    const start = A.periodOf(today()), end = L.shiftPeriod(start, 1);
    const saved = L.goalSaved(goal), aside = L.goalAside(goal, start);
    const here = (goal.deposits || []).filter(d => d.date >= start && d.date < end).reduce((a, d) => a + d.amount, 0);
    return row({
      lead: h('span.badge', { style: { '--ch': '155' } }, icon(saved >= goal.target ? 'check' : 'target')), title: goal.name,
      sub: saved >= goal.target ? 'Reached' : goal.by < today() ? 'Date passed. Set a new one.' : `by ${monthYear(goal.by)}`,
      end: h('span.amt', null, `${A.number(Math.floor(saved))} / ${A.number(goal.target)}`), onclick: () => A.sheets.item('goal', goal),
      extra: [meter(saved / goal.target), aside > 0 && h('div.goal-line', null, h('span.sub.private', null, here >= aside ? `${money(here)} saved this period` : `${money(aside - here)} set aside this period`),
        here < aside && h('button.chip', { async onclick() {
          const deposits = [...(goal.deposits || []), { date: today(), amount: aside - here }];
          try { await A.save({ goals: state.settings.goals.map(g => g.id === goal.id ? Object.assign({}, g, { deposits }) : g) }); toast('Saved'); } catch (e) { toast(e.message); }
        } }, 'I saved it'))],
    });
  }

  function plan() {
    state.period = null;
    const v = view(), s = state.settings;
    const a = L.asides(s, v.start);
    const parts = [['Savings', s.savings || 0, 'wallet', 155], ['Debts & instalments', a.loans, 'loans', 265], ['Subscriptions', a.subs, 'subs', 285],
      ['Utilities & phone', a.bills, 'bills', 95], ['Money home', a.family, 'family', 180], ['Savings goals', a.goals, 'target', 125]].filter(([, n]) => n > 0);
    const debts = (s.debts || []).map(d => ({ d, x: L.debtStatus(d, today()) })).sort((p, q) => (p.x.nextDue || '9').localeCompare(q.x.nextDue || '9'));
    const owed = debts.reduce((n, { x }) => n + x.remaining, 0);
    const lastEnd = debts.filter(({ x }) => x.left).map(({ x }) => x.end).sort().pop();
    const subs = (s.subs || []).map(x => ({ x, next: L.occurrences(x, today(), L.addDays(today(), 400))[0] })).sort((p, q) => (p.next || '9').localeCompare(q.next || '9'));
    const monthly = subs.reduce((n, { x }) => n + x.amount / (x.every === 'year' ? 12 : 1), 0);
    const found = T.repeating(v.all, s);
    const add = (text, onclick, id) => h('button.wide', { onclick, id }, icon('plus'), text);
    return {
      head: [title('Plan'), h('div.hero-main', null, h('p.hero-label', null, 'To spend this pay period'),
        h('p.hero-number.small', { id: 'plan-pot' }, v.pot === null ? '–' : amount(v.pot)),
        h('p.hero-message', null, v.pot === null ? 'Start with your salary.' : `${periodName(v.start)}, after everything below`))],
      body: [
        h('section.card', { id: 'breakdown' }, h('h2', null, 'Where your salary goes'),
          list([
            row({ lead: h('span.badge', { style: { '--ch': '150' } }, icon('salary')), title: 'Salary', sub: `Every ${s.payday}th`.replace(/(^|[^1])1th/, '$11st').replace(/(^|[^1])2th/, '$12nd').replace(/(^|[^1])3th/, '$13rd'), end: s.salary ? amount(s.salary) : h('span.sub', null, 'Not set') }),
            ...parts.map(([name, n, ic, hue]) => row({ lead: h('span.badge', { style: { '--ch': String(hue) } }, icon(ic)), title: name, end: amount(-n), extra: s.salary && meter(n / s.salary) })),
          ]), h('button.wide', { id: 'edit-income', onclick: () => A.sheets.income() }, 'Edit salary & bills')),
        h('section.card', { id: 'debts' }, h('h2', null, 'Debts & instalments'),
          h('p.sub.private', null, !debts.length ? 'Loans, Tabby or Tamara, and card instalments.' : owed ? `${money(owed)} left to pay. Debt-free after ${monthYear(lastEnd)}.` : 'Everything is paid off.'),
          list(debts.map(({ d, x }) => row({
            lead: badge(category('loans')), title: d.name, onclick: () => A.sheets.item('debt', d),
            sub: x.left ? `${money(d.amount)} ${d.every === '2weeks' ? 'every 2 weeks' : 'a month'}, next ${shortDate(x.nextDue)}` : `${TYPES[d.type] || 'Debt'}, paid off`,
            end: h('span.end', null, x.left ? [amount(x.remaining), h('span.sub', null, `${x.left} left, to ${monthYear(x.end)}`)] : icon('check')),
          }))), add('Add debt or instalment', () => A.sheets.item('debt'), 'add-debt')),
        h('section.card', { id: 'subs' }, h('h2', null, 'Subscriptions'),
          h('p.sub.private', null, subs.length ? `About ${money(monthly)} a month, ${money(monthly * 12)} a year.` : 'Netflix, gym, phone apps and the like.'),
          list(subs.map(({ x, next }) => row({ lead: badge(category('subs')), title: x.name, sub: `${x.every === 'year' ? 'Yearly' : 'Monthly'}${next ? `, renews ${shortDate(next)}` : ''}`,
            end: amount(x.amount), onclick: () => A.sheets.item('sub', x) }))),
          found.map(f => h('div.suggest', { 'data-key': f.key }, h('p', null, h('b', null, calm(f.name)), ' has charged about ', amount(f.amount), ` ${f.count} months running. A subscription?`),
            h('button.chip', { onclick: () => A.sheets.item('sub', null, { name: calm(f.name).slice(0, 40), match: f.name.slice(0, 40), amount: f.amount, next: f.last, every: 'month' }) }, 'Add it'),
            h('button.chip', { onclick: () => A.save({ notSubs: [...(s.notSubs || []), f.key] }).catch(e => toast(e.message)) }, 'No'))),
          add('Add subscription', () => A.sheets.item('sub'), 'add-sub')),
        h('section.card', { id: 'goals' }, h('h2', null, 'Savings goals'), !(s.goals || []).length && h('p.sub', null, 'A trip, an emergency fund, anything with a target and a date.'),
          list((s.goals || []).map(goalRow)), add('Add savings goal', () => A.sheets.item('goal'), 'add-goal')),
        h('section.card', { id: 'limits' }, h('h2', null, 'Limits'), h('p.sub', null, 'A cap on one category each pay period.'), list(limitRows(v)), add('Add limit', () => A.sheets.limit(), 'add-limit')),
      ],
    };
  }

  // ── You ────────────────────────────────────────────────────
  function you() {
    const s = state.settings;
    const put = (changes) => A.save(changes).catch(e => toast(e.message));
    const go = (ic, hue, name, sub, onclick, id) => row({ lead: h('span.badge', { style: { '--ch': String(hue) } }, icon(ic)), title: name, sub, onclick, end: icon('right'), extra: null, id });
    const name = h('input', { name: 'name', id: 'your-name', value: s.name, maxlength: 30, placeholder: 'Your name', autocomplete: 'given-name', 'aria-label': 'Your name', onchange: () => put({ name: name.value.trim() }) });
    return {
      head: [h('div.title-row', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.show('home') }, icon('left')), h('h1', null, 'You')),
        h('label.name-field', null, h('span.avatar.big', null, s.name ? [...s.name][0].toUpperCase() : '?'), name)],
      body: [
        h('section.card', { id: 'look' }, h('h2', null, 'Theme'), A.themePicker(put),
          segmented([['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']], s.mode, (mode) => put({ mode }), 'Light or dark')),
        h('section.card', { id: 'voice' }, h('h2', null, 'How it talks to you'),
          segmented([['blunt', 'Blunt'], ['gentle', 'Gentle'], ['numbers', 'Numbers']], s.tone, (tone) => put({ tone }), 'Tone'),
          h('p.quote', null, (VOICE[s.tone] || VOICE.blunt).over(money(80), money(140)))),
        card('Make it yours', list([
          go('home', 230, 'Home screen', 'Choose the cards and their order', () => A.sheets.homeLayout()),
          go('eye', 45, 'Watch list', s.watch.map(id => category(id).name).join(', ') || 'Nothing', () => A.sheets.watchList()),
          go('salary', 150, 'Salary, bills and payday', `Payday on the ${s.payday}`, () => A.sheets.income()),
        ])),
        h('section.card', { id: 'own-cats' }, h('h2', null, 'Your own categories'),
          list((s.cats || []).map(c => row({ lead: badge(c), title: c.name, end: icon('right'), onclick: () => A.sheets.ownCategory(c) }))),
          h('button.wide', { id: 'add-cat', onclick: () => A.sheets.ownCategory() }, icon('plus'), 'New category')),
        h('section.card', { id: 'account-card' }, h('h2', null, 'Account'),
          S.user ? [h('p.sub', null, `Signed in as ${S.user.email}. Synced.`),
            list([go('phone', 205, 'Automatic bank texts', 'Connect the iPhone Shortcut', () => A.sheets.shortcut())]),
            h('button.wide', { id: 'sign-out', onclick: () => S.signOut() }, icon('logout'), 'Sign out')]
            : S.cloudAvailable ? [h('p.sub', null, 'Your data is only on this phone. Sign in to back it up and to receive bank texts automatically.'),
              h('button.primary.wide', { id: 'sign-in', onclick: () => A.sheets.account() }, 'Sign in')]
              : h('p.sub', null, S.configured ? 'Sync is unavailable: the sign-in library did not load.' : 'Sync is not set up: add your Supabase URL and key to config.js.')),
        card('Your data', h('button.wide', { id: 'export', onclick: () => A.exportCsv() }, icon('download'), 'Export as spreadsheet (CSV)')),
      ],
    };
  }

  A.screens = { home, activity, insights, plan, you };
})(window.App);
