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
      if (t.kind !== 'expense' || !(t.value > 0) || !key) continue;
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
  function tidy(items) {
    const done = new Set();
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

  return { daysBetween, days, streak, pace, shops, repeating, tidy, doubles, rises, recap };
});
