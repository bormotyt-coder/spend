// ═══════════════════════════════════════════════════════════════
// The screens: Home, Activity, Insights, Plan, You.
// Each returns { head, body } for the view it is given.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, S, T, state, h, svg, icon, today, shortDate, monthYear, periodName, dayName, money, whole, wholeUp, amount, sum,
    category, badge, logo, heading, meter, limitMeter, tooFast, segmented, toast, MONTHS } = A;
  // A category badge, or the shop's own mark when we know it.
  const mark = (name, categoryId) => logo(name, categoryId === 'subs' ? A.letter(name) : badge(category(categoryId)));
  const dueMark = (u) => { const d = u.kind === 'debt' && (state.settings.debts || []).find(x => x.id === u.id); return d ? logo(`${d.match || ''} ${d.name}`, badge(d.type === 'cardbill' ? { icon: 'card', hue: 15 } : category('loans'))) : (state.settings.subs || []).filter(x => x.id === u.id).map(x => mark(`${x.name} ${x.match || ''}`, 'subs'))[0] || mark(u.name, 'subs'); };
  // A number that rolls up when you arrive and when it changes.
  const counting = (key, value) => { const n = amount(value); n.dataset.count = String(value); n.dataset.key = key; return n; };
  A.homeCards = () => {
    const s = state.settings;
    return s.homeV >= 3 ? s.home : A.S.DEFAULTS.home;   // yours, once you've arranged it
  };
  // Banks shout: "CARREFOUR" reads better as "Carrefour".
  const calm = (name) => name === name.toUpperCase() && name.length > 4 ? name.toLowerCase().replace(/(^|[\s\-.&])\p{L}/gu, (x) => x.toUpperCase()) : name;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const spentOnly = (list) => list.filter(t => t.kind === 'expense' && t.value !== null);
  const TYPES_BY = { tabby: 'Tabby', tamara: 'Tamara' };
  const TYPES = { loan: 'Bank loan', bnpl: 'Buy now, pay later', card: 'Card instalment' };

  // Everything a screen needs to know about the pay period on show.
  function view() {
    const s = state.settings;
    const all = A.transactions();
    const now = A.periodOf(today());
    // A new payday setting moves the period boundaries.
    state.period = !state.period || state.period >= now ? now : A.periodOf(state.period) === state.period ? state.period : A.periodOf(state.period.slice(0, 8) + String(s.payday).padStart(2, '0'));
    const start = state.period;
    const items = all.filter(t => A.periodOf(t.date) === start);
    const current = start === now;
    const pot = L.potFor(items, s, start);
    const lastStart = L.shiftPeriod(start, -1);
    // Compare like with like: the same number of days into the last period.
    const cutoff = current ? L.addDays(lastStart, T.daysBetween(start, today())) : start;
    const before = all.filter(t => A.periodOf(t.date) === lastStart && (!current || t.date <= cutoff));
    return {
      all, items, before, start, current, pot, last: lastStart,
      state: current ? L.today(items, s, today()) : null,
      charge: L.charge(items, L.asides(s, start)),
      history: T.days(items, s, start, current ? today() : L.addDays(L.shiftPeriod(start, 1), -1)),
      // How far through the pay period today is; null once it's over.
      elapsed: current ? (T.daysBetween(start, today()) + 1) / T.daysBetween(start, L.shiftPeriod(start, 1)) : null,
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
  function row({ lead, title, sub, end, onclick, extra, id }) {
    return h(`li${id && state.fresh.has(id) ? '.fresh' : ''}`, { 'data-row': id }, h(onclick ? 'button.row' : 'div.row', { onclick }, lead,
      h('span.row-main', null, h('span.row-title', null, title), sub && h('span.sub', null, sub)), end), extra);
  }
  function txRow(t) {
    const c = category(t.category), plus = t.kind === 'income' || t.kind === 'refund';
    const foreign = t.value !== null && t.currency !== state.settings.currency;
    const title = calm(t.merchant) || { income: 'Received', refund: 'Refund', expense: t.split ? `${TYPES_BY[t.split.by]} purchase` : c.name }[t.kind] || t.row.raw_text || c.name;
    const sub = t.kind === 'review' ? t.parsed.reason || 'Add the amount'
      : t.kind === 'ignored' ? t.parsed.reason || 'Ignored'
        : [['expense', 'refund'].includes(t.kind) && { debit: 'Debit', card: 'Credit' }[t.side], t.split && `${TYPES_BY[t.split.by]}, 1 of ${t.split.parts}`, t.kind === 'income' ? 'Received' : t.kind === 'refund' ? 'Refund' : c.name !== title && c.name, t.note,
          t.fee && `${money(t.fee)} card fee`, foreign && `≈ ${money(t.value)}`, t.value === null && 'not counted'].filter(Boolean).join(' · ');
    const look = t.kind === 'income' ? { icon: 'salary', hue: 150 } : t.kind === 'review' ? { icon: 'alert', hue: 70 } : c;
    return row({ id: t.row.id, lead: t.kind === 'review' ? badge(look) : logo(t.merchant || t.row.raw_text, badge(look)), title, sub, onclick: () => A.sheets.entry(t),
      end: t.amount === null ? h('span.amt', null, '?') : amount(t.amount, { currency: t.currency, plus, cls: plus ? 'in' : '' }) });
  }
  const list = (rows) => h('ul.rows', null, rows);
  const more = (text, onclick) => h('button.link', { onclick }, text);
  const empty = (name, title, text, action) => h('div.empty', null, icon(name), h('h3', null, title), h('p', null, text), action);
  const title = (text) => h('div.title-row', null, h('h1.with-logo', null, window.SpendLogo.mark(), text), h('button.round', { id: 'open-find', 'aria-label': 'Find anything', onclick: () => A.open('find') }, icon('search')));
  // The strip of landscape at the foot of a tab's header, if there's a character to walk in it.
  const strip = () => A.play.playing() && 'walk';
  const periodNav = (v) => h('div.period-nav', null,
    h('button.round', { id: 'prev', 'aria-label': 'Previous pay period', onclick() { state.period = L.shiftPeriod(v.start, -1); state.day = null; A.render(); A.feel.swap(-1); } }, icon('left')),
    h('span', { id: 'period-label' }, periodName(v.start)),
    h('button.round', { id: 'next', 'aria-label': 'Next pay period', disabled: v.current, onclick() { state.period = L.shiftPeriod(v.start, 1); state.day = null; A.render(); A.feel.swap(1); } }, icon('right')));

  // ── Home ───────────────────────────────────────────────────
  // The pay period as a row of days. Drag across it to read each one.
  function dayStrip(v) {
    const top = Math.max(1, ...v.history.map(d => d.spent), (v.state.daily || 0) * .6);
    const caption = h('p.strip-caption.private', { id: 'strip-caption' });
    const rest = () => { caption.textContent = `${whole(Math.max(0, v.state.leftInPeriod))} left · ${plural(v.state.daysLeft, 'day')} to payday`; };
    const bars = v.history.map((d, i) => h(`span.day${d.future ? '.future' : ''}${d.over ? '.over' : ''}${d.date === today() ? '.today' : ''}`, null,
      h('span', { style: { height: `${Math.max(0, d.spent) / top * 100}%`, '--i': String(i) } })));
    const strip = h('div.strip', { role: 'img', 'aria-label': `Spending by day, ${periodName(v.start)}. ${plural(v.history.filter(d => d.over).length, 'day')} over the daily amount.` }, bars);
    const read = (ev) => {
      const box = strip.getBoundingClientRect();
      const i = Math.max(0, Math.min(bars.length - 1, Math.floor((ev.clientX - box.left) / box.width * bars.length)));
      bars.forEach((b, k) => b.classList.toggle('picked', k === i));
      const d = v.history[i];
      caption.textContent = d.future ? `${dayName(d.date)}: still to come`
        : d.allowance === null ? `${dayName(d.date)}: ${money(Math.max(0, d.spent))}` : `${dayName(d.date)}: ${money(Math.max(0, d.spent))} of ${whole(d.allowance)}`;
    };
    const stop = () => { bars.forEach(b => b.classList.remove('picked')); rest(); };
    strip.addEventListener('pointerdown', (ev) => { strip.setPointerCapture(ev.pointerId); read(ev); });
    strip.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) read(ev); });
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) strip.addEventListener(e, stop);
    rest();
    return [strip, h('div.strip-ends', null, h('span', null, shortDate(v.start)), caption, h('span', null, shortDate(L.shiftPeriod(v.start, 1))))];
  }

  const fromBalance = () => h('p.hero-note', { id: 'from-balance' }, icon('bank'), 'Based on what’s in your account');
  function hero(v) {
    const st = v.state;
    if (!st) {
      return h('div.hero-main', null, h('p.hero-label', null, 'Spent this pay period'),
        h('p.hero-number', { id: 'total' }, counting('spent', sum(spentOnly(v.items)))),
        h('p', null, 'Tell me your salary and I can work out what is safe to spend each day.'),
        h('button.on-hero', { id: 'setup-plan', onclick: () => A.sheets.income() }, 'Set up my daily amount'));
    }
    let message, bad = false, number = Math.max(0, Math.floor(st.leftToday + 1e-6));
    if (st.pot <= 0) { bad = true; number = 0; message = st.fromBalance ? 'What’s in your account doesn’t cover what’s due before payday.' : 'Bills, debts and savings take your whole salary. Check your plan.'; }
    else if (st.leftInPeriod < 0) { bad = true; number = 0; message = say().blown(wholeUp(-st.leftInPeriod), shortDate(L.shiftPeriod(v.start, 1))); }
    else if (st.leftToday < -0.005) { bad = true; message = say().over(wholeUp(-st.leftToday), st.tomorrow === null ? '' : whole(st.tomorrow)); }
    else message = st.spentToday > 0 ? `${money(st.spentToday)} spent of today's ${whole(st.daily)}.` : 'Nothing spent today.';
    return h('div.hero-main', null, h('button.hero-tap', { id: 'open-daily', 'aria-label': 'How this number is worked out', onclick: () => A.open('daily') }, h('span.hero-label', null, 'Safe to spend today', icon('right')),
      h('span.hero-number', { id: 'total' }, counting('today', number))),
      A.play.playing() && st.fromBalance && fromBalance(),
      h(`p.hero-message.private${bad ? '.bad' : ''}`, { id: 'message' }, bad && icon('alert'), h('span', null, message)),
      !A.play.playing() && st.fromBalance && fromBalance());
  }

  const balanceTile = (name, hue, label, value, key) => h('button.tile.balance', { 'data-id': key, style: { '--ch': String(hue) }, onclick: () => A.open('account', key) },
    h('span.badge', { style: { '--ch': String(hue) } }, icon(name)), h('span.sub', null, label), h('span.tile-value', null, counting(`bal-${key}`, Math.round(value))));

  const dayCard = (v) => v.state && v.state.pot > 0 && h('section.card.days', { id: 'days', 'aria-label': 'This pay period' }, heading('calendar', 'Day by day'), dayStrip(v));
  const HOME = {
    days: dayCard,
    quest: () => A.play.playing() && A.play.questCard(),
    money(v) {
      const s = state.settings, b = L.balances(v.all, s);
      if (!b.debit && !b.card) {
        return !s.dismissedMoney && h('section.card.prompt', { id: 'money-prompt' }, heading('sparkles', 'Make your number real'),
          h('p', null, 'Add what’s in your accounts, your loans and instalments, and what you subscribe to.'),
          h('div.pair', null, h('button.primary', { id: 'money-add', onclick: () => A.setup.start(3, true) }, 'Add them'),
            h('button.quiet', { onclick: () => A.save({ dismissedMoney: true }).catch(e => toast(e.message)) }, 'Not now')));
      }
      const live = [b.debit, b.card].filter(Boolean), exact = live.every(x => x.exact), since = live.map(x => x.at).sort()[0];
      const bill = L.cardBill(v.all, s, today());
      return h('section.money', { id: 'money-card', 'aria-label': 'Your money' },
        h('div.tiles', null, b.debit && balanceTile('bank', 225, 'Debit account', b.debit.value, 'debit'), b.card && balanceTile('card', 15, bill ? `Card bill, ${shortDate(bill.on)}` : 'Owed on card', bill ? bill.bill : b.card.value, 'card')),
        h('p.sub.center', { id: 'balance-note' }, exact ? `From your bank’s last text, ${A.ago(since)}.` : live.some(x => x.read) ? 'From your bank’s texts, plus what came after.' : `Estimated from ${dayName(live[0].date).replace(/^Today$/, 'today').replace(/^Yesterday$/, 'yesterday')}. The next bank text corrects it.`));
    },
    watch(v) {
      const ids = state.settings.watch.filter(id => category(id).id === id);
      const anyBefore = spentOnly(v.before).length > 0;
      return ids.length > 0 && h('section.tiles', { id: 'watch', 'aria-label': 'Watch list' }, ids.map(id => {
        const c = category(id), mine = spentOnly(v.items).filter(t => t.category === id);
        const diff = sum(mine) - sum(spentOnly(v.before).filter(t => t.category === id));
        const max = (state.settings.limits || {})[id], used = sum(mine);
        return h('button.tile', { 'data-id': id, style: { '--ch': String(c.hue) }, onclick: () => A.open('category', id) },
          badge(c), h('span.sub', null, c.name), h('span.tile-value', null, counting(`watch-${id}`, sum(mine))),
          h(`span.sub${anyBefore && diff > 0.5 ? '.worse' : anyBefore && diff < -0.5 ? '.better' : ''}`, null, !anyBefore ? plural(mine.length, 'time')
            : Math.abs(diff) < 0.5 ? 'Same as last time' : `${diff > 0 ? '▲' : '▼'} ${whole(Math.abs(diff))} vs last`),
          max && [limitMeter(used / max, v.elapsed), h('span.sub', null, limitText(used, max, v.elapsed))]);
      }));
    },
    pace(v) {
      const p = T.pace(v.history, v.pot, today());
      const n = T.streak(v.history, today(), v.firstEntry);
      const settled = v.firstEntry && v.firstEntry < today() && v.pot > 0;
      if (!p && !settled) return null;
      return h('section.card.pace', { id: 'pace' },
        settled && h('button.pace-line', { onclick: () => A.open('days') }, h(`span.badge${n ? '' : '.off'}`, { style: { '--ch': '45' } }, icon('flame')), h('span', null, say().streak(n)), icon('right')),
        p && h('button.pace-line', { onclick: () => A.open('daily') }, h('span.badge', { style: { '--ch': p.runsOut ? '20' : '155' } }, icon('gauge')),
          h('span.private', null, p.runsOut ? say().short(shortDate(p.runsOut), T.daysBetween(p.runsOut, L.shiftPeriod(v.start, 1))) : say().fine(whole(p.left))), icon('right')));
    },
    upcoming(v, most = 4) {
      const payday = L.shiftPeriod(v.start, 1), s = state.settings;
      // Already seen going out this period: nothing left to expect.
      const gone = (u) => u.date < payday && T.seen(v.all, (u.kind === 'debt' ? s.debts : s.subs).find(x => x.id === u.id), v.start, payday);
      const next = L.upcoming(s, today(), 30).filter(u => !gone(u));
      if (!next.length) return null;
      const due = next.filter(u => u.date < payday).reduce((a, u) => a + u.amount, 0);
      return h('section.card', { id: 'upcoming' }, heading('calendar', 'Coming up'),
        h('p.sub.private', null, due ? `${money(due)} due before payday, already set aside.` : 'Nothing more due before payday.'),
        list(next.slice(0, most).map(u => row({
          lead: dueMark(u),
          title: u.name, sub: u.date < payday ? dayName(u.date) : `After payday, ${shortDate(u.date)}`, end: amount(u.amount), onclick: () => A.open(u.kind, u.id),
        }))), next.length > most && more(`See all ${next.length}`, () => A.show('plan', { planTab: 'bills' })),
        L.balances(v.all, s).debit && h('button.wide', { id: 'open-road', onclick: () => A.open('road') }, icon('flag'), 'Will it last until payday?'));
    },
    limits(v) {
      // Watched categories already show their limit on the tile.
      const shown = A.homeCards().includes('watch') ? state.settings.watch : [];
      const rows = limitRows(v, shown);
      return rows.length > 0 && h('section.card', { id: 'home-limits' }, heading('gauge', 'Limits'), list(rows));
    },
    goals() {
      const goals = state.settings.goals || [];
      return goals.length > 0 && h('section.card', { id: 'home-goals' }, heading('piggy', 'Savings goals'), list(goals.map(g => goalRow(g))));
    },
    // New ones first, until you say they look right.
    recent(v) {
      const fresh = arrivals(v), waiting = new Set(fresh), news = fresh.slice(0, 5);
      const shown = v.items.filter(t => ['expense', 'income', 'refund'].includes(t.kind) && !waiting.has(t)).slice(0, Math.max(news.length ? 0 : 4, 4 - news.length));
      const newest = fresh.reduce((a, t) => t.at > a ? t.at : a, '');
      return h('section.card', { id: 'recent' }, heading('receipt', 'Latest purchases'),
        news.length > 0 && h('div', { id: 'new' }, h('p.sub', null, `${fresh.length} added by your iPhone. Tap one to fix its category.`),
          list(news.map(t => { const li = txRow(t); li.classList.add('is-new'); return li; })),
          h('button.wide', { id: 'looks-right', async onclick() { try { await A.save({ reviewedTo: newest }); A.burst('checkcircle'); } catch (e) { toast(e.message); } } }, icon('checkcircle'), fresh.length > news.length ? `All ${fresh.length} look right` : 'Looks right')),
        shown.length > 0 && list(shown.map(txRow)),
        shown.length || news.length ? more('See all', () => A.show('activity'))
          : empty('paste', 'No spending yet', 'Paste the bank texts you have had since payday to make your daily amount accurate.',
            h('button', { onclick: () => A.sheets.paste() }, 'Paste bank texts')));
    },
  };

  // ── What needs you ─────────────────────────────────────────
  const auto = (t) => t.row.source === 'sms' && ['expense', 'income', 'refund'].includes(t.kind);
  // Purchases that added themselves since you last said they look right.
  const arrivals = (v) => v.all.filter(t => auto(t) && t.at > (state.settings.reviewedTo || ''));

  function connectCard() {
    const s = state.settings;
    if (A.lastText() || s.dismissedAuto || !A.S.cloudAvailable) return null;
    const begun = A.S.user && s.keyMade;
    return h('section.card.prompt', { id: 'auto-prompt' }, heading('phone', begun ? 'Finish connecting your iPhone' : 'Stop typing purchases in'),
      h('p', null, begun ? 'Your key is ready, but nothing has arrived yet.' : 'Your iPhone can send every bank text here by itself. It takes about five minutes, once.'),
      h('div.pair', null, h('button.primary', { id: 'auto-start', onclick: () => A.sheets.shortcut() }, begun ? 'Continue' : 'Connect bank texts'),
        h('button.quiet', { onclick: () => A.save({ dismissedAuto: true }).catch(e => toast(e.message)) }, 'Not now')));
  }

  // Double charges, price rises, and an automation that has gone quiet.
  function alertCard(v, notes, review) {
    const s = state.settings, last = A.lastText();
    const dismiss = (key) => A.save({ dismissed: [...(state.settings.dismissed || []).slice(-200), key] });
    const act = (run) => async () => { try { await run(); } catch (e) { toast(e.message); } };
    const line = (ic, text, ...buttons) => h('div.alert', null, h('span.badge', { style: { '--ch': '45' } }, icon(ic)), h('p.private', null, text), h('div.alert-acts', null, buttons));
    const tell = (key, amount_, to) => act(async () => {
      await A.save({ transfers: Object.assign({}, state.settings.transfers, { [amount_]: to }) });
      toast(to === 'own' ? 'Left out. I’ll do the same next time.' : `Filed under ${category(to).name}. I’ll do the same next time.`);
    });
    const set = (kind, x, key) => act(async () => { await A.save({ [kind]: x, dismissed: [...(state.settings.dismissed || []).slice(-200), key] }); toast('Plan updated'); });
    const loanName = (n) => n.charAt(0).toUpperCase() + n.slice(1);
    const ASK = {
      plans: ({ key, total }) => line('layers', `Your card balance of ${money(total)} looks like it includes instalments you haven’t been billed for yet.`,
        h('button.chip', { 'data-act': 'plans', onclick: () => A.sheets.money() }, 'Split them out'), h('button.chip', { onclick: act(() => dismiss(key)) }, 'It doesn’t')),
      transfer: ({ key, t }) => line('transfer', `${money(t.amount, t.currency)} was transferred out on ${shortDate(t.date)}. What was it for?`,
        h('button.chip', { 'data-act': 'family', onclick: tell(key, t.amount, 'family') }, 'Money home'), h('button.chip', { 'data-act': 'home', onclick: tell(key, t.amount, 'home') }, 'Rent'),
        h('button.chip', { 'data-act': 'own', onclick: tell(key, t.amount, 'own') }, 'My own account'), h('button.chip', { 'data-act': 'other', onclick: () => A.sheets.entry(t) }, 'Something else')),
      gap: ({ key, amount: n, from, to }) => line('search', `${money(n)} left your debit account ${from === to ? `on ${shortDate(to)}` : `between ${shortDate(from)} and ${shortDate(to)}`} without a text.`,
        h('button.chip', { 'data-act': 'gap-add', onclick: () => A.sheets.entry(null, { amount: n, date: to, account: 'debit', after: () => dismiss(key) }) }, 'Add it'), h('button.chip', { 'data-act': 'gap-no', onclick: act(() => dismiss(key)) }, 'Ignore')),
      salary: ({ key, amount: n }) => line('salary', s.salary ? `Your salary came in at ${money(n)}. Your plan says ${money(s.salary)}.` : `Your salary came in at ${money(n)}. Use it to work out your daily amount?`,
        h('button.chip', { 'data-act': 'salary', onclick: act(async () => { await A.save({ salary: n }); toast('Plan updated'); }) }, s.salary ? 'Update my plan' : 'Yes, use it'), h('button.chip', { onclick: act(() => dismiss(key)) }, s.salary ? 'One-off' : 'No')),
      loan: ({ key, name, amount: n, date }) => line('loans', `Your bank says ${/^auto/.test(name) ? 'an' : 'a'} ${name} takes ${money(n)} a month. It isn’t in your plan.`,
        h('button.chip', { 'data-act': 'loan', onclick: () => A.sheets.item('debt', null, { name: loanName(name), type: 'loan', amount: n, day: Number(date.slice(8)) }) }, 'Add it'), h('button.chip', { onclick: act(() => dismiss(key)) }, 'No')),
      day: ({ key, loan, day }) => line('calendar', `${loan.name} leaves on the ${L.ordinal(day)}, your bank says. Your plan has the ${L.ordinal(Number(loan.next.slice(8)))}.`,
        h('button.chip', { 'data-act': 'day', onclick: set('debts', (s.debts || []).map(d => d.id === loan.id ? Object.assign({}, d, { next: L.onDay(d.next, day) }) : d), key) }, `Use the ${L.ordinal(day)}`), h('button.chip', { onclick: act(() => dismiss(key)) }, 'Keep mine')),
      split: ({ key, t, by }) => line('layers', `${money(t.amount, t.currency)} to ${TYPES_BY[by]} on ${shortDate(t.date)} isn’t in your plan. A new purchase?`,
        h('button.chip', { 'data-act': 'split', onclick: () => A.sheets.entry(t, { side: by }) }, 'Yes, add the rest'), h('button.chip', { 'data-act': 'split-no', onclick: act(() => dismiss(key)) }, 'No')),
    };
    const clues = T.clues(v.all, s, today()).slice(0, 8), asked = new Set(clues.filter(c => c.kind === 'transfer').map(c => c.t));
    review = review.filter(t => !asked.has(t));
    const lines = [
      ...clues.map(c => ASK[c.kind](c)),
      ...T.doubles(v.all, s, today()).slice(0, 3).map(d => line('layers',
        d.typed && calm(d.drop.merchant) === calm(d.keep.merchant) ? `${calm(d.keep.merchant) || 'A purchase'}, ${money(d.keep.amount, d.keep.currency)}, is here twice: once typed by you and once from your bank.`
          : d.typed ? `${money(d.keep.amount, d.keep.currency)} is here twice: one you typed${d.drop.merchant ? ` (${calm(d.drop.merchant)})` : ''} and one from your bank${d.keep.merchant ? ` (${calm(d.keep.merchant)})` : ''}.`
          : `${calm(d.keep.merchant)} charged ${money(d.keep.amount, d.keep.currency)} twice on ${shortDate(d.keep.date)}.`,
        h('button.chip', { 'data-act': 'drop', onclick: act(async () => { await A.S.update(d.drop.row.id, { edits: Object.assign({}, d.drop.row.edits, { kind: 'ignored' }) }); await A.refresh(); toast('Counted once'); }) }, 'Count it once'),
        h('button.chip', { 'data-act': 'keep', onclick: act(() => dismiss(d.key)) }, 'Both are right'))),
      ...T.rises(v.all, s, today()).slice(0, 3).map(r => line('trendup', `${r.sub.name} went up from ${money(r.sub.amount)} to ${money(r.now)}. That’s ${money(Math.round((r.now - r.sub.amount) * (r.sub.every === 'year' ? 1 : 12) * 100) / 100)} more a year.`,
        h('button.chip', { 'data-act': 'rise', onclick: act(() => A.save({ subs: state.settings.subs.map(x => x.id === r.sub.id ? Object.assign({}, x, { amount: r.now }) : x) })) }, 'Update my plan'),
        h('button.chip', { onclick: act(() => dismiss(r.key)) }, 'One-off'))),
      last && T.daysBetween(A.localDate(new Date(last)), today()) >= 7 && line('phone', `Nothing has arrived from your iPhone for ${T.daysBetween(A.localDate(new Date(last)), today())} days. The automation may have stopped.`,
        h('button.chip', { onclick: () => A.sheets.shortcut() }, 'Check it')),
    ].filter(Boolean);
    if (!lines.length && !notes.length && !review.length) return null;
    // A few at a time: answering one brings up the next.
    const rest = state.allAlerts ? 0 : Math.max(0, lines.length - 2);
    return h('section.card', { id: 'alerts' }, heading('alert', 'Worth a look'), rest ? lines.slice(0, 2) : lines,
      rest > 0 && more(`${rest} more`, () => { state.allAlerts = true; A.render(); }),
      notes.length > 0 && h('div', { id: 'notes' }, notes.map(n => line('alert', n))),
      review.length > 0 && h('div.alert.review', { id: 'review' }, h('p.sub', null, 'I couldn’t read these, so they aren’t counted yet. Tap to fill them in.'), list(review.map(txRow))));
  }

  // The week after payday: how the last one went, as a story.
  function recapCard(v) {
    const s = state.settings;
    if (T.daysBetween(v.start, today()) > 6 || s.recapSeen === v.start || !v.firstEntry || T.daysBetween(v.last, v.firstEntry) > 7 || !T.story(v.all, s, v.last, today())) return null;
    return h('section.card', { id: 'recap' }, h('button.recap-play', { id: 'recap-play', onclick: () => A.story(v.last) }, A.play.playing() ? A.play.portrait() : h('span.badge', { style: { '--ch': '45' } }, icon('star')),
      h('span.row-main', null, h('b', null, 'Your pay period story'), h('span.sub', null, `${periodName(v.last)}. Tap to play.`)), icon('right')),
    h('button.quiet', { id: 'recap-done', onclick: () => A.save({ recapSeen: v.start }).catch(e => toast(e.message)) }, 'Not now'));
  }

  function home() {
    state.period = null;                          // Home is always about now
    const v = view(), s = state.settings;
    const hour = new Date().getHours();
    const hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const game = A.play.playing();
    const review = v.all.filter(t => t.kind === 'review');
    const uncounted = v.items.filter(t => t.kind === 'expense' && t.value === null);
    const notes = [
      ...v.charge.overruns.map(o => `${o.label} ran ${money(o.amount)} over what you set aside. It comes out of your daily money.`),
      ...(uncounted.length ? [`${uncounted.map(t => money(t.amount, t.currency)).join(', ')} not counted. Open each one and enter it in ${s.currency}.`] : []),
    ];
    const st = v.state, spare = st ? Math.max(0, Math.floor(st.leftToday + 1e-6)) : 0, over = st && (st.pot <= 0 || st.leftInPeriod < 0 || st.leftToday < -0.005);
    return {
      cls: game && 'game',
      bar: { lead: game ? A.play.faceNow(st) : window.SpendLogo.mark(), bad: over,
        label: !st ? 'Spent this pay period' : !over ? 'Safe today' : st.pot <= 0 ? 'Nothing to spend' : 'Over budget', sub: st && `${plural(st.daysLeft, 'day')} to payday`,
        value: amount(!st ? sum(spentOnly(v.items)) : over && st.pot > 0 ? Math.floor(st.leftInPeriod < 0 ? st.leftInPeriod : st.leftToday) : spare), left: st && st.daily > 0 ? spare / st.daily : undefined },
      head: [
        h('div.title-row', null, h('button.lockup', { id: 'logo', 'aria-label': 'Spend', onclick: (ev) => { const n = ev.currentTarget; n.classList.remove('flip'); void n.offsetWidth; n.classList.add('flip'); } }, window.SpendLogo.mark(), window.SpendLogo.word()),
          h('button.round', { id: 'hide', 'aria-label': A.hidden() ? 'Show amounts' : 'Hide amounts', onclick: () => A.toggleHidden() }, icon(A.hidden() ? 'eyeoff' : 'eye')),
          h('button.avatar', { id: 'open-you', 'aria-label': 'You and settings', onclick: () => A.open('you') }, s.name ? [...s.name][0].toUpperCase() : icon('sliders'))),
        h('h1.hello', { id: 'hello' }, s.name ? `${hello}, ${s.name}` : hello),
        game && A.play.hud(),
        hero(v),
        game && A.play.room(v.state, 'button.scene', { id: 'room', 'aria-label': `Open ${A.play.nameOf()}’s room`, onclick: (ev) => A.play.tapRoom(ev) }),
      ],
      body: [
        h('div.quick', null,
          h('button', { id: 'open-chat', onclick: () => A.open('talk') }, icon('message'), game ? `Ask ${A.play.nameOf()}` : 'Ask'),
          h('button', { id: 'open-whatif', onclick: () => A.open('whatif', 'buy') }, icon('calc'), 'What if?'),
          !A.lastText() && h('button', { id: 'open-paste', onclick: () => A.sheets.paste() }, icon('paste'), 'Paste texts'),
          h('button', { id: 'open-find', onclick: () => A.open('find') }, icon('search'), 'Find')),
        A.play.pickCard(),
        connectCard(),
        alertCard(v, notes, review),
        A.rituals.wishCard(),
        recapCard(v) || (!A.rituals.wishCard().length && A.rituals.worthCard()),
        !A.homeCards().includes('recent') && arrivals(v).length > 0 && HOME.recent(v),
        A.homeCards().map(id => HOME[id] && HOME[id](v)),
        v.all.length > 0 && h('nav.jump', { id: 'jump', 'aria-label': 'More' }, [
          ['calendar', 'Day by day', () => A.open('days')], ['gauge', 'Limits', () => A.show('plan', { planTab: 'goals' })],
          game ? ['star', 'Weekly quest', () => { state.denTab = 'wins'; A.open('den'); }] : ['piggy', 'Savings', () => A.open('savings')], ['chart', 'Trends', () => A.show('insights')],
        ].map(([ic, text, onclick]) => h('button', { onclick }, icon(ic), h('span', null, text)))),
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
      && (!state.account || t.account === state.account)
      && (!state.day || t.date === state.day || q)
      && (!q || `${t.merchant} ${t.note} ${category(t.category).name} ${t.amount} ${t.row.raw_text || ''}`.toLowerCase().includes(q)));
    const ignored = q || state.category || state.account || state.day ? [] : v.items.filter(t => t.kind === 'ignored');
    const days = new Map();
    for (const t of shown) days.set(t.date, [...(days.get(t.date) || []), t]);
    const out = spentOnly(shown);
    return [
      h('p.sub.count', { id: 'count' }, `${plural(shown.length, 'transaction')} · `, amount(sum(out)), q ? ' across all time' : ''),
      ...[...days].map(([date, group]) => h('section.day-group', { 'data-date': date, 'data-total': String(sum(spentOnly(group))) },
        h('h3', null, h('button.day-link', { onclick: () => A.open('day', date) }, dayName(date), icon('right')), amount(sum(spentOnly(group)))), h('div.card', null, list(group.map(txRow))))),
      !shown.length && (q || state.category || state.account || state.day
        ? empty('search', 'Nothing matches', 'Try another word, or clear the filters.')
        : empty('list', 'Nothing in this pay period', 'Paste a bank text or add an expense with +.', h('button', { onclick: () => A.sheets.paste() }, 'Paste bank texts'))),
      ignored.length > 0 && h('details.card', { id: 'ignored' }, h('summary', null, `Not counted (${ignored.length})`), list(ignored.map(txRow))),
    ];
  }
  // The pay period as a month grid. Each day shows what you spent; days ahead
  // show a dot when something is due.
  function calendar(v) {
    const mine = (t) => (!state.category || t.category === state.category);
    const spent = new Map(), due = new Map();
    for (const t of spentOnly(v.items).filter(mine)) spent.set(t.date, (spent.get(t.date) || 0) + t.value);
    if (v.current) {
      for (const u of L.upcoming(state.settings, today(), T.daysBetween(today(), L.shiftPeriod(v.start, 1)))) due.set(u.date, [...(due.get(u.date) || []), u]);
    }
    const inside = (d) => d && v.history.some(x => x.date === d);
    if (!inside(state.day)) state.day = v.current ? today() : [...spent.keys()].sort().pop() || v.start;
    const offset = (new Date(`${v.start}T00:00:00Z`).getUTCDay() + 6) % 7;
    const max = Math.max(1, ...spent.values());
    const short = (n) => n >= 10000 ? `${Math.round(n / 1000)}k` : A.number(Math.round(n));
    const group = v.items.filter(t => t.date === state.day && ['expense', 'income', 'refund'].includes(t.kind) && mine(t));
    const ahead = due.get(state.day) || [];
    return [
      h('section.card', { id: 'calendar' },
        h('div.cal', null, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => h('span.cal-head', { 'aria-hidden': 'true' }, d)),
          Array.from({ length: offset }, () => h('span')),
          v.history.map(d => {
            const n = spent.get(d.date) || 0, dues = due.get(d.date), over = d.over && !state.category;
            return h(`button.cal-day${over ? '.over' : ''}${d.date === today() ? '.today' : ''}${d.future ? '.future' : ''}`, {
              'data-day': d.date, 'aria-pressed': String(d.date === state.day), style: { '--t': `${n ? Math.round(10 + n / max * 34) : 0}%` },
              'aria-label': [`${dayName(d.date)}: ${d.future ? 'still to come' : `${money(n)} spent`}`, over && 'over your daily amount', dues && `${dues.map(u => u.name).join(', ')} due`].filter(Boolean).join(', '),
              onclick() { state.day = d.date; A.render(); },
            }, h('b', null, String(Number(d.date.slice(8)))), h('span.private', null, n ? short(n) : ''), dues && h('i.due', { 'aria-hidden': 'true' }));
          })),
        h('div.legend', null, v.pot > 0 && !state.category && h('span.cal-key.over', null, 'Over your daily amount'), due.size > 0 && h('span.cal-key.due', null, 'Payment due'))),
      h('section.day-group', { id: 'day' }, h('h3', null, h('button.day-link', { onclick: () => A.open('day', state.day) }, dayName(state.day), icon('right')), group.length > 0 && amount(sum(spentOnly(group)))),
        h('div.card', null, group.length || ahead.length ? list([
          ...group.map(txRow),
          ...ahead.map(u => row({ lead: dueMark(u), title: u.name, sub: 'Due, already set aside', end: amount(u.amount), onclick: () => A.open(u.kind, u.id) })),
        ]) : h('p.sub', null, state.day > today() ? 'Nothing due.' : 'Nothing spent.'))),
    ];
  }

  function activity() {
    const v = view();
    const grid = state.listView === 'calendar';
    const results = h('div', { id: 'results' }, grid ? calendar(v) : activityList(v));
    const search = h('input', { type: 'search', id: 'search', placeholder: 'Shop, note or amount', 'aria-label': 'Search all transactions', value: state.query,
      oninput() { state.query = search.value; results.replaceChildren(...activityList(v).filter(Boolean)); } });
    const used = new Map();
    for (const t of spentOnly(v.items)) used.set(t.category, (used.get(t.category) || 0) + t.value);
    if (state.category) used.set(state.category, Infinity);
    const chip = (text, on, onclick, id) => h('button.chip', { 'aria-pressed': String(on), 'data-id': id, onclick }, text);
    return {
      bar: { label: periodName(v.start), value: amount(sum(spentOnly(v.items))), dates: !grid && v.history.map(d => d.date),
        act: !grid && h('button.round', { 'aria-label': 'Search', onclick() { search.focus({ preventScroll: true }); A.journey.toTop(); } }, icon('search')) },
      cls: strip(), head: [title('Activity'), periodNav(v),
        segmented([['list', 'List'], ['calendar', 'Calendar']], state.listView, (id) => { Object.assign(state, { listView: id, day: null, query: '' }); A.render(); }, 'Show as'),
        !grid && h('label.search', null, icon('search'), search), A.play.strip('activity')],
      body: [
        h('div.chips', { role: 'group', 'aria-label': 'Filter' },
          !grid && state.day && chip([dayName(state.day), icon('x')], true, () => { state.day = null; A.render(); }, 'day'),
          chip('All', !state.category && !state.account, () => { state.category = null; state.account = null; A.render(); }, 'all'),
          !grid && [['debit', 'bank', 'Debit'], ['card', 'card', 'Credit']].filter(([id]) => state.account === id || v.items.some(t => t.account === id && t.kind === 'expense')).map(([id, ic, name]) =>
            chip([icon(ic), name], state.account === id, () => { state.account = state.account === id ? null : id; A.render(); }, id)),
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
    return h('section.card', { id: 'pace-chart' }, h('button.head-link', { onclick: () => A.open('days') }, heading('trendup', 'Running total'), icon('right')), h('p.sub', null, 'Set-aside bills and savings are left out.'), caption, chart,
      h('div.legend', null, h('span.key.mine', null, 'This period'), hasPast && h('span.key.past', null, 'Last period'), pot && h('span.key.pot', null, 'All you have')));
  }

  // Salary on the left, everywhere it goes on the right, each band as thick as its share.
  const FLOW = { savings: ['Savings', 'piggy', 155], rest: ['Everything else', 'other', null], unlogged: ['Spent, not logged', 'eyeoff', null], left: ['Left to spend', 'wallet', null] };
  function moneyFlow(v) {
    const f = T.flow(v.items, state.settings, v.start);
    if (f.total <= 0 || !f.lines.length || (!v.current && !v.items.length)) return null;
    const ROW = 50, W = 100, tall = Math.max(150, f.lines.length * 26);
    const H = Math.max(tall, f.lines.length * ROW);
    // Bands keep a 2px gap on the left; on the right each sits in the middle of its row.
    const gap = 2, scale = (tall - gap * (f.lines.length - 1)) / f.total;
    const thick = (x) => Math.max(1.5, x.value * scale);
    const slots = f.lines.map(x => Math.max(ROW, thick(x) + 10)), height = Math.max(H, slots.reduce((p, n) => p + n, 0));
    let from = (height - f.lines.reduce((p, x) => p + thick(x) + gap, -gap)) / 2, to = 0;
    const bands = [], ends = [];
    const chart = svg('svg', { viewBox: `0 0 ${W} ${height}`, preserveAspectRatio: 'none', class: 'flow-art', 'aria-hidden': 'true' });
    chart.style.height = `${height}px`;
    const rows = f.lines.map((x, i) => {
      const c = x.category ? category(x.category) : null;
      const [label, ic, hue] = c ? [c.name, c.icon, c.hue] : FLOW[x.id];
      const name = x.id === 'left' && !v.current ? 'Not spent' : label;
      const t = thick(x), y1 = to + (slots[i] - t) / 2, look = `band ${x.id}`;
      const band = svg('path', { class: look, d: `M4 ${from} C52 ${from} 48 ${y1} 95 ${y1} L95 ${y1 + t} C48 ${y1 + t} 52 ${from + t} 4 ${from + t} Z` });
      const parts = [svg('rect', { class: `end ${x.id}`, x: 0, y: from, width: 4, height: t }), svg('rect', { class: `end ${x.id}`, x: 96, y: y1, width: 4, height: t })];
      for (const n of [band, ...parts]) if (hue !== null) n.style.setProperty('--ch', String(hue));
      bands.push(band); ends.push(...parts);
      from += t + gap; to += slots[i];
      const share = x.value / f.total * 100;
      const go = c ? () => A.open('category', c.id) : x.id === 'left' && !v.current ? () => A.open('days') : () => A.open({ left: 'daily' }[x.id] || x.id);
      const light = (on) => () => { chart.classList.toggle('picking', on); band.classList.toggle('on', on); };
      return h(go ? 'button.flow-row' : 'div.flow-row', { 'data-id': x.id, style: { height: `${slots[i]}px` }, onclick: go,
        onpointerenter: light(true), onpointerleave: light(false), onfocus: light(true), onblur: light(false) },
      icon(ic), h('span.row-main', null, h('span.flow-name', null, name), h('span.flow-value', null, amount(Math.round(x.value)), h('span.sub', null, `${share < 1 ? '<1' : Math.round(share)}%`))));
    });
    chart.append(...bands, ...ends);
    return h('section.card', { id: 'flow' }, heading('layers', 'Money flow'),
      h('p.flow-from', null, h('span', null, f.salary ? 'Salary' : 'Spent'), amount(f.salary || f.total)),
      f.over > 0 && h('p.worse.private', null, `${wholeUp(f.over)} more went out than your salary.`),
      h('div.flow', null, chart, h('div.flow-rows', null, rows)),
      v.current && f.salary > 0 && h('p.sub', null, 'Savings, debts and bills count in full, even if they haven’t been paid yet.'),
      !f.salary && more('Add your salary to see all of it', () => A.sheets.income()));
  }

  // What you owe, falling to zero. Drag across it to read any month.
  function debtChart(debts, bare) {
    const points = T.debtLine(debts, today(), state.settings.payday);
    if (points.length < 3 || points[0].left <= 0) return null;
    const W = 320, H = 96, n = points.length, top = points[0].left;
    const px = (i) => i / (n - 1) * W, py = (y) => H - y / top * (H - 6);
    const path = points.map((p, i) => `${i ? `L${px(i).toFixed(1)} ` : 'M0 '}${py(p.left).toFixed(1)}`).join(' ');
    const dot = svg('circle', { class: 'dot', r: 4.5, cx: 0, cy: py(top) });
    const cursor = svg('line', { class: 'cursor', y1: 0, y2: H, x1: -9, x2: -9 });
    const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'line-chart', role: 'img', 'aria-label': `What you owe falls from ${money(top)} now to zero in ${monthYear(points[n - 1].date)}.` },
      svg('path', { class: 'fall', d: `${path} L${W} ${H} L0 ${H} Z` }), svg('path', { class: 'mine', d: path }), svg('line', { class: 'axis', x1: 0, x2: W, y1: H, y2: H }), cursor, dot);
    const caption = h('p.chart-caption.private');
    const at = (i) => { dot.setAttribute('cx', px(i)); dot.setAttribute('cy', py(points[i].left)); };
    const rest = () => { cursor.style.opacity = 0; at(0); caption.textContent = 'Drag along the line to see any month.'; };
    const read = (ev) => {
      const b = chart.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((ev.clientX - b.left) / b.width * (n - 1))));
      cursor.style.opacity = 1; cursor.setAttribute('x1', px(i)); cursor.setAttribute('x2', px(i)); at(i);
      caption.textContent = i ? `${shortDate(points[i].date)} ${points[i].date.slice(0, 4)}: ${points[i].left ? `${money(points[i].left)} left` : 'debt-free'}` : `${money(top)} to go`;
    };
    chart.addEventListener('pointerdown', (ev) => { chart.setPointerCapture(ev.pointerId); read(ev); });
    chart.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) read(ev); });
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) chart.addEventListener(e, rest);
    rest();
    // The next one to end, and what that gives back every month.
    const next = !bare && debts.filter(d => d.every === 'month').map(d => ({ d, end: L.debtStatus(d, today()).end, left: L.debtStatus(d, today()).left })).filter(x => x.left).sort((a, b) => a.end.localeCompare(b.end))[0];
    return h('div.debt-chart', { id: 'debt-chart' }, caption, chart, h('div.ends', null, h('span', null, 'Now'), h('span', null, monthYear(points[n - 1].date))),
      next && h('p.sub.private', null, `${next.d.name} ends in ${monthYear(next.end)}. That frees up ${money(next.d.amount)} a month.`));
  }

  // Saved so far (solid), where that rate leads (dashed), and the target.
  const GOAL = { ok: ['On track', 'check'], risk: ['At risk', 'alert'], missed: ['Date passed', 'alert'], done: ['Reached', 'check'] };
  const goalChip = (p) => GOAL[p.status] && h(`span.status.${p.status}`, null, icon(GOAL[p.status][1]), GOAL[p.status][0]);
  function goalChart(goal, p) {
    if (p.status === 'done' || p.status === 'missed') return null;
    const W = 320, H = 84, last = p.end && p.end > goal.by ? p.end : goal.by, span = Math.max(1, T.daysBetween(p.since, last));
    // A finish date years away would squash everything else flat.
    const far = T.daysBetween(p.since, last) > T.daysBetween(p.since, goal.by) * 3, width = far ? T.daysBetween(p.since, goal.by) * 1.4 : span;
    const px = (d) => Math.min(W, T.daysBetween(p.since, d) / width * W), py = (y) => H - Math.min(1, y / goal.target) * (H - 8);
    let d = `M0 ${py(p.steps[0].saved).toFixed(1)}`;
    for (const s of p.steps.slice(1)) d += ` H${px(s.date).toFixed(1)} V${py(s.saved).toFixed(1)}`;
    d += ` H${px(today()).toFixed(1)}`;
    const late = p.end ? Math.round(T.daysBetween(goal.by, p.end) / 30.4) : null;
    const words = p.status === 'new' ? `Put its share aside each payday and you’ll be there by ${monthYear(goal.by)}.`
      : !p.end ? (p.saved > (goal.saved || 0) ? 'At this pace it would take decades.' : 'Nothing saved since you set this. Tap “I saved it” each time you move money.')
        : p.end > goal.by ? `At this pace you’ll get there in ${monthYear(p.end)}${late ? `, ${plural(late, 'month')} late` : ', just late'}.` : `At this pace you’ll get there in ${monthYear(p.end)}.`;
    const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'line-chart goal-art', role: 'img', 'aria-label': `${goal.name}: ${money(p.saved)} saved of ${money(goal.target)}. ${words}` },
      svg('line', { class: 'aim', x1: 0, x2: W, y1: 8, y2: 8 }), svg('line', { class: 'by', x1: px(goal.by), x2: px(goal.by), y1: 8, y2: H }), svg('line', { class: 'axis', x1: 0, x2: W, y1: H, y2: H }));
    if (p.end && !far) chart.append(svg('line', { class: `ahead ${p.status}`, x1: px(today()), y1: py(p.saved), x2: px(p.end), y2: 8 }));
    chart.append(svg('path', { class: 'mine', d }), svg('circle', { class: 'dot', r: 4, cx: px(today()), cy: py(p.saved) }));
    return h('div.goal-chart', null, chart, h('div.ends', null, h('span', null, monthYear(p.since)), h('span', null, `Needed by ${monthYear(goal.by)}`)), h('p.sub', null, words));
  }

  // What the last few pay periods say.
  function trends(v) {
    const all = spentOnly(v.all);
    const earlier = [1, 2, 3, 4, 5, 6].map(n => all.filter(t => A.periodOf(t.date) === L.shiftPeriod(v.start, -n))).filter(list => list.length);
    const average = (pick) => earlier.reduce((a, list) => a + sum(list.filter(pick)), 0) / earlier.length;
    const lines = [];
    if (earlier.length) {
      lines.push(['chart', 215, 'Typical pay period', `Average of ${plural(earlier.length, 'earlier one')}`, amount(Math.round(average(() => true))), () => A.open('periods')]);
      const up = A.categories().map(c => ({ c, over: sum(spentOnly(v.items).filter(t => t.category === c.id)) - average(t => t.category === c.id) }))
        .filter(x => x.over >= 50).sort((a, b) => b.over - a.over)[0];
      if (up) lines.push(['trendup', 20, `${up.c.name} is up`, 'Above your usual for a whole period', h('span.worse', null, `+${A.number(Math.round(up.over))}`), () => A.open('category', up.c.id)]);
    }
    const subs = (state.settings.subs || []).reduce((a, x) => a + x.amount / (x.every === 'year' ? 12 : 1), 0);
    const found = T.repeating(v.all, state.settings);
    if (subs || found.length) lines.push(['subs', 285, 'Subscriptions', found.length ? `${plural(found.length, 'repeat charge')} not listed yet` : 'A month, from your plan',
      amount(Math.round(subs + found.reduce((a, f) => a + f.amount, 0))), () => A.open('subs')]);
    const fees = sum(all.filter(t => t.category === 'fees' && t.date >= L.shiftPeriod(v.start, -5)));
    if (fees > 0) lines.push(['fees', 15, 'Bank fees & interest', 'Last six pay periods', amount(fees), () => A.open('category', 'fees')]);
    const judged = window.SpendHabits.verdict(v.all.filter(t => T.daysBetween(t.date, today()) <= 90));
    lines.push(['thumbdown', 330, 'Was it worth it?', judged.count ? 'What you’d take back, last 90 days' : 'Swipe through what you bought', judged.count ? amount(Math.round(judged.no.total)) : icon('right'), () => A.open('worth')]);
    return lines.length > 0 && h('section.card', { id: 'trends' }, heading('sparkles', 'Trends'),
      list(lines.map(([ic, hue, title, sub, end, onclick]) => row({ lead: h('span.badge', { style: { '--ch': String(hue) } }, icon(ic)), title, sub, end, onclick }))));
  }

  function insights() {
    const v = view();
    const mine = spentOnly(v.items), total = sum(mine);
    const elapsed = v.history.filter(d => !d.future);
    if (!v.all.length) {
      return { cls: strip(), head: [title('Insights'), periodNav(v), A.play.strip('insights')], body: [empty('chart', 'Nothing to show yet', 'Add some spending and this fills up with where it goes, and how fast.',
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
    const tale = T.story(v.all, state.settings, v.start, today());
    const past = totals.slice(0, -1).filter(n => n > 0);
    return {
      bar: { label: 'Spent in total', value: amount(total), names: { flow: 'Flow', 'pace-chart': 'Running total', cats: 'Categories', shops: 'Shops', trend: 'Past periods' }, at: {
        flow: v.state && v.state.pot > 0 ? ['Left to spend', amount(Math.max(0, Math.round(v.state.leftInPeriod)))] : undefined,
        trends: anyBefore ? [change > 0 ? 'More than last period' : 'Less than last period', amount(Math.round(Math.abs(change)))] : undefined,
        cats: byCat.length ? [`Most on ${byCat[0].c.name.toLowerCase()}`, amount(byCat[0].value)] : undefined,
        shops: shops.length ? [`Most at ${calm(shops[0].name)}`, amount(shops[0].total)] : undefined,
        trend: past.length ? ['A typical period', amount(Math.round(past.reduce((a, n) => a + n, 0) / past.length))] : undefined } },
      cls: strip(), head: [title('Insights'), periodNav(v), h('div.hero-main', null, h('p.hero-label', null, 'Spent in total'), h('p.hero-number.small', { id: 'insight-total' }, amount(total)),
        anyBefore && h('p.hero-message.private', null, `${whole(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than ${v.current ? 'this point last period' : 'the period before'}`)), A.play.strip('insights')],
      body: [
        tale && h('section.card', { id: 'open-story' }, h('button.recap-play', { onclick: () => A.story(v.start) }, h('span.badge', { style: { '--ch': '45' } }, icon('star')), h('span.row-main', null, h('b', null, v.current ? 'The story so far' : 'Play the story'), h('span.sub', null, 'This pay period in a minute')), icon('right'))),
        h('div.stats.facts', null, [['A day', amount(Math.round(total / elapsed.length)), 'days'], ['Biggest', biggest ? amount(Math.round(biggest.value)) : '–', 'biggest'],
          ['No-spend days', String(elapsed.filter(d => d.spent <= 0 && d.date >= v.firstEntry).length), 'days']].map(([name, value, page]) =>
          h('button', { onclick: () => A.open(page) }, h('span.fact-name', null, name), h('span.fact-value', null, value)))),
        moneyFlow(v),
        paceChart(v),
        trends(v),
        byCat.length > 0 && h('section.card', { id: 'cats' }, heading('layers', 'Where it goes'), list(byCat.map(({ c, value, diff }) => row({
          lead: badge(c), title: c.name, sub: `${Math.round(value / total * 100)}%${anyBefore && Math.abs(diff) >= 1 ? ` · ${diff > 0 ? '▲' : '▼'} ${whole(Math.abs(diff))}` : ''}`,
          end: amount(value), onclick: () => A.open('category', c.id), extra: meter(value / byCat[0].value),
        })))),
        shops.length > 0 && h('section.card', { id: 'shops' }, heading('star', 'Top shops'), list(shops.map(x => row({
          lead: mark(x.name, x.category), title: calm(x.name), sub: plural(x.count, 'visit'), end: amount(x.total), onclick: () => A.open('shop', x.key),
        })))),
        totals.filter(n => n > 0).length > 1 && h('section.card', { id: 'trend' }, heading('chart', 'Last 6 pay periods'),
          h('div.columns', null, periods.map((p, i) => h(`button.col${p === v.start ? '.current' : ''}`, { style: { '--i': String(i) },
            'aria-label': `${periodName(p)}: ${money(totals[i])}`, title: `${periodName(p)}: ${money(totals[i])}`, onclick() { state.period = p; A.render(); },
          }, h('span.private', null, totals[i] ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(totals[i]) : ''),
          h('span.col-track', null, h('span', { style: { height: `${totals[i] / Math.max(...totals) * 100}%` } })), MONTHS[Number(p.slice(5, 7)) - 1])))),
      ],
    };
  }

  // ── Plan ───────────────────────────────────────────────────
  const limitText = (used, max, day) => used > max ? h('span.private.worse', null, `Over by ${wholeUp(used - max)}`)
    : tooFast(used / max, day) ? h('span.private.careful', null, `${whole(max - used)} left, going too fast`)
      : h('span.private', null, `${whole(max - used)} left`);
  function limitRows(v, skip = []) {
    return Object.entries(state.settings.limits || {}).filter(([id]) => category(id).id === id && !skip.includes(id)).map(([id, max]) => {
      const c = category(id), used = sum(spentOnly(v.items).filter(t => t.category === id));
      return row({ lead: badge(c), title: c.name, sub: limitText(used, max, v.elapsed),
        end: h('span.amt', null, `${A.number(Math.round(used))} / ${A.number(max)}`), onclick: () => A.open('category', id), extra: limitMeter(used / max, v.elapsed) });
    });
  }
  function goalRow(goal, full) {
    const start = A.periodOf(today()), end = L.shiftPeriod(start, 1);
    const p = T.goalPace(goal, today(), state.settings.payday);
    const saved = L.goalSaved(goal), aside = L.goalAside(goal, start);
    const here = (goal.deposits || []).filter(d => d.date >= start && d.date < end).reduce((a, d) => a + d.amount, 0);
    return row({
      lead: h('span.badge', { style: { '--ch': '155' } }, icon(saved >= goal.target ? 'check' : 'target')), title: goal.name,
      sub: saved >= goal.target ? 'Reached' : goal.by < today() ? 'Date passed. Set a new one.' : [`by ${monthYear(goal.by)} `, goalChip(p)],
      end: h('span.amt', null, `${A.number(Math.floor(saved))} / ${A.number(goal.target)}`), onclick: () => A.open('goal', goal.id),
      extra: [full && goalChart(goal, p) || meter(saved / goal.target), aside > 0 && h('div.goal-line', null, h('span.sub.private', null, here >= aside ? `${money(here)} saved this period` : `${money(aside - here)} set aside this period`),
        here < aside && h('button.chip', { async onclick() {
          const deposits = [...(goal.deposits || []), { date: today(), amount: aside - here }];
          try { await A.save({ goals: state.settings.goals.map(g => g.id === goal.id ? Object.assign({}, g, { deposits }) : g) }); A.confetti(); toast('Nicely done'); } catch (e) { toast(e.message); }
        } }, 'I saved it'))],
    });
  }

  function plan() {
    state.period = null;
    const v = view(), s = state.settings;
    const a = L.asides(s, v.start);
    const to = (name, id) => () => A.open(name, id);
    const parts = [['Savings', s.savings || 0, 'wallet', 155, to('savings')], ['Debts & instalments', a.loans, 'loans', 265, to('debts')], ['Subscriptions', a.subs, 'subs', 285, to('subs')],
      ['Utilities & phone', a.bills, 'bills', 95, to('category', 'bills')], ['Money home', a.family, 'family', 180, to('category', 'family')], ['Savings goals', a.goals, 'target', 125, to('savings')]].filter(([, n]) => n > 0);
    const debts = (s.debts || []).map(d => ({ d, x: L.debtStatus(d, today()) })).sort((p, q) => (p.x.nextDue || '9').localeCompare(q.x.nextDue || '9'));
    const owed = debts.reduce((n, { x }) => n + x.remaining, 0);
    const lastEnd = debts.filter(({ x }) => x.left).map(({ x }) => x.end).sort().pop();
    const subs = (s.subs || []).map(x => ({ x, next: L.occurrences(x, today(), L.addDays(today(), 400))[0] })).sort((p, q) => (p.next || '9').localeCompare(q.next || '9'));
    const monthly = subs.reduce((n, { x }) => n + x.amount / (x.every === 'year' ? 12 : 1), 0);
    const found = T.repeating(v.all, s);
    const add = (text, onclick, id) => h('button.wide', { onclick, id }, icon('plus'), text);
    const balances = L.balances(v.all, s), how = (b) => b.exact ? `From your bank’s text, ${A.ago(b.at)}` : 'Estimated now';
    const bill = (s.debts || []).find(d => d.id === 'card-bill'), split = L.cardBill(v.all, s, today());
    const held = v.state && v.state.fromBalance;
    const goals = s.goals || [], caps = Object.entries(s.limits || {}).filter(([id]) => category(id).id === id);
    const within = caps.filter(([id, cap]) => sum(spentOnly(v.items).filter(t => t.category === id)) <= cap).length;
    // Each row of "Where your salary goes" takes its share off the salary as you pass it.
    let kept = s.salary;
    const steps = s.salary && v.pot !== null && [{ label: 'Your salary', value: amount(s.salary), hue: 150 },
      ...parts.map(([name, n, , hue]) => { kept -= n; return { label: `After ${/^Savings$/.test(name) ? 'savings' : name.charAt(0).toLowerCase() + name.slice(1)}`, value: amount(kept), share: n / s.salary, hue }; })];
    if (steps && steps.length > 1) {
      Object.assign(steps[steps.length - 1], { value: amount(v.pot) }, held && v.pot < kept - .5 && { label: 'Held to what’s in your account' });
      steps[0].share = 0; steps.push({ share: Math.max(0, v.pot) / s.salary, hue: 150 });
    }
    const pot = { label: 'To spend this pay period', value: v.pot === null ? '–' : amount(v.pot) };
    return {
      bar: { money: Object.assign({}, pot, steps && steps.length > 1 ? { steps } : { at: {} }),
        bills: Object.assign({}, pot, { names: { upcoming: 'Coming up', debts: 'Debts', subs: 'Subscriptions' }, at: { upcoming: pot && [pot.label, pot.value], debts: ['Left to pay', amount(owed)], subs: ['Subscriptions a month', amount(Math.round(monthly))] } }),
        goals: Object.assign({}, pot, { names: { goals: 'Goals' }, at: { goals: goals.length ? ['Saved so far', amount(Math.floor(goals.reduce((a, g) => a + L.goalSaved(g), 0)))] : undefined, limits: caps.length ? ['Limits', `${within} of ${caps.length} on track`] : undefined } }) }[state.planTab],
      cls: strip(), head: [title('Plan'), h('div.hero-main', null, h('p.hero-label', null, 'To spend this pay period'),
        h('p.hero-number.small', { id: 'plan-pot' }, v.pot === null ? '–' : counting('pot', v.pot)),
        h('p.hero-message', null, v.pot === null ? 'Start with your salary or your balance.' : held ? `${periodName(v.start)}, held to what’s in your account` : `${periodName(v.start)}, after everything below`)),
        segmented([['money', 'Money'], ['bills', 'Bills & debts'], ['goals', 'Goals & limits']], state.planTab, (planTab) => { state.planTab = planTab; A.render(); }, 'Part of your plan'), A.play.strip('plan')],
      body: { money: [
        h('div.quick', null, h('button', { id: 'try-buy', onclick: () => A.open('whatif', 'buy') }, icon('calc'), 'What if I buy…'), h('button', { id: 'try-cut', onclick: () => A.open('whatif', 'cut') }, icon('trenddown'), 'What if I cut…'), h('button', { id: 'try-road', onclick: () => A.open('road') }, icon('flag'), 'Road to payday'), h('button', { id: 'try-wish', onclick: () => A.open('wishes') }, icon('snow'), 'Sleep on it')),
        h('section.card', { id: 'accounts' }, heading('wallet', 'Your money'),
          balances.debit || balances.card ? list([
            balances.debit && row({ lead: h('span.badge', { style: { '--ch': '225' } }, icon('bank')), title: 'Debit account', sub: how(balances.debit), end: amount(Math.round(balances.debit.value * 100) / 100), onclick: () => A.open('account', 'debit') }),
            balances.card && row({ lead: h('span.badge', { style: { '--ch': '15' } }, icon('card')), title: 'Owed on credit card', sub: split ? `${money(split.bill)} due ${shortDate(split.on)}` : bill ? `Bill of ${money(bill.amount)} due ${shortDate(bill.next)}` : how(balances.card), end: amount(split ? split.total : Math.round(balances.card.value * 100) / 100), onclick: () => A.open('account', 'card') }),
          ].filter(Boolean)) : h('p.sub', null, 'Your debit balance and what you owe on your card.'),
          h('button.wide', { id: 'edit-money', onclick: () => A.sheets.money() }, icon('refresh'), 'Update balances')),
        h('section.card', { id: 'breakdown' }, heading('salary', 'Where your salary goes'),
          list([
            row({ lead: h('span.badge', { style: { '--ch': '150' } }, icon('salary')), title: 'Salary', sub: `Every ${s.payday}th`.replace(/(^|[^1])1th/, '$11st').replace(/(^|[^1])2th/, '$12nd').replace(/(^|[^1])3th/, '$13rd'), end: s.salary ? amount(s.salary) : h('span.sub', null, 'Not set'), onclick: () => A.sheets.income() }),
            ...parts.map(([name, n, ic, hue, onclick]) => row({ onclick, lead: h('span.badge', { style: { '--ch': String(hue) } }, icon(ic)), title: name, end: amount(-n), extra: s.salary && meter(n / s.salary) })),
          ]), h('button.wide', { id: 'edit-income', onclick: () => A.sheets.income() }, 'Edit salary & bills')),
      ], bills: [
        HOME.upcoming(v, 12),
        h('section.card', { id: 'debts' }, h('button.head-link', { id: 'open-debts', onclick: () => A.open('debts') }, heading('loans', 'Debts & instalments'), icon('right')),
          h('p.sub.private', null, !debts.length ? 'Loans, Tabby or Tamara, and card instalments.' : owed ? `${money(owed)} left to pay. Debt-free after ${monthYear(lastEnd)}.` : 'Everything is paid off.'),
          debtChart(s.debts || []),
          list(debts.map(({ d, x }) => row({
            lead: logo(`${d.match} ${d.name}`, badge(d.type === 'cardbill' ? { icon: 'card', hue: 15 } : category('loans'))), title: d.name,
            onclick: () => d.type === 'cardbill' ? A.open('account', 'card') : A.open('debt', d.id),
            sub: !x.left ? `${d.split ? TYPES_BY[d.match] : TYPES[d.type] || 'Card bill'}, paid off` : d.type === 'cardbill' ? `Due ${shortDate(x.nextDue)}` : `${d.split ? `${TYPES_BY[d.match]}, ` : ''}${money(d.amount)} ${d.every === '2weeks' ? 'every 2 weeks' : 'a month'}, next ${shortDate(x.nextDue)}`,
            end: h('span.end', null, x.left ? [amount(x.remaining), d.type !== 'cardbill' && h('span.sub', null, `${x.left} left, to ${monthYear(x.end)}`)] : icon('check')),
          }))), add('Add debt or instalment', () => A.sheets.item('debt'), 'add-debt')),
        h('section.card', { id: 'subs' }, h('button.head-link', { id: 'open-subs', onclick: () => A.open('subs') }, heading('subs', 'Subscriptions'), icon('right')),
          h('p.sub.private', null, subs.length ? `About ${money(monthly)} a month, ${money(monthly * 12)} a year.` : 'Netflix, gym, phone apps and the like.'),
          list(subs.map(({ x, next }) => row({ lead: mark(`${x.name} ${x.match || ''}`, 'subs'), title: x.name, sub: `${x.every === 'year' ? 'Yearly' : 'Monthly'}${next ? `, renews ${shortDate(next)}` : ''}`,
            end: amount(x.amount), onclick: () => A.open('sub', x.id) }))),
          found.map(f => h('div.suggest', { 'data-key': f.key }, h('p', null, h('b', null, calm(f.name)), ' has charged about ', amount(f.amount), ` ${f.count} months running. A subscription?`),
            h('button.chip', { onclick: () => A.sheets.item('sub', null, { name: calm(f.name).slice(0, 40), match: f.name.slice(0, 40), amount: f.amount, next: f.last, every: 'month' }) }, 'Add it'),
            h('button.chip', { onclick: () => A.save({ notSubs: [...(s.notSubs || []), f.key] }).catch(e => toast(e.message)) }, 'No'))),
          add('Add subscription', () => A.sheets.item('sub'), 'add-sub')),
      ], goals: [
        h('section.card', { id: 'goals' }, h('button.head-link', { onclick: () => A.open('savings') }, heading('piggy', 'Savings goals'), icon('right')), !(s.goals || []).length && h('p.sub', null, 'A trip, an emergency fund, anything with a target and a date.'),
          list((s.goals || []).map(g => goalRow(g, true))), add('Add savings goal', () => A.sheets.item('goal'), 'add-goal')),
        h('section.card', { id: 'limits' }, heading('gauge', 'Limits'), h('p.sub', null, 'A cap on one category each pay period. The small mark on each bar is where today falls.'), list(limitRows(v)), add('Add limit', () => A.sheets.limit(), 'add-limit')),
      ] }[state.planTab],
    };
  }

  // ── You ────────────────────────────────────────────────────
  function you() {
    const s = state.settings;
    const put = (changes) => A.save(changes).catch(e => toast(e.message));
    const go = (ic, hue, name, sub, onclick) => row({ lead: h('span.badge', { style: { '--ch': String(hue) } }, icon(ic)), title: name, sub, onclick, end: icon('right') });
    const { PATTERNS, MATCHING } = window.SpendLook;
    const patterns = h('div.patterns', { role: 'group', 'aria-label': 'Background' }, PATTERNS.map(([id, name]) => h('button.pattern', {
      'data-id': id, 'aria-pressed': String(s.pattern === id), onclick: () => put({ pattern: id }),
    }, h('span.preview', { 'data-art': id === 'auto' ? MATCHING[s.theme] : id, 'aria-hidden': 'true' }), name)));
    const name = h('input', { name: 'name', id: 'your-name', value: s.name, maxlength: 30, placeholder: 'Your name', autocomplete: 'given-name', 'aria-label': 'Your name', onchange: () => put({ name: name.value.trim() }) });
    return {
      cls: strip(), head: [h('div.title-row', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), h('h1', null, 'You')),
        h('label.name-field', null, h('span.avatar.big', null, s.name ? [...s.name][0].toUpperCase() : '?'), name), A.play.strip('you')],
      body: [
        A.S.cloudAvailable && h('section.card', { id: 'auto' }, heading('phone', 'Automatic purchases'),
          list([go(A.lastText() ? 'check' : 'phone', A.lastText() ? 155 : 45, A.lastText() ? 'Connected' : 'Connect bank texts',
            A.lastText() ? `Last one came ${A.ago(A.lastText())}` : 'So purchases add themselves', () => A.sheets.shortcut())])),
        h('section.card', { id: 'game' }, heading('sparkles', 'Game'), list([A.play.playing()
          ? row({ lead: h('span.art', null, A.play.portrait()), title: `${A.play.nameOf()}’s room`, sub: 'Badges, room, characters', end: icon('right'), onclick: () => A.open('den') })
          : go('sparkles', 45, A.play.game().who ? 'Turn the game back on' : 'Choose a character', 'Hearts, levels, badges and a weekly quest', () => A.play.put({ on: true }).then(() => A.show('home')))])),
        h('section.card', { id: 'look' }, heading('palette', 'Theme'), A.themePicker(put),
          segmented([['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']], s.mode, (mode) => put({ mode }), 'Light or dark')),
        h('section.card', { id: 'background' }, heading('image', 'Background'), patterns),
        h('section.card', { id: 'voice' }, heading('message', 'How it talks to you'),
          segmented([['blunt', 'Blunt'], ['gentle', 'Gentle'], ['numbers', 'Numbers']], s.tone, (tone) => put({ tone }), 'Tone'),
          h('p.quote', null, (VOICE[s.tone] || VOICE.blunt).over(money(80), money(140)))),
        h('section.card', { id: 'sounds' }, heading('volume', 'Sounds'), segmented([['off', 'Off'], ['on', '8-bit']], A.sound.on() ? 'on' : 'off', (v) => A.sound.set(v === 'on'), 'Sounds'), h('p.sub', null, 'Little beeps when you add, save and win things. Quiet when your phone is on silent.')),
        h('section.card', { id: 'yours' }, heading('sliders', 'Make it yours'), list([
          go('home', 230, 'Home screen', 'Choose the cards and their order', () => A.sheets.homeLayout()),
          go('eye', 45, 'Watch list', s.watch.map(id => category(id).name).join(', ') || 'Nothing', () => A.sheets.watchList()),
          go('salary', 150, 'Salary, bills and payday', `Payday on the ${s.payday}`, () => A.sheets.income()),
          go('wallet', 200, 'Balances', 'Debit account and credit card', () => A.sheets.money()),
          go('sparkles', 310, 'Run setup again', 'Salary, balances and instalments, step by step', () => A.setup.start(1, true)),
        ])),
        h('section.card', { id: 'own-cats' }, heading('tag', 'Your own categories'),
          list((s.cats || []).map(c => row({ lead: badge(c), title: c.name, end: icon('right'), onclick: () => A.sheets.ownCategory(c) }))),
          h('button.wide', { id: 'add-cat', onclick: () => A.sheets.ownCategory() }, icon('plus'), 'New category')),
        h('section.card', { id: 'account-card' }, heading('shield', 'Account'),
          S.user ? [h('p.sub', null, `Signed in as ${S.user.email}. Synced.`),
            h('button.wide', { id: 'sign-out', onclick: () => S.signOut() }, icon('logout'), 'Sign out')]
            : S.cloudAvailable ? [h('p.sub', null, 'Your data is only on this phone. Sign in to back it up and to receive bank texts automatically.'),
              h('button.primary.wide', { id: 'sign-in', onclick: () => A.sheets.account() }, 'Sign in')]
              : h('p.sub', null, S.configured ? 'Sync is unavailable: the sign-in library did not load.' : 'Sync is not set up: add your Supabase URL and key to config.js.')),
        h('section.card', { id: 'data' }, heading('file', 'Your data'),
          h('button.wide', { id: 'export', onclick: () => A.exportCsv() }, icon('download'), 'Export as spreadsheet (CSV)'),
          h('button.wide.danger', { id: 'reset', onclick: () => A.sheets.reset() }, icon('refresh'), 'Reset everything')),
        // For reporting layout problems: the screen's size and the part the app is given.
        h('p.sub.center', { id: 'display' }, `Screen ${screen.width}×${screen.height}, app area ${innerWidth}×${innerHeight}`),
      ],
    };
  }

  A.kit = { dayCard, view, row, txRow, list, calm, plural, spentOnly, mark, dueMark, limitText, goalChart, goalChip, debtChart, more, empty, counting, periodNav, TYPES, TYPES_BY };
  A.screens = { home, activity, insights, plan, you };

})(window.App);
