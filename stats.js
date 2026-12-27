// ═══════════════════════════════════════════════════════════════
// What the numbers say: day-by-day history, streak, pace, top shops,
// repeating charges. Pure functions, no DOM.
// items: [{ date, kind, value, category, merchant }] in the home currency.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan.js'), require('./parser.js'));
  else root.SpendStats = factory(root.SpendPlan, root.SpendParser);
})(typeof self !== 'undefined' ? self : this, function (L, P) {
  'use strict';

  const dayNumber = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;
  const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);

  // Every day of the period: what it cost and what it was allowed to cost.
  // Spending covered by reserved money (a loan payment, say) is not in it.
  function days(items, settings, start, today) {
    const reserved = L.asides(settings, start);
    const pot = L.potFor(items, settings, start);
    // Days before a binding balance check can't be judged.
    const since = L.fromBalance(items, settings, start) ? settings.calib.date : start;
    const length = daysBetween(start, L.shiftPeriod(start, 1));
    const list = [];
    let before = 0;
    for (let i = 0; i < length; i++) {
      const date = L.addDays(start, i);
      const total = L.charge(items.filter(t => t.date <= date), reserved).total;
      const spent = total - before;
      const allowance = pot === null || date < since ? null : Math.max(0, (pot - before) / (length - i));
      const future = date > today;
      list.push({ date, spent, total, allowance, future, over: !future && allowance !== null && spent > allowance + 0.005 });
      before = total;
    }
    return list;
  }

  // Finished days in a row, up to yesterday, that stayed inside their allowance.
  // Days before your first entry don't count: nothing was being tracked.
  function streak(history, today, firstEntry) {
    if (!firstEntry) return 0;
    let n = 0;
    for (const d of history.filter(d => d.date < today && d.date >= firstEntry).reverse()) {
      if (d.allowance === null || d.over) break;
      n++;
    }
    return n;
  }

  // Where the period ends up at the average so far. Null until day 4: one big
  // shop on day one says nothing about the month.
  function pace(history, pot, today) {
    const first = history.findIndex(d => d.allowance !== null);
    if (pot === null || pot <= 0 || first < 0) return null;
    const past = history.slice(first).filter(d => d.date <= today);
    if (past.length < 4) return null;
    const base = first ? history[first - 1].total : 0;
    const perDay = (past[past.length - 1].total - base) / past.length;
    const days = history.length - first;
    const projected = base + perDay * days;
    const lasts = perDay > 0 ? Math.floor((pot - base) / perDay) : Infinity;
    return { perDay, projected, left: pot - projected, runsOut: lasts < days ? history[first + lasts].date : null };
  }

  function shops(items) {
    const by = new Map();
    for (const t of items) {
      const key = P.merchantKey(t.merchant);
      if (t.kind !== 'expense' || t.value === null || !key) continue;
      const s = by.get(key) || { key, name: t.merchant, category: t.category, total: 0, count: 0 };
      s.total += t.value; s.count++;
      by.set(key, s);
    }
    return [...by.values()].sort((a, b) => b.total - a.total);
  }

  // Shops charging about the same about monthly, that aren't in your plan yet.
  function repeating(items, settings) {
    const by = new Map();
    for (const t of items) {
      const key = P.merchantKey(t.merchant);
      if (t.kind !== 'expense' || !(t.value > 0) || !key || t.category === 'fees') continue;
      by.set(key, [...(by.get(key) || []), t]);
    }
    const dismissed = new Set(settings.notSubs || []);
    const found = [];
    for (const [key, list] of by) {
      if (list.length < 2 || dismissed.has(key)) continue;
      list.sort((a, b) => a.date.localeCompare(b.date));
      const steady = list.slice(1).every((t, i) => {
        const gap = daysBetween(list[i].date, t.date);
        return gap >= 26 && gap <= 35 && Math.abs(t.value - list[i].value) <= list[i].value * 0.1;
      });
      const last = list[list.length - 1];
      if (!steady || L.matchCommitment(settings, last.merchant, last.value)) continue;
      found.push({ key, name: last.merchant, amount: last.value, last: last.date, count: list.length });
    }
    return found;
  }

  // One purchase can be reported more than once. Marks the extra copy as not
  // counted, unless you chose its type yourself. Changes the items it is given.
  function tidy(items, settings) {
    const done = new Set(), no = new Set((settings || {}).dismissed || []);
    const text = (t) => t.row.raw_text || '';
    const mine = (t) => ((t.row.edits || {}).kind !== undefined);
    const live = (t) => t.kind === 'expense' && t.value !== null && !done.has(t);
    const drop = (t, reason) => { done.add(t); t.kind = 'ignored'; t.parsed = Object.assign({}, t.parsed, { reason }); };
    // A split purchase, and the bank text for its first payment.
    for (const p of items.filter(t => t.split && live(t))) {
      const twin = items.find(t => !t.split && live(t) && !mine(t) && text(t).toLowerCase().includes(p.split.by)
        && Math.abs(t.value - p.value) <= Math.max(1, p.value * 0.05) && Math.abs(daysBetween(p.date, t.date)) <= 3);
      if (twin) drop(twin, 'First payment, already counted');
    }
    // The same tap seen by Apple Pay and by the bank.
    for (const w of items.filter(t => t.parsed.wallet && live(t))) {
      const twin = items.find(t => text(t) && !t.parsed.wallet && live(t) && t.value === w.value
        && Math.abs(Date.parse(t.at) - Date.parse(w.at)) <= 30 * 6e4);
      if (!twin) continue;
      const touched = (t) => Object.keys(t.row.edits || {}).length > 0;
      if (touched(w) && !touched(twin)) { drop(twin, 'Same purchase as Apple Pay'); done.add(w); }
      else { drop(w, 'Same purchase as the bank text'); done.add(twin); }
    }
    // Typed in by you, then texted by your bank: the same amount within a day, at
    // the same shop or with no shop given. The text stays, with your category and note.
    for (const m of items.filter(t => !text(t) && !t.split && live(t) && !mine(t))) {
      const key = P.merchantKey(m.merchant);
      const twin = items.find(t => {
        if (!text(t) || !live(t) || mine(t) || t.amount !== m.amount || t.currency !== m.currency || Math.abs(daysBetween(m.date, t.date)) > 1) return false;
        const other = P.merchantKey(t.merchant);
        return !no.has([m.row.id, t.row.id].sort().join('+')) && (!key || !other || key === other || (key.length > 3 && other.includes(key)) || (other.length > 3 && key.includes(other)));
      });
      if (!twin) continue;
      const had = m.row.edits || {}, has = twin.row.edits || {};
      if (had.category && !has.category) twin.category = m.category;
      if (had.note && !has.note) twin.note = m.note;
      if (!twin.merchant) twin.merchant = m.merchant;
      drop(m, 'Same purchase as the bank text'); done.add(twin);
      m.parsed.pair = [m.row.id, twin.row.id].sort().join('+');   // to say they're really two
    }
    return items;
  }

  // Looks like one purchase counted twice: typed in and texted, or the same shop
  // charging the same amount twice in a day. You decide; `drop` is the one to leave out.
  function doubles(items, settings, today) {
    const no = new Set(settings.dismissed || []), used = new Set(), found = [];
    const recent = items.filter(t => t.kind === 'expense' && t.value >= 5 && daysBetween(t.date, today) <= 14);
    recent.forEach((a, i) => recent.slice(i + 1).forEach((b) => {
      if (used.has(a) || used.has(b) || a.amount !== b.amount || a.currency !== b.currency) return;
      const texts = [a, b].filter(t => t.row.raw_text);
      const same = texts.length === 2 ? a.date === b.date && P.merchantKey(a.merchant) && P.merchantKey(a.merchant) === P.merchantKey(b.merchant)
        : texts.length === 1 && Math.abs(daysBetween(a.date, b.date)) <= 1;
      const key = [a.row.id, b.row.id].sort().join('+');
      if (!same || no.has(key)) return;
      used.add(a); used.add(b);
      const later = a.at > b.at ? a : b;
      const out = texts.length === 2 ? later : [a, b].find(t => t.split ? false : !t.row.raw_text) || texts[0];
      found.push({ key, drop: out, keep: out === a ? b : a, typed: texts.length === 1 });
    }));
    return found;
  }

  // A subscription that charged more than your plan says.
  function rises(items, settings, today) {
    const no = new Set(settings.dismissed || []);
    return (settings.subs || []).filter(s => !s.varies).map(sub => {
      const t = items.filter(x => x.kind === 'expense' && x.value > sub.amount * 1.05 && x.value <= sub.amount * 1.6
        && daysBetween(x.date, today) <= 35 && L.names(sub, `${x.merchant} ${x.row.raw_text || ''}`)
        && !L.matchCommitment(settings, `${x.merchant} ${x.row.raw_text || ''}`, x.value)).sort((a, b) => b.date.localeCompare(a.date))[0];
      return t && { key: `${sub.id}:${t.value}`, sub, now: t.value };
    }).filter(r => r && !no.has(r.key));
  }

  // How a finished pay period went. items: that period's. Null if there is too little to say.
  function recap(items, settings, start) {
    const spent = items.filter(t => t.kind === 'expense' && t.value !== null);
    if (spent.length < 5) return null;
    const list = days(items, settings, start, L.addDays(L.shiftPeriod(start, 1), -1));
    const pot = L.potFor(items, settings, start);
    const by = {};
    // Loans and bills are always big. What you chose to spend on says more.
    const fixed = new Set(L.FIXED.map(([id]) => id));
    const chosen = spent.filter(t => !fixed.has(t.category));
    for (const t of chosen.length ? chosen : spent) by[t.category] = (by[t.category] || 0) + t.value;
    const [category, amount] = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    return { spent: spent.reduce((a, t) => a + t.value, 0), left: pot > 0 ? pot - list[list.length - 1].total : null,
      top: { category, amount }, days: list.filter(d => d.allowance !== null).length, inside: list.filter(d => d.allowance !== null && !d.over).length };
  }

  // A pay period told as a story: the facts behind each slide. Works on one
  // that's still running too. Null if there is too little to tell.
  function story(all, settings, start, today) {
    const end = L.shiftPeriod(start, 1), running = today < end;
    const mine = items(start, end), spent = mine.filter(t => t.kind === 'expense' && t.value !== null);
    function items(from, to) { return all.filter(t => t.date >= from && t.date < to); }
    if (spent.length < 5) return null;
    const add = (list) => list.reduce((a, t) => a + t.value, 0), fixed = new Set(L.FIXED.map(([id]) => id));
    const lastDay = running ? today : L.addDays(end, -1), list = days(mine, settings, start, lastDay).filter(d => !d.future);
    const chosen = spent.filter(t => !fixed.has(t.category)), pool = chosen.length ? chosen : spent, by = {};
    for (const t of pool) by[t.category] = (by[t.category] || 0) + t.value;
    const cats = Object.entries(by).map(([category, value]) => ({ category, value, share: value / add(pool) })).sort((a, b) => b.value - a.value);
    // Compared with the period before, up to the same day if this one is running.
    const prev = L.shiftPeriod(start, -1), cutoff = running ? L.addDays(prev, daysBetween(start, today) + 1) : start;
    const earlier = items(prev, cutoff).filter(t => t.kind === 'expense' && t.value !== null);
    const visits = shops(pool).sort((a, b) => b.count - a.count || b.total - a.total)[0];
    const pot = L.potFor(mine, settings, start), judged = list.filter(d => d.allowance !== null), since = all.length ? all.reduce((a, t) => t.date < a ? t.date : a, all[0].date) : start;
    let run = 0, best = 0;
    for (const d of judged) best = Math.max(best, run = d.over ? 0 : run + 1);
    const change = earlier.length >= 5 ? cats.concat(Object.keys(sumBy(earlier)).filter(id => !by[id] && !fixed.has(id)).map(category => ({ category, value: 0 })))
      .map(c => ({ category: c.category, diff: c.value - (sumBy(earlier)[c.category] || 0) })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0] : null;
    function sumBy(rows) { const o = {}; for (const t of rows) o[t.category] = (o[t.category] || 0) + t.value; return o; }
    return { start, end, running, spent: add(spent), count: spent.length, before: earlier.length >= 5 ? add(earlier) : null, cats,
      shop: visits && visits.count > 1 ? visits : null, biggest: pool.reduce((a, t) => t.value > a.value ? t : a),
      days: list.map(d => ({ date: d.date, over: d.over, spent: d.spent, judged: d.allowance !== null })), inside: judged.filter(d => !d.over).length, judged: judged.length, best,
      none: list.filter(d => d.spent <= 0.005 && d.date >= since).length, change: change && Math.abs(change.diff) >= 20 ? change : null, left: pot > 0 ? pot - list[list.length - 1].total : null };
  }

  // Your salary, split into where it goes. The lines always add up to `total`.
  // Reserved money counts in full, paid yet or not, so what's left matches Home.
  function flow(items, settings, start, most = 9) {
    const reserved = L.asides(settings, start), fixed = L.FIXED.map(([id]) => id);
    const salary = settings.salary || 0, net = {};
    for (const t of items) {
      const sign = t.kind === 'expense' ? 1 : t.kind === 'refund' ? -1 : 0;
      if (sign && t.value !== null) net[t.category] = (net[t.category] || 0) + sign * t.value;
    }
    const add = (list) => list.reduce((a, x) => a + x.value, 0);
    const lines = [{ id: 'savings', value: salary ? (settings.savings || 0) + reserved.goals : 0 },
      ...fixed.map(id => ({ id, category: id, value: Math.max(reserved[id], net[id] || 0) }))].filter(x => x.value > 0.005);
    const chosen = Object.entries(net).filter(([id, value]) => !fixed.includes(id) && value > 0.005)
      .map(([id, value]) => ({ id, category: id, value })).sort((a, b) => b.value - a.value);
    const room = Math.max(2, most - 2 - lines.length);
    lines.push(...(chosen.length > room ? [...chosen.slice(0, room - 1), { id: 'rest', value: add(chosen.slice(room - 1)) }] : chosen));
    const used = add(lines);
    if (!salary) return { salary, total: used, over: 0, lines };
    // Your account held less than the plan: that money went before you logged it.
    const unlogged = Math.min(Math.max(0, salary - used), Math.max(0, L.pot(settings, start) - L.potFor(items, settings, start)));
    if (unlogged > 0.5) lines.push({ id: 'unlogged', value: unlogged });
    const left = salary - add(lines);
    if (left > 0.005) lines.push({ id: 'left', value: left });
    return { salary, total: Math.max(salary, used), over: Math.max(0, used - salary), lines };
  }

  // Will this goal make its date at the rate you've really been saving?
  // status: 'done', 'missed' (date gone), 'new' (nothing to judge yet), 'ok', 'risk'
  function goalPace(goal, date, payday) {
    const start = L.periodStart(date, payday);
    const deposits = [...(goal.deposits || [])].sort((a, b) => a.date.localeCompare(b.date));
    const first = goal.since || (deposits[0] && deposits[0].date < start ? deposits[0].date : start);
    const since = L.periodStart(first < date ? first : date, payday);
    const began = goal.saved || 0, saved = L.goalSaved(goal);
    let sum = began;
    const steps = [{ date: since, saved: began }, ...deposits.map(d => ({ date: d.date, saved: sum += d.amount }))];
    const out = { saved, since, steps, end: null };
    if (saved >= goal.target) return Object.assign(out, { status: 'done' });
    if (goal.by < date) return Object.assign(out, { status: 'missed' });
    let finished = 0;
    while (L.shiftPeriod(since, finished + 1) <= start) finished++;
    const here = deposits.some(d => d.date >= start);
    if (!finished && !here) return Object.assign(out, { status: 'new' });
    const rate = (saved - began) / (finished + (here ? 1 : 0));
    if (rate <= 0) return Object.assign(out, { status: 'risk' });
    const more = Math.ceil((goal.target - saved) / rate - 1e-6);
    // Past 50 years it isn't a date worth showing.
    const end = more > 600 ? null : L.shiftPeriod(start, more - (here ? 0 : 1));
    return Object.assign(out, { end, status: end && end <= goal.by ? 'ok' : 'risk' });
  }

  // What you'll still owe at the end of each pay period, down to zero.
  function debtLine(debts, date, payday) {
    const due = (debts || []).flatMap(d => L.occurrences(Object.assign({ every: 'month' }, d), date, '9999-12-31').map(on => ({ on, amount: d.amount })))
      .sort((a, b) => a.on.localeCompare(b.on));
    let left = due.reduce((a, d) => a + d.amount, 0), i = 0;
    const points = [{ date, left }];
    for (let k = 1; i < due.length; k++) {
      const end = L.shiftPeriod(L.periodStart(date, payday), k);
      while (i < due.length && due[i].on < end) left -= due[i++].amount;
      points.push(i < due.length ? { date: L.addDays(end, -1), left } : { date: due[i - 1].on, left: 0 });
    }
    return points;
  }

  // How far through its payments a debt is.
  function progress(debt, today) {
    const total = L.occurrences(debt, debt.next, '9999-12-31').length;
    return { total, paid: total - L.debtStatus(debt, today).left };
  }
  // The debt, paid off today. Payments already made stay on record; if there were
  // none, one is left just before this pay period, so nothing more is set aside.
  function settle(debt, today, payday) {
    const { paid } = progress(debt, today);
    return Object.assign({}, debt, paid ? { count: paid } : { count: 1, every: 'month', next: L.addDays(L.periodStart(today, payday), -1) });
  }
  // The real charges behind a subscription, newest first, at any price near it.
  function charges(items, sub) {
    const list = items.filter(t => t.kind === 'expense' && t.value > 0 && L.names(sub, `${t.merchant} ${t.row.raw_text || ''}`)
      && t.value >= sub.amount * 0.5 && t.value <= sub.amount * 1.6).sort((a, b) => b.date.localeCompare(a.date));
    return { list, last: list.length ? list[0].date : null, total: list.reduce((a, t) => a + t.value, 0) };
  }

  return { progress, settle, charges, daysBetween, days, streak, pace, shops, repeating, tidy, doubles, rises, recap, story, flow, goalPace, debtLine };
});
