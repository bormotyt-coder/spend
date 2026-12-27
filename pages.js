// ═══════════════════════════════════════════════════════════════
// A page for each thing: a category, shop, debt, subscription, goal, account
// or day. Opened with A.open('debt', id); Back returns to where you were.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, T, P, state, h, icon, today, shortDate, monthYear, periodName, dayName, weekday, money, whole, wholeUp, amount, sum, category, badge, logo, heading,
    meter, limitMeter, toast, MONTHS } = A;
  const { dayCard, view, row, txRow, list, calm, plural, spentOnly, mark, dueMark, limitText, goalChart, goalChip, debtChart, more, empty, counting, periodNav, TYPES, TYPES_BY } = A.kit;

  const FIXED = L.FIXED.map(([id]) => id);
  const EVERY = { month: 'a month', '2weeks': 'every 2 weeks', year: 'a year' };
  // A day's name inside a sentence.
  const longDay = (date) => /^(Today|Tomorrow|Yesterday)$/.test(dayName(date)) ? dayName(date) : new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  const midway = (date) => dayName(date).replace(/^(Today|Tomorrow|Yesterday)$/, (w) => w.toLowerCase());
  const low = (name) => name.charAt(0).toLowerCase() + name.slice(1);
  const disc = (ic, hue) => h('span.badge', { style: { '--ch': String(hue) } }, icon(ic));
  const save = (changes, then) => A.save(changes).then(() => then && then(), (e) => toast(e.message));

  // ── Page furniture ─────────────────────────────────────────
  const top = (name, lead, right) => h('div.title-row.page-title', null,
    h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), lead, h('h1', null, name), right);
  const editButton = (onclick) => h('button.round', { id: 'edit', 'aria-label': 'Edit', onclick }, icon('pencil'));
  const big = (label, value, note) => h('div.hero-main', null, h('p.hero-label', null, label), h('p.hero-number.small', { id: 'page-total' }, value), note && h('p.hero-message.private', null, note));
  // Up to three figures. One with an onclick is a button.
  const facts = (...items) => h('div.stats.facts', null, items.filter(Boolean).map(([name, value, onclick]) =>
    h(onclick ? 'button' : 'div', { onclick }, h('span.fact-name', null, name), h('span.fact-value', null, value))));
  const card = (id, ic, name, ...body) => h('section.card.stack', { id }, heading(ic, name), body);
  const txs = (id, name, items, most = 25) => card(id, 'receipt', name, items.length
    ? [list(items.slice(0, most).map(txRow)), items.length > most && h('p.sub.center', null, `The newest ${most} of ${items.length}.`)]
    : h('p.sub', null, 'Nothing here yet.'));
  const says = (text, mood) => text && A.play.says(text, mood);

  // The last six pay periods for anything you can filter. Tap one to go to it.
  function history(v, pick, name = 'Last 6 pay periods') {
    const now = A.periodOf(today()), last = v.start < L.shiftPeriod(now, -5) ? v.start : now;
    const periods = [-5, -4, -3, -2, -1, 0].map(n => L.shiftPeriod(last, n));
    const totals = periods.map(p => sum(spentOnly(v.all).filter(t => A.periodOf(t.date) === p && pick(t))));
    if (totals.filter(n => n > 0).length < 2) return null;
    const best = Math.max(...totals);
    return card('history', 'chart', name, h('div.columns', null, periods.map((p, i) => h(`button.col${p === v.start ? '.current' : ''}`, { style: { '--i': String(i) },
      'aria-label': `${periodName(p)}: ${money(totals[i])}`, onclick() { state.period = p; A.render(); } },
    h('span.private', null, totals[i] ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(totals[i]) : ''),
    h('span.col-track', null, h('span', { style: { height: `${totals[i] / best * 100}%` } })), MONTHS[Number(p.slice(5, 7)) - 1]))));
  }
  // Which days of the week it lands on, over the last three pay periods.
  function weekdays(v, pick) {
    const from = L.shiftPeriod(v.start, -2), end = L.shiftPeriod(v.start, 1);
    const mine = spentOnly(v.all).filter(t => t.date >= from && t.date < end && pick(t));
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totals = names.map(d => sum(mine.filter(t => weekday(t.date) === d))), most = Math.max(...totals);
    const all = totals.reduce((a, n) => a + n, 0);
    return { count: mine.length, top: names[totals.indexOf(most)], share: all ? most / all : 0,
      node: mine.length >= 6 && card('weekdays', 'calendar', 'By day of the week', h('p.sub', null, 'The last three pay periods together.'),
        h('div.columns.seven', null, names.map((d, i) => h(`div.col${totals[i] === most ? '.current' : ''}`, { style: { '--i': String(i) }, 'aria-label': `${d}: ${money(totals[i])}` },
          h('span.private', null, totals[i] ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(totals[i]) : ''),
          h('span.col-track', null, h('span', { style: { height: `${most ? totals[i] / most * 100 : 0}%` } })), d)))) };
  }
  const DAYS = { Mon: 'Mondays', Tue: 'Tuesdays', Wed: 'Wednesdays', Thu: 'Thursdays', Fri: 'Fridays', Sat: 'Saturdays', Sun: 'Sundays' };
  const shopRows = (items) => T.shops(items).map(x => row({ lead: mark(x.name, x.category), title: calm(x.name), sub: plural(x.count, 'visit'), end: amount(x.total), onclick: () => A.open('shop', x.key) }));

  const PAGES = {
    // ── A category ───────────────────────────────────────────
    category(id) {
      const c = category(id);
      if (c.id !== id) return null;
      if (id === 'loans') return PAGES.debts();
      if (id === 'subs') return PAGES.subs();
      const v = view(), s = state.settings, pick = (t) => t.category === id;
      const mine = v.items.filter(t => pick(t) && ['expense', 'refund'].includes(t.kind)), spent = spentOnly(mine), total = sum(spent);
      const before = sum(spentOnly(v.before).filter(pick)), anyBefore = spentOnly(v.before).length > 0, diff = total - before;
      const max = (s.limits || {})[id], fixed = FIXED.includes(id), aside = fixed ? L.asides(s, v.start)[id] : 0;
      const week = weekdays(v, pick), shops = shopRows(mine), watching = s.watch.includes(id);
      const share = sum(spentOnly(v.items)) > 0 ? total / sum(spentOnly(v.items)) : 0;
      const note = max && total > max ? [`That’s ${wholeUp(total - max)} over the limit you set.`, 'sad']
        : aside && total > aside ? [`${wholeUp(total - aside)} more than you set aside. It comes out of your daily money.`, 'worried']
          : !spent.length ? [`Nothing on ${low(c.name)} ${v.current ? 'so far' : 'this period'}.`, 'happy']
            : anyBefore && diff > Math.max(20, before * .15) ? [`${whole(diff)} more than ${v.current ? 'by this point last period' : 'the period before'}.`, 'worried']
              : anyBefore && before > 20 && diff < -before * .15 ? [`${whole(-diff)} less than ${v.current ? 'by this point last period' : 'the period before'}. Nice.`, 'happy']
                : week.node && week.share >= .35 ? [`${Math.round(week.share * 100)}% of it goes on ${DAYS[week.top]}.`, 'calm'] : null;
      return {
        head: [top(c.name, badge(c), id !== 'other' && editable(c)), periodNav(v), big('Spent', counting(`cat-${id}`, total),
          anyBefore && Math.abs(diff) >= 1 ? `${whole(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${v.current ? 'this point last period' : 'the period before'}` : null)],
        body: [
          note && says(...note),
          facts(['Times', String(spent.length)], ['Average', amount(spent.length ? Math.round(total / spent.length) : 0)], ['Of spending', `${Math.round(share * 100)}%`]),
          fixed ? card('aside', 'shield', 'Set aside', h('p.sub.private', null, aside ? `${money(aside)} every pay period, before your daily amount.` : 'Nothing is set aside, so this comes out of your daily money.'),
            aside > 0 && [limitMeter(total / aside, null), h('p.sub.private', null, total > aside ? `Over by ${wholeUp(total - aside)}` : `${whole(aside - total)} still set aside`)],
            h('button.wide', { id: 'set-aside', onclick: () => A.sheets.income() }, aside ? 'Change the amount' : 'Set some aside'))
            : card('limit-card', 'gauge', 'Limit', max ? [limitMeter(total / max, v.elapsed), h('p.sub', null, limitText(total, max, v.elapsed), ` of ${money(max)}`)] : h('p.sub', null, 'No limit yet. Set one and you’ll see when you’re going too fast.'),
              h('div.pair', null, h('button', { id: 'set-limit', onclick: () => A.sheets.limit(id) }, max ? 'Change limit' : 'Set a limit'),
                h('button', { id: 'watch-it', 'aria-pressed': String(watching), onclick: () => save({ watch: watching ? s.watch.filter(x => x !== id) : [...s.watch, id] }, () => toast(watching ? 'Off your watch list' : 'On your watch list')) }, watching ? 'Stop watching' : 'Watch on Home'))),
          history(v, pick),
          shops.length > 0 && card('where', 'star', 'Where', list(shops.slice(0, 8))),
          week.node,
          txs('list', 'Every purchase', mine),
        ],
      };
    },

    // Categories the money flow folds together.
    rest() {
      const v = view(), f = T.flow(v.items, state.settings, v.start), named = new Set(f.lines.map(x => x.category));
      const rows = A.categories().map(c => ({ c, n: sum(spentOnly(v.items).filter(t => t.category === c.id)) })).filter(x => x.n > 0 && !named.has(x.c.id)).sort((a, b) => b.n - a.n);
      const total = rows.reduce((a, x) => a + x.n, 0);
      return { head: [top('Everything else'), periodNav(v), big('Smaller categories', amount(total))],
        body: [rows.length ? card('cats', 'layers', plural(rows.length, 'category').replace('categorys', 'categories'), list(rows.map(({ c, n }) => row({ lead: badge(c), title: c.name, end: amount(n), extra: meter(n / rows[0].n), onclick: () => A.open('category', c.id) })))) : empty('other', 'Nothing here', 'Every category already has its own line.')] };
    },

    // ── A shop ───────────────────────────────────────────────
    shop(key) {
      const v = view(), pick = (t) => P.merchantKey(t.merchant) === key;
      const all = v.all.filter(t => pick(t) && ['expense', 'refund'].includes(t.kind)), spent = spentOnly(all);
      if (!all.length) return null;
      const name = calm(all[0].merchant), here = sum(spent.filter(t => A.periodOf(t.date) === v.start)), total = sum(spent), c = category(all[0].category);
      const first = all[all.length - 1].date, dates = [...new Set(spent.map(t => t.date))].sort();
      const every = dates.length > 2 ? Math.round(T.daysBetween(dates[0], dates[dates.length - 1]) / (dates.length - 1)) : null;
      const sub = (state.settings.subs || []).find(x => all.some(t => L.names(x, `${t.merchant} ${t.row.raw_text || ''}`) && t.category === 'subs'));
      const sorry = window.SpendHabits.regrets(v.all, all[0].merchant);
      const avg = spent.length ? total / spent.length : 0, year = every && every < 60 ? avg * 365 / Math.max(1, every) : null;
      return {
        head: [top(name, mark(all[0].merchant, c.id)), big(v.current ? 'This pay period' : periodName(v.start), counting(`shop-${key}`, here), `${money(total)} since ${shortDate(first)}`)],
        body: [
          sorry && says(`You said “not worth it” to ${sorry.no} of your last ${sorry.of} here.`, 'worried'),
          !sorry && says(year >= 500 ? `About every ${every === 1 ? 'day' : `${every} days`}. At this rate that’s ${whole(year)} a year.` : spent.length === 1 ? 'Only been here once.' : null, year >= 5000 ? 'worried' : 'calm'),
          facts(['Visits', String(spent.length)], ['Average', amount(Math.round(avg))], every && ['Every', every === 1 ? 'day' : plural(every, 'day')]),
          history(v, pick),
          card('filed', 'tag', 'Filed under', list([row({ lead: badge(c), title: c.name, sub: 'See everything in this category', end: icon('right'), onclick: () => A.open('category', c.id) }),
            sub && row({ lead: disc('subs', 285), title: `${sub.name} subscription`, end: icon('right'), onclick: () => A.open('sub', sub.id) })].filter(Boolean)),
          h('button.wide', { id: 'refile', onclick: () => refile(key, name, c.id) }, 'Move to another category')),
          txs('list', 'Every visit', all),
        ],
      };
    },

    // ── Debts ────────────────────────────────────────────────
    debts(only) {
      const s = state.settings, v = view(), start = A.periodOf(today()), end = L.shiftPeriod(start, 1);
      const all = (s.debts || []).filter(d => d.id !== 'card-bill' && (!only || d.type === only)).map(d => ({ d, x: L.debtStatus(d, today()), p: T.progress(d, today()) }));
      const open = all.filter(({ x }) => x.left).sort((a, b) => a.x.end.localeCompare(b.x.end)), closed = all.filter(({ x }) => !x.left);
      const owed = open.reduce((n, { x }) => n + x.remaining, 0), last = open.length ? open[open.length - 1].x.end : null;
      const bill = !only && (s.debts || []).find(d => d.id === 'card-bill');
      const due = all.concat(bill ? [{ d: bill }] : []).flatMap(({ d }) => L.occurrences(d, start, end).map(on => ({ d, on }))).sort((a, b) => a.on.localeCompare(b.on));
      for (const x of due) { x.seen = x.d.id === 'card-bill' ? null : T.seen(v.all, x.d, start, end); x.done = !!x.seen || x.on < today(); }
      const dueTotal = due.reduce((n, x) => n + x.d.amount, 0), paid = due.filter(x => x.done).reduce((n, x) => n + x.d.amount, 0);
      const span = last ? Math.max(1, T.daysBetween(today(), last)) : 1;
      const kinds = Object.keys(TYPES).map(k => [k, open.filter(({ d }) => d.type === k).reduce((n, { x }) => n + x.remaining, 0)]).filter(([, n]) => n > 0);
      if (!all.length && !bill) {
        return { head: [top('Debts & instalments')], body: [empty('loans', 'No debts here', 'Add a loan, a card instalment, or something you’re paying off with Tabby or Tamara.', h('button', { id: 'add-debt', onclick: () => A.sheets.item('debt') }, 'Add one'))] };
      }
      return {
        head: [top(only ? TYPES[only] : 'Debts & instalments'), big('Left to pay', counting('owed', owed), last ? `Debt-free after ${monthYear(last)}` : 'Everything is paid off')],
        body: [
          says(!open.length ? 'All clear. Not a dirham owed.' : `${open[0].d.name} is next to finish, in ${monthYear(open[0].x.end)}. That frees up ${money(open[0].d.amount)} ${EVERY[open[0].d.every] || EVERY.month}.`, open.length ? 'calm' : 'happy'),
          open.length > 0 && facts(['This period', amount(dueTotal)], ['Still going', String(open.length)], s.salary && ['Of salary', `${Math.round(dueTotal / s.salary * 100)}%`]),
          due.length > 0 && card('due', 'calendar', 'This pay period', h('p.sub.private', null, paid >= dueTotal ? 'All paid.' : `${money(dueTotal - paid)} still to go out.`), meter(paid / dueTotal),
            list(due.map(({ d, on, seen, done }) => row({ lead: debtMark(d), title: d.name, sub: seen ? `Left your account ${shortDate(seen)}` : done ? `Paid ${shortDate(on)}` : `Due ${midway(on)}`,
              end: h('span.end', null, amount(d.amount), done && h('span.status.ok', null, icon('check'), 'Paid')), onclick: () => d.id === 'card-bill' ? A.open('account', 'card') : A.open('debt', d.id) })))),
          open.length > 0 && card('countdown', 'trenddown', 'Countdown', debtChart(all.map(({ d }) => d), true)),
          open.length > 0 && card('timeline', 'layers', 'When each one ends', h('div.gantt', null, open.map(({ d, x }) => h('button.gantt-row', { 'data-id': d.id, onclick: () => A.open('debt', d.id) },
            h('span.gantt-name', null, h('b', null, d.name), h('span.sub', null, monthYear(x.end))),
            h('span.gantt-bar', null, h('i', { style: { width: `${Math.max(3, T.daysBetween(today(), x.end) / span * 100)}%` } }))))), h('div.gantt-ends', null, h('span', null, 'Now'), h('span', null, monthYear(last)))),
          kinds.length > 1 && card('kinds', 'loans', 'By type', list(kinds.map(([k, n]) => row({ lead: disc({ loan: 'bank', bnpl: 'layers', card: 'card' }[k], { loan: 225, bnpl: 150, card: 15 }[k]), title: TYPES[k], end: amount(n), extra: meter(n / owed), onclick: () => A.open('debts', k) })))),
          card('all-debts', 'list', open.length ? 'Still paying' : 'Debts', open.length > 0 && list(open.map(({ d, x, p }) => row({ lead: debtMark(d), title: d.name, sub: `${p.paid} of ${p.total} paid`, end: h('span.end', null, amount(x.remaining), h('span.sub', null, 'left')), extra: meter(p.paid / p.total), onclick: () => A.open('debt', d.id) }))),
            h('button.wide', { id: 'add-debt', onclick: () => A.sheets.item('debt') }, icon('plus'), 'Add debt or instalment')),
          closed.length > 0 && card('closed', 'checkcircle', 'Paid off', list(closed.map(({ d, p }) => row({ lead: debtMark(d), title: d.name, sub: p.total ? `${plural(p.total, 'payment')} done` : 'Paid off', end: amount(p.total * d.amount), onclick: () => A.open('debt', d.id) })))),
          spentOnly(v.all).some(t => t.category === 'loans') && txs('list', 'Payments seen', v.all.filter(t => t.category === 'loans' && t.kind !== 'ignored'), 10),
        ],
      };
    },
    debt(id) {
      const s = state.settings, d = (s.debts || []).find(x => x.id === id);
      if (!d) return null;
      if (d.id === 'card-bill') return PAGES.account('card');
      const v = view(), x = L.debtStatus(d, today()), p = T.progress(d, today()), dates = L.occurrences(d, d.next, '9999-12-31');
      const seen = v.all.filter(t => ['expense', 'refund'].includes(t.kind) && (t.split && t.split.id === d.id || (t.commit && t.commit.ids.includes(d.id))));
      const at = Math.max(0, p.paid - 1), shown = dates.slice(at, at + 6);
      const kind = d.split ? `${TYPES_BY[d.match]} purchase` : TYPES[d.type] || 'Debt';
      const purchase = d.split && v.all.find(t => t.split && t.split.id === d.id);
      return {
        head: [top(d.name, debtMark(d), editButton(() => A.sheets.item('debt', d))), big(x.left ? 'Left to pay' : 'Paid off', x.left ? counting(`debt-${id}`, x.remaining) : amount(p.total * d.amount), x.left ? `${kind}, ends ${monthYear(x.end)}` : kind)],
        body: [
          says(!x.left ? 'Done and dusted.' : x.left === 1 ? 'One payment left. So close.' : p.paid / p.total >= .5 ? `Past halfway. ${plural(x.left, 'payment')} to go.` : `When this ends, you get ${money(d.amount)} ${EVERY[d.every] || EVERY.month} back.`, !x.left || x.left === 1 ? 'happy' : 'calm'),
          facts([d.every === '2weeks' ? 'Every 2 weeks' : 'Each month', amount(d.amount)], ['Paid', `${p.paid} of ${p.total}`], x.nextDue && ['Next', shortDate(x.nextDue)]),
          card('progress', 'checkcircle', 'Progress', p.total <= 60 ? h('div.squares', { role: 'img', 'aria-label': `${p.paid} of ${p.total} payments made` }, dates.map((on, i) => h(`i${i < p.paid ? '.on' : i === p.paid ? '.next' : ''}`))) : meter(p.paid / p.total),
            h('p.sub.private', null, `${money(p.paid * d.amount)} paid, ${money(x.remaining)} to go.`)),
          shown.length > 0 && card('schedule', 'calendar', 'Payments', list(shown.map(on => row({ lead: h('span.date-chip', null, h('b', null, String(Number(on.slice(8)))), MONTHS[Number(on.slice(5, 7)) - 1]),
            title: on < today() ? 'Paid' : on === x.nextDue ? 'Next payment' : 'Coming up', sub: monthYear(on), end: h('span.end', null, amount(d.amount), on < today() && h('span.status.ok', null, icon('check'), 'Counted')) }))),
          at + 6 < dates.length && h('p.sub.center', null, `Then ${plural(dates.length - at - 6, 'more')}, until ${monthYear(x.end)}.`.replace('mores', 'more'))),
          purchase && card('bought', 'shopping', 'What you bought', list([txRow(purchase)])),
          !d.split && txs('list', 'Seen in your activity', seen),
          x.left > 0 && h('button.wide', { id: 'paid-off', onclick: () => payOff(d) }, icon('checkcircle'), 'I’ve paid it all off'),
        ],
      };
    },

    // ── Subscriptions ────────────────────────────────────────
    subs() {
      const s = state.settings, v = view(), monthly = (x) => x.amount / (x.every === 'year' ? 12 : 1);
      const subs = (s.subs || []).map(x => ({ x, a: monthly(x), next: L.occurrences(x, today(), L.addDays(today(), 400))[0], ...T.charges(v.all, x) })).sort((p, q) => q.a - p.a);
      const total = subs.reduce((n, { a }) => n + a, 0), found = T.repeating(v.all, s), soon = subs.filter(x => x.next).sort((a, b) => a.next.localeCompare(b.next)).filter(x => T.daysBetween(today(), x.next) < 31);
      // Only worth asking about once there's enough history to have seen a charge.
      const quiet = subs.filter(({ x, last }) => x.every !== 'year' && v.firstEntry && T.daysBetween(v.firstEntry, today()) > 45 && (!last || T.daysBetween(last, today()) > 40));
      const add = h('button.wide', { id: 'add-sub', onclick: () => A.sheets.item('sub') }, icon('plus'), 'Add subscription');
      return {
        head: [top('Subscriptions'), big('Every month', counting('subs', Math.round(total * 100) / 100), total ? `${money(Math.round(total * 12))} a year` : null)],
        body: [
          says(!subs.length ? 'Nothing listed yet. Add what you pay for and I’ll set the money aside.' : subs.length > 1 ? `${subs[0].x.name} costs the most. Without it you’d keep ${money(Math.round(subs[0].a * 12))} a year.` : null, subs.length ? 'calm' : 'happy'),
          subs.length > 0 && facts(['How many', String(subs.length)], ['A day', amount(Math.round(total * 12 / 365 * 10) / 10)], s.salary && ['Of salary', `${(total / s.salary * 100).toFixed(1).replace('.0', '')}%`]),
          found.map(f => h('section.card.prompt', { 'data-key': f.key }, h('p', null, h('b', null, calm(f.name)), ' has charged about ', amount(f.amount), ` ${f.count} months running. A subscription?`),
            h('div.pair', null, h('button.primary', { onclick: () => A.sheets.item('sub', null, { name: calm(f.name).slice(0, 40), match: f.name.slice(0, 40), amount: f.amount, next: f.last, every: 'month' }) }, 'Add it'),
              h('button.quiet', { onclick: () => save({ notSubs: [...(s.notSubs || []), f.key] }) }, 'No')))),
          card('all-subs', 'subs', 'What you pay for', subs.length > 0 && list(subs.map(({ x, a, next }) => row({ lead: mark(`${x.name} ${x.match || ''}`, 'subs'), title: x.name, sub: next ? `Renews ${shortDate(next)}` : null,
            end: h('span.end', null, amount(x.amount), h('span.sub', null, EVERY[x.every])), extra: meter(a / subs[0].a), onclick: () => A.open('sub', x.id) }))), add),
          soon.length > 0 && card('renewals', 'calendar', 'Next 30 days', list(soon.map(({ x, next }) => row({ lead: h('span.date-chip', null, h('b', null, String(Number(next.slice(8)))), MONTHS[Number(next.slice(5, 7)) - 1]), title: x.name, sub: dayName(next), end: amount(x.amount), onclick: () => A.open('sub', x.id) })))),
          quiet.length > 0 && card('quiet', 'eyeoff', 'Not seen lately', h('p.sub', null, 'No charge has shown up for these in over a month. Cancelled already, or missing a bank text?'),
            list(quiet.map(({ x, last }) => row({ lead: mark(`${x.name} ${x.match || ''}`, 'subs'), title: x.name, sub: last ? `Last seen ${shortDate(last)}` : 'Never seen', end: icon('right'), onclick: () => A.open('sub', x.id) })))),
          history(v, (t) => t.category === 'subs', 'What was really charged'),
        ],
      };
    },
    sub(id) {
      const s = state.settings, x = (s.subs || []).find(y => y.id === id);
      if (!x) return null;
      const v = view(), c = T.charges(v.all, x), next = L.occurrences(x, today(), L.addDays(today(), 400))[0], year = x.amount * (x.every === 'year' ? 1 : 12);
      const first = c.list[c.list.length - 1], changed = first && c.list.length > 1 && Math.abs(c.list[0].value - first.value) > first.value * .02;
      return {
        head: [top(x.name, mark(`${x.name} ${x.match || ''}`, 'subs'), editButton(() => A.sheets.item('sub', x))), big(x.every === 'year' ? 'Every year' : 'Every month', counting(`sub-${id}`, x.amount), next ? `Renews ${midway(next)}` : null)],
        body: [
          says(changed ? `It was ${money(first.value)} in ${monthYear(first.date)}. Now it’s ${money(c.list[0].value)}.` : c.list.length ? null : 'I haven’t seen a charge from this one yet.', changed && c.list[0].value > first.value ? 'worried' : 'calm'),
          facts(['A year', amount(Math.round(year))], ['Charges seen', String(c.list.length)], ['Paid so far', amount(Math.round(c.total))]),
          card('keep', 'calc', 'Is it worth it?', h('p.private', null, `Cancelling keeps ${money(Math.round(year))} a year in your account${s.salary ? `, or ${money(Math.round(year / 365 * 100) / 100)} more to spend each day` : ''}.`),
            h('button.wide', { id: 'cancelled', onclick: () => cancelSub(x) }, 'I’ve cancelled it')),
          txs('list', 'Every charge', c.list),
        ],
      };
    },

    // ── Savings ──────────────────────────────────────────────
    savings() {
      const s = state.settings, start = A.periodOf(today()), goals = s.goals || [], aside = L.asides(s, start).goals;
      const saved = goals.reduce((n, g) => n + L.goalSaved(g), 0), target = goals.reduce((n, g) => n + g.target, 0);
      const states = goals.map(g => ({ g, p: T.goalPace(g, today(), s.payday) })), risky = states.filter(x => x.p.status === 'risk');
      return {
        head: [top('Savings'), big('Set aside this pay period', counting('aside', (s.savings || 0) + aside), s.salary ? `${Math.round(((s.savings || 0) + aside) / s.salary * 100)}% of your salary` : null)],
        body: [
          says(risky.length ? `${risky[0].g.name} is falling behind. A bit more each payday would fix it.` : goals.length ? 'Your goals are on course.' : 'Got something to save for? Give it a name and a date.', risky.length ? 'worried' : 'happy'),
          goals.length > 0 && facts(['Saved', amount(Math.round(saved))], ['Targets', amount(Math.round(target))], ['There', `${Math.floor(saved / target * 100)}%`]),
          card('regular', 'wallet', 'Every payday', h('p.sub.private', null, s.savings ? `${money(s.savings)} goes to savings before anything else.` : 'No regular savings yet.'), h('button.wide', { onclick: () => A.sheets.income() }, s.savings ? 'Change the amount' : 'Set an amount')),
          card('goals', 'piggy', 'Goals', goals.length > 0 && list(states.map(({ g, p }) => row({ lead: disc(p.status === 'done' ? 'check' : 'target', 155), title: g.name, sub: [`by ${monthYear(g.by)} `, goalChip(p)],
            end: h('span.amt', null, `${A.number(Math.floor(p.saved))} / ${A.number(g.target)}`), extra: meter(p.saved / g.target), onclick: () => A.open('goal', g.id) }))),
          h('button.wide', { id: 'add-goal', onclick: () => A.sheets.item('goal') }, icon('plus'), 'Add savings goal')),
        ],
      };
    },
    goal(id) {
      const s = state.settings, g = (s.goals || []).find(x => x.id === id);
      if (!g) return null;
      const p = T.goalPace(g, today(), s.payday), start = A.periodOf(today()), left = Math.max(0, g.target - p.saved), aside = L.goalAside(g, start);
      const here = (g.deposits || []).filter(d => d.date >= start).reduce((a, d) => a + d.amount, 0), share = Math.max(0, aside - here);
      const put = (n) => save({ goals: state.settings.goals.map(x => x.id === id ? Object.assign({}, x, { deposits: [...(x.deposits || []), { date: today(), amount: n }] }) : x) }, () => { A.confetti(); toast(`${money(n)} added`); });
      const drop = (k) => save({ goals: state.settings.goals.map(x => x.id === id ? Object.assign({}, x, { deposits: x.deposits.filter((_, i) => i !== k) }) : x) }, () => toast('Removed'));
      const amounts = [...new Set([share, 100, 250, 500].filter(n => n > 0 && n <= left))].slice(0, 4);
      return {
        head: [top(g.name, null, editButton(() => A.sheets.item('goal', g))), big('Saved', counting(`goal-${id}`, Math.floor(p.saved)), `of ${money(g.target)} by ${monthYear(g.by)}`)],
        body: [
          says(p.status === 'done' ? 'You did it!' : p.status === 'risk' ? 'This one’s at risk. A little extra now helps the most.' : left <= g.target * .25 ? 'The last stretch.' : null, p.status === 'risk' ? 'worried' : 'happy'),
          facts(['To go', amount(Math.ceil(left))], ['There', `${Math.floor(p.saved / g.target * 100)}%`], left > 0 && aside > 0 && ['Each payday', amount(aside)]),
          left > 0 && card('put', 'plus', 'Put money in', h('p.sub.private', null, share > 0 ? `${money(share)} is set aside for this. Tap it once you’ve moved it.` : 'This period’s share is done. Anything extra gets you there sooner.'),
            h('div.amounts', null, amounts.map((n, i) => h(`button${i === 0 && n === share ? '.primary' : ''}`, { 'data-put': String(n), onclick: () => put(n) }, h('span.private', null, `+${A.number(n)}`))), h('button', { onclick: () => A.sheets.item('goal', g) }, 'Other'))),
          card('pace', 'trendup', 'Pace', h('p', null, goalChip(p) || 'Just started'), goalChart(g, p) || meter(p.saved / g.target)),
          (g.deposits || []).length > 0 && card('deposits', 'receipt', 'What you’ve put in', list(g.deposits.map((d, k) => ({ d, k })).reverse().map(({ d, k }) => row({ lead: h('span.date-chip', null, h('b', null, String(Number(d.date.slice(8)))), MONTHS[Number(d.date.slice(5, 7)) - 1]),
            title: amount(d.amount, { plus: true, cls: 'in' }), sub: monthYear(d.date), end: h('button.round.small', { 'aria-label': `Remove ${money(d.amount)}`, onclick: () => drop(k) }, icon('x')) })))),
        ],
      };
    },

    // ── Your daily number ────────────────────────────────────
    daily() {
      state.period = null;
      const v = view(), s = state.settings, st = v.state;
      if (!st) return { head: [top('Your daily amount')], body: [empty('calc', 'I need your salary', 'Then I can work out what’s safe to spend each day.', h('button', { onclick: () => A.sheets.income() }, 'Add it'))] };
      const a = L.asides(s, v.start), before = st.charged - st.spentToday;
      const line = (name, n, onclick, cls) => h(onclick ? 'button.sum-row' : `div.sum-row${cls ? `.${cls}` : ''}`, { onclick }, h('span', null, name), n, onclick && icon('right'));
      const minus = (name, n, onclick) => n > 0 && line(name, amount(-n), onclick);
      return {
        head: [top('Your daily amount'), big('Safe to spend today', counting('today', Math.max(0, Math.floor(st.leftToday + 1e-6))), `${whole(Math.max(0, st.leftInPeriod))} for ${plural(st.daysLeft, 'day')}`)],
        body: [
          says('Here’s how I get to your number. Tap a line to look inside it.', 'calm'),
          dayCard(v),
          card('sum', 'calc', 'This pay period', h('div.sum', null,
            st.fromBalance ? [line('Your account, after what’s still due', amount(st.pot), () => A.open('account', 'debit')), h('p.sub', null, 'Your account holds less than your plan expects, so I use the account.')]
              : [line('Salary', amount(s.salary), () => A.sheets.income()), minus('Savings', s.savings || 0, () => A.open('savings')), minus('Debts & instalments', a.loans, () => A.open('debts')), minus('Subscriptions', a.subs, () => A.open('subs')),
                minus('Utilities & phone', a.bills, () => A.open('category', 'bills')), minus('Money home', a.family, () => A.open('category', 'family')), minus('Savings goals', a.goals, () => A.open('savings')), line('To spend', amount(st.pot), null, 'total')],
            minus('Spent before today', before, () => A.open('days')), line('Left this morning', amount(st.pot - before), null, 'total'))),
          card('today-sum', 'clock', 'Today', h('div.sum', null, line(`Split over ${plural(st.daysLeft, 'day')}`, amount(Math.floor(st.daily * 100) / 100)), minus('Spent today', st.spentToday, () => A.open('day', today())),
            line(st.leftToday < 0 ? 'Over today' : 'Left today', amount(Math.round(st.leftToday * 100) / 100), null, 'total'), st.tomorrow !== null && line('Tomorrow, if you stop now', amount(Math.max(0, Math.floor(st.tomorrow)))))),
          h('div.quick', null, h('button', { onclick: () => A.open('whatif', 'buy') }, icon('calc'), 'What if I buy…'), h('button', { onclick: () => A.open('days') }, icon('calendar'), 'Every day')),
        ],
      };
    },
    days() {
      const v = view(), past = v.history.filter(d => !d.future && (!v.firstEntry || d.date >= v.firstEntry)), over = past.filter(d => d.over), none = past.filter(d => d.spent <= 0.005);
      const week = weekdays(v, () => true), most = Math.max(1, ...past.map(d => d.spent)), judged = past.filter(d => d.allowance !== null);
      return {
        head: [top('Day by day'), periodNav(v), big('A day, on average', counting('per-day', Math.round(past.reduce((a, d) => a + d.spent, 0) / Math.max(1, past.length))), 'Bills and savings left out')],
        body: [
          says(!past.length ? null : !over.length && judged.length ? 'Not one day over. Look at you.' : week.node && week.share >= .25 ? `${DAYS[week.top]} are the expensive ones.` : over.length ? `${plural(over.length, 'day')} went over so far.` : null, over.length > 3 ? 'worried' : 'happy'),
          facts(['Within', `${judged.length - over.length} of ${judged.length}`], ['Over', String(over.length)], ['No-spend', String(none.length)]),
          week.node,
          card('each', 'calendar', 'Each day', past.length ? list([...past].reverse().map(d => row({ lead: h('span.date-chip', null, h('b', null, String(Number(d.date.slice(8)))), weekday(d.date)), title: amount(Math.max(0, Math.round(d.spent * 100) / 100)),
            sub: d.allowance === null ? null : h(`span.private${d.over ? '.worse' : ''}`, null, d.over ? `Over ${whole(d.allowance)}` : `Within ${whole(d.allowance)}`), end: icon(d.over ? 'alert' : d.spent <= 0.005 ? 'star' : 'check'),
            extra: h('span.meter', null, h(`span.meter-fill${d.over ? '.over' : ''}`, { style: { width: `${Math.max(0, d.spent) / most * 100}%` } })), onclick: () => A.open('day', d.date) }))) : h('p.sub', null, 'Nothing yet.')),
        ],
      };
    },
    day(date) {
      state.period = A.periodOf(date);
      const v = view(), d = v.history.find(x => x.date === date), mine = v.items.filter(t => t.date === date && ['expense', 'income', 'refund', 'review'].includes(t.kind));
      const due = L.upcoming(state.settings, date, 1), go = (n) => () => { state.page.id = L.addDays(date, n); A.render(); }, spent = d ? Math.max(0, d.spent) : 0;
      return {
        head: [top(longDay(date)), h('div.period-nav', null, h('button.round', { id: 'prev', 'aria-label': 'The day before', onclick: go(-1) }, icon('left')), h('span', null, shortDate(date)), h('button.round', { id: 'next', 'aria-label': 'The day after', onclick: go(1) }, icon('right'))),
          big(date > today() ? 'Due' : 'Spent', date > today() ? amount(due.reduce((a, u) => a + u.amount, 0)) : amount(sum(spentOnly(mine))), d && !d.future && d.allowance !== null ? `Your amount was ${whole(d.allowance)}` : null)],
        body: [
          d && !d.future && d.allowance > 0 && card('used', 'gauge', d.over ? 'Went over' : 'Within your amount', limitMeter(spent / d.allowance, null), h('p.sub.private', null, d.over ? `Over by ${wholeUp(spent - d.allowance)}` : `${whole(d.allowance - spent)} to spare`)),
          due.length > 0 && card('due', 'calendar', 'Due', list(due.map(u => row({ lead: dueMark(u), title: u.name, sub: 'Already set aside', end: amount(u.amount), onclick: () => A.open(u.kind === 'sub' ? 'sub' : 'debt', u.id) })))),
          mine.length || date <= today() ? txs('list', 'What happened', mine) : !due.length && empty('calendar', 'Nothing due', 'This day is all yours.'),
          date <= today() && h('button.wide', { id: 'add-here', onclick: () => A.sheets.entry(null, { date }) }, icon('plus'), 'Add a purchase on this day'),
        ],
      };
    },

    // ── Accounts and pay periods ─────────────────────────────
    account(kind) {
      const v = view(), s = state.settings, b = L.balances(v.all, s)[kind], card_ = kind === 'card';
      const update = h('button.wide', { id: 'edit-money', onclick: () => A.sheets.money() }, icon('refresh'), 'Correct the balance');
      const name = card_ ? 'Credit card' : 'Debit account';
      if (!b) return { head: [top(name)], body: [empty(card_ ? 'card' : 'bank', 'No balance yet', card_ ? 'Tell me what you owe now, once. After that your bank texts keep it right.' : 'It fills itself in from your next bank text, or tell me what it says now.', h('button', { onclick: () => A.sheets.money() }, 'Add it'))] };
      const base = b.base, since = base ? base.at : '';
      const moved = v.all.filter(t => t.at > since && !t.parsed.copy && t.value !== null && (t.account === kind || t.account === 'cardpay') && t.kind !== 'review' && (t.kind !== 'ignored' || t.account === 'cardpay'));
      const out = sum(moved.filter(t => t.kind === 'expense' && t.account === kind)), back = sum(moved.filter(t => ['income', 'refund'].includes(t.kind) && t.account === kind));
      const bill = (s.debts || []).find(d => d.id === 'card-bill'), here = v.items.filter(t => t.account === kind && t.kind === 'expense' && t.value !== null);
      const top5 = T.shops(here).slice(0, 5), st = card_ ? T.statement(v.all) : null, split = card_ ? L.cardBill(v.all, s, today()) : null, whole = card_ && L.unsplit(v.all, s, today());
      const fresh = b.exact ? `From your bank’s text, ${A.ago(b.at)}` : b.read ? `Your bank’s last text, ${A.ago(b.at)}, plus what came after` : `Estimated from ${midway(b.date)}`;
      const now = Math.round(b.value * 100) / 100, line = (text, n, cls = '') => h(`div.sum-row${cls}`, null, h('span', null, text), amount(n));
      const other = base ? Math.round((now - base.balance - (card_ ? out - back : back - out)) * 100) / 100 : 0;
      return {
        head: [top(name, disc(card_ ? 'card' : 'bank', card_ ? 15 : 225)), split ? big(`Next bill, ${shortDate(split.on)}`, counting('bill-card', Math.round(split.bill)), `${money(split.total)} owed in all, with instalments`) : big(card_ ? 'Owed now' : 'In the account now', counting(`bal-${kind}`, Math.round(b.value)), fresh)],
        body: [
          says(split ? `You don’t pay it all at once. ${money(split.plans)} is instalments that come a month at a time.` : whole ? 'This looks like it includes instalments you haven’t been billed for yet. Tap “Correct the balance” to split them out.' : card_ ? (bill && bill.next >= today() ? `${money(bill.amount)} leaves on ${shortDate(bill.next)}. It’s in your plan.` : null) : b.value < 0 ? 'That can’t be right. Check the balance in your bank app.' : null, b.value < 0 && !card_ ? 'worried' : 'calm'),
          split && card('next', 'calendar', 'Your next bill', h('div.sum', null, line('Bought since the last bill', split.bought), split.monthly.map(x => line(x.name, x.amount)), line(`Due ${shortDate(split.on)}`, split.bill, '.total')),
            h('p.sub', null, 'So far. New card purchases are added as you make them.')),
          split && card('all-owed', 'layers', 'Everything you owe', h('div.sum', null, line('Purchases', split.bought), line('Instalments not billed yet', split.plans), line('In all', split.total, '.total')),
            split.interest >= 1 && h('p.sub', null, `Paying the instalments month by month adds ${money(split.interest)} in interest from here.`),
            h('button.wide', { id: 'see-plans', onclick: () => A.open('debts', 'card') }, icon('layers'), 'See the instalments')),
          st && card('statement', 'receipt', 'Last statement', h('div.sum', null, line(shortDate(st.date), st.total)),
            h(`p.sub${st.paid ? '.better' : ''}`, null, st.paid ? `Paid in full on ${shortDate(st.paid)}.` : st.due ? `Due by ${shortDate(st.due)}. No payment seen yet.` : 'No payment seen yet.')),
          card('moves', 'refresh', split ? 'Purchases, step by step' : 'How it got here', base ? h('div.sum', null, line(`${split ? 'Not billed yet' : 'You said'}, ${shortDate(base.date)}`, base.balance), line(card_ ? 'Bought since' : 'Spent since', card_ ? out : -out),
            back > 0 && line(card_ ? 'Refunded' : 'Came in', card_ ? -back : back), Math.abs(other) >= 0.01 && line(card_ ? 'Payments, fees and other changes' : 'Card payments and other changes', other), line(b.exact ? 'Now' : 'Now, about', now, '.total'))
            : h('p', null, 'Each debit card text says what’s left, so this follows your bank exactly.'), split && h('p.sub', null, `${fresh}.`), update),
          top5.length > 0 && card('where', 'star', 'Where it went this period', list(top5.map(x => row({ lead: mark(x.name, x.category), title: calm(x.name), sub: plural(x.count, 'purchase'), end: amount(x.total), onclick: () => A.open('shop', x.key) })))),
          txs('list', 'What changed it', moved),
        ],
      };
    },
    periods() {
      const v = view(), now = A.periodOf(today()), starts = [...new Set(v.all.map(t => A.periodOf(t.date)))].sort().reverse();
      const rows = starts.map(p => { const mine = v.all.filter(t => A.periodOf(t.date) === p); return { p, n: sum(spentOnly(mine)), r: p < now ? T.recap(mine, state.settings, p) : null }; }).filter(x => x.n > 0);
      const done = rows.filter(x => x.p < now), avg = done.length ? done.reduce((a, x) => a + x.n, 0) / done.length : 0, most = Math.max(1, ...rows.map(x => x.n));
      const best = [...done].sort((a, b) => a.n - b.n)[0], worst = [...done].sort((a, b) => b.n - a.n)[0];
      return {
        head: [top('Pay periods'), big('Typical', counting('typical', Math.round(avg)), done.length ? `Average of ${plural(done.length, 'finished period')}` : 'Your first one isn’t finished yet')],
        body: [
          done.length > 1 && says(`Your lightest was ${periodName(best.p)}. Your heaviest was ${periodName(worst.p)}, ${whole(worst.n - best.n)} more.`, 'calm'),
          card('all', 'chart', 'Every period', list(rows.map(({ p, n, r }) => row({ title: periodName(p), sub: p === now ? 'So far' : r && r.left !== null ? h(`span.private${r.left < 0 ? '.worse' : ''}`, null, r.left < 0 ? `Over by ${wholeUp(-r.left)}` : `${whole(r.left)} left over`) : null,
            end: amount(Math.round(n)), extra: meter(n / most), onclick: () => A.show('insights', { period: p }) })))),
        ],
      };
    },
    biggest() {
      const v = view(), mine = spentOnly(v.items).sort((a, b) => b.value - a.value), total = sum(mine), five = sum(mine.slice(0, 5));
      return { head: [top('Biggest purchases'), periodNav(v), big('The biggest', amount(mine.length ? mine[0].value : 0))],
        body: [mine.length >= 8 && says(`Your top 5 make up ${Math.round(five / total * 100)}% of everything you spent.`, five / total > .6 ? 'worried' : 'calm'), txs('list', 'Largest first', mine, 15)] };
    },
    unlogged() {
      const v = view(), f = T.flow(v.items, state.settings, v.start).lines.find(x => x.id === 'unlogged');
      return { head: [top('Spent, not logged'), big('Unaccounted for', amount(f ? Math.round(f.value) : 0))],
        body: [says('This had already left your account when you told me your balance, so I don’t know what it went on.', 'calm'),
          card('fix', 'paste', 'Fill in the gap', h('p', null, `Paste the bank texts you’ve had since ${shortDate(v.start)}, or add the big ones by hand. This shrinks as you do.`),
            h('div.pair', null, h('button.primary', { onclick: () => A.sheets.paste() }, 'Paste texts'), h('button', { onclick: () => A.sheets.entry(null) }, 'Add one'))),
          card('redo', 'refresh', 'Balance wrong?', h('button.wide', { onclick: () => A.sheets.money() }, 'Correct it'))] };
    },
  };

  const debtMark = (d) => logo(`${d.match || ''} ${d.name}`, d.type === 'cardbill' ? disc('card', 15) : badge(category('loans')));
  const editable = (c) => (state.settings.cats || []).some(x => x.id === c.id) && editButton(() => A.sheets.ownCategory((state.settings.cats || []).find(x => x.id === c.id)));

  // ── Things you can do from a page ──────────────────────────
  function refile(key, name, from) {
    const picker = A.sheets.categoryPicker(from, () => {});
    A.sheet({ id: 'refile', title: `Move ${name}`, submit: 'Move', body: [h('p.sub', null, 'Past and future purchases here move too, except any you filed yourself.'), picker.box],
      async onSubmit() { await A.save({ rules: Object.assign({}, state.settings.rules, { [key]: picker.value() }) }); toast(`Moved to ${category(picker.value()).name}`); } });
  }
  function payOff(d) {
    const x = L.debtStatus(d, today());
    A.sheet({ id: 'pay-off', title: 'All paid off?', submit: 'Yes, it’s gone', body: [h('p.private', null, `This clears the last ${plural(x.left, 'payment')} of ${d.name}, ${money(x.remaining)}, and gives you that money back in your plan.`),
      h('p.sub', null, 'If the payoff came out of this period’s money, add it as a purchase too.')],
    async onSubmit() {
      const before = state.settings.debts;
      await A.save({ debts: before.map(y => y.id === d.id ? T.settle(y, today(), state.settings.payday) : y) });
      setTimeout(() => toast('Cleared', { label: 'Undo', run: () => save({ debts: before }) }), 0);
    } });
  }
  function cancelSub(x) {
    const before = state.settings.subs;
    save({ subs: before.filter(y => y.id !== x.id) }, () => toast(`${x.name} removed`, { label: 'Undo', run: () => save({ subs: before }) }));
  }

  A.pages = PAGES;
  A.screens.page = () => (PAGES[state.page.name] ? PAGES[state.page.name](state.page.id) : null);
})(window.App);
