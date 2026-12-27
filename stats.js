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

  return { daysBetween, days, streak, pace, shops, repeating };
});
