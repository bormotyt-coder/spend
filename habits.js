// ═══════════════════════════════════════════════════════════════
// Three habits, worked out without touching the screen:
//   • Was it worth it?   what you think of a purchase a few days later
//   • Sleep on it        things you want, frozen until you've cooled off
//   • Road to payday     what your debit account will hold, day by day
// Pure functions, no DOM and no storage.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan.js'), require('./stats.js'), require('./parser.js'));
  else root.SpendHabits = factory(root.SpendPlan, root.SpendStats, root.SpendParser);
})(typeof self !== 'undefined' ? self : this, function (L, T, P) {
  'use strict';
  const round = (n) => Math.round(n * 100) / 100 + 0;
  const FIXED = L.FIXED.map(([id]) => id);

  // ── Was it worth it? ───────────────────────────────────────
  // Only things you chose to buy: nobody needs asking about rent or medicine.
  const NOT_ASKED = [...FIXED, 'home', 'fees', 'cash', 'transfer', 'health'];
  const chosen = (t) => t.kind === 'expense' && t.value !== null && t.value > 0 && !t.commit && !NOT_ASKED.includes(t.category);
  // Waiting for an answer: the last 30 days, newest first.
  const unasked = (items, today) => items.filter((t) => chosen(t) && typeof t.worth !== 'boolean' && t.date <= today && T.daysBetween(t.date, today) <= 30);

  function verdict(items) {
    const judged = items.filter((t) => t.kind === 'expense' && t.value !== null && typeof t.worth === 'boolean'), yes = judged.filter((t) => t.worth), no = judged.filter((t) => !t.worth);
    const add = (list) => round(list.reduce((a, t) => a + t.value, 0));
    const by = (list, key) => {
      const out = new Map();
      for (const t of list) { const k = key(t); if (!k) continue; const x = out.get(k) || { key: k, name: t.merchant, category: t.category, total: 0, count: 0 }; x.total = round(x.total + t.value); x.count++; out.set(k, x); }
      return [...out.values()].sort((a, b) => b.total - a.total);
    };
    return { count: judged.length, yes: { count: yes.length, total: add(yes) }, no: { count: no.length, total: add(no), shops: by(no, (t) => P.merchantKey(t.merchant)), categories: by(no, (t) => t.category), list: no } };
  }
  // Your own track record with a shop, once there's enough of one to say something.
  function regrets(items, merchant) {
    const key = P.merchantKey(merchant);
    if (!key) return null;
    const mine = items.filter((t) => typeof t.worth === 'boolean' && P.merchantKey(t.merchant) === key).slice(0, 10), no = mine.filter((t) => !t.worth).length;
    return no >= 2 && no * 2 >= mine.length ? { no, of: mine.length } : null;
  }

  // ── Sleep on it ────────────────────────────────────────────
  // wish: { id, name, amount, on, until, state: 'waiting' | 'bought' | 'skipped', done }
  const waiting = (settings) => (settings.wishes || []).filter((w) => w.state === 'waiting').sort((a, b) => a.until.localeCompare(b.until));
  const ready = (settings, today) => waiting(settings).filter((w) => w.until <= today);
  const kept = (settings) => round((settings.wishes || []).filter((w) => w.state === 'skipped').reduce((a, w) => a + w.amount, 0));
  // A price in days of work, from a take-home salary and a five-day week.
  const workdays = (amount, salary) => salary > 0 && amount > 0 ? amount / (salary * 12 / 260) : null;

  // ── Road to payday ─────────────────────────────────────────
  // mode: 'plan'   you spend your daily amount
  //       'usual'  you spend what you have been, on average, over the last four weeks
  //       'none'   you buy nothing
  // Card purchases don't leave the account until the bill does, so they wait for it.
  const flexible = (t) => (t.kind === 'expense' || t.kind === 'refund') && t.value !== null && !t.commit && !FIXED.includes(t.category);
  const signed = (t) => t.kind === 'refund' ? -t.value : t.value;
  function road(items, settings, today, mode = 'plan', after = 7) {
    const now = L.balances(items, settings);
    if (!now.debit) return null;
    const start = L.periodStart(today, settings.payday), payday = L.shiftPeriod(start, 1), end = L.addDays(payday, after);
    const mine = items.filter((t) => t.date >= start && t.date < payday), st = L.today(mine, settings, today), nextPot = L.pot(settings, payday);
    const recent = (n) => items.filter((t) => flexible(t) && t.date <= today && T.daysBetween(t.date, today) < n);
    const first = items.reduce((a, t) => t.date < a ? t.date : a, today), span = Math.max(1, Math.min(28, T.daysBetween(first, today) + 1));
    const usual = Math.max(0, recent(28).reduce((a, t) => a + signed(t), 0) / span);
    const sixty = recent(60).filter((t) => t.kind === 'expense'), all = sixty.reduce((a, t) => a + t.value, 0);
    const onCard = all ? sixty.filter((t) => t.account === 'card').reduce((a, t) => a + t.value, 0) / all : settings.defaultAccount === 'card' ? 1 : 0;
    const daily = (date) => mode === 'none' ? 0 : mode === 'usual' || !st || (date >= payday && nextPot === null) ? usual
      : Math.max(0, date === today ? st.leftToday : date < payday ? (st.leftInPeriod - Math.max(0, st.leftToday)) / (st.daysLeft - 1) : nextPot / T.daysBetween(payday, L.shiftPeriod(payday, 1)));

    // Utilities and money home have no fixed date, so what's left of them goes a little each day.
    const fixed = settings.fixed || {}, days = T.daysBetween(today, payday), next = T.daysBetween(payday, L.shiftPeriod(payday, 1));
    const spent = (id) => mine.filter((t) => t.category === id && t.value !== null && (t.kind === 'expense' || t.kind === 'refund')).reduce((a, t) => a + signed(t), 0);
    const drip = (date) => ['bills', 'family'].reduce((a, id) => a + (date < payday ? Math.max(0, (fixed[id] || 0) - spent(id)) / days : (fixed[id] || 0) / next), 0);

    // What has a date. Anything already seen going out this period is done.
    const events = [], put = (date, kind, id, name, amount) => { if (amount && date >= today && date < end) events.push({ date, kind, id, name, amount: round(amount) }); };
    const gone = (x, date) => date < payday && T.seen(items, x, start, payday);
    for (const d of settings.debts || []) {
      if (d.type === 'cardbill' || d.type === 'card') continue;           // both are in the card bill
      for (const date of L.occurrences(d, today, end)) if (!gone(d, date)) put(date, 'debt', d.id, d.name, -d.amount);
    }
    const bill = L.cardBill(items, settings, today), old = (settings.debts || []).find((d) => d.type === 'cardbill' && d.next >= today);
    const due = bill ? { on: bill.on, amount: bill.bill } : old ? { on: old.next, amount: old.amount } : now.card && now.card.value > 0 ? { on: L.nextDay(settings.cardDay || 21, today), amount: now.card.value } : null;
    let owed = due ? due.amount : 0;
    for (const x of settings.subs || []) {
      const last = items.find((t) => t.kind === 'expense' && t.commit && t.commit.ids.includes(x.id)), card = (last ? last.account : settings.defaultAccount) === 'card';
      for (const date of L.occurrences(x, today, end)) {
        if (gone(x, date)) continue;
        if (!card) put(date, 'sub', x.id, x.name, -x.amount); else if (due && date < due.on) owed += x.amount;
      }
    }
    if (settings.salary) put(payday, 'salary', null, 'Salary', settings.salary);
    put(payday, 'savings', null, 'Savings', -((settings.savings || 0) + L.asides(settings, payday).goals));

    const out = [];
    let balance = now.debit.value;
    for (let date = today; date < end; date = L.addDays(date, 1)) {
      const spend = daily(date);
      if (due && date === due.on) put(date, 'card', 'card', 'Card bill', -owed);
      const here = events.filter((e) => e.date === date).sort((a, b) => b.amount - a.amount);
      for (const e of here) { balance += e.amount; e.after = round(balance); }
      balance -= drip(date) + spend * (1 - onCard);
      if (due && date < due.on) owed += spend * onCard;
      out.push({ date, balance: round(balance), events: here });
    }
    const low = out.reduce((a, d) => d.balance < a.balance ? d : a), under = out.find((d) => d.balance < 0) || null;
    return { from: round(now.debit.value), payday, days: out, low: { date: low.date, balance: low.balance }, under: under && under.date, eve: days > 0 ? out[days - 1].balance : null, end: out[out.length - 1].balance, usual: round(usual), onCard };
  }

  return { chosen, unasked, verdict, regrets, waiting, ready, kept, workdays, road };
});
