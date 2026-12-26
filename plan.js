// ═══════════════════════════════════════════════════════════════
// Pay periods and the daily safe-to-spend. Pure functions, no DOM.
// Dates are 'YYYY-MM-DD' strings. Payday is 1–28.
//
// pot   = salary − savings − debt payments, subscriptions, bills and goal
//         savings that fall in the period
// daily = (pot − spent before today) ÷ days left, today included,
//         so anything unspent spreads over the rest of the period.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SpendPlan = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [category id, label]. Charges up to the amount set aside don't touch the daily number.
  const FIXED = [
    ['loans', 'Debts & instalments'],
    ['bills', 'Utilities & phone'],
    ['subs', 'Subscriptions'],
    ['family', 'Money home'],
  ];

  const DAY = 864e5;
  const parts = (s) => s.split('-').map(Number);
  const dayNumber = (s) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / DAY; };
  const iso = (y, monthIndex, d) => new Date(Date.UTC(y, monthIndex, d)).toISOString().slice(0, 10);

  function periodStart(date, payday) {
    const [y, m, d] = parts(date);
    return iso(y, d >= payday ? m - 1 : m - 2, payday);
  }
  function shiftPeriod(start, n) {
    const [y, m, d] = parts(start);
    return iso(y, m - 1 + n, d);
  }

  function addDays(date, n) {
    return new Date((dayNumber(date) + n) * DAY).toISOString().slice(0, 10);
  }
  // Same day n months on; the 31st becomes the last day of a shorter month.
  function addMonths(date, n) {
    const [y, m, d] = parts(date);
    const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
    return iso(y, m - 1 + n, Math.min(d, last));
  }

  // Payment dates of { next, every: 'month'|'2weeks'|'year', count } in [from, to).
  // With a count (debts) they run forward from `next`; without one
  // (subscriptions) they repeat both ways, so any renewal date will do.
  function occurrences(item, from, to) {
    if (!item.next) return [];
    const at = item.every === '2weeks' ? (k) => addDays(item.next, 14 * k)
      : (k) => addMonths(item.next, (item.every === 'year' ? 12 : 1) * k);
    const stepDays = item.every === '2weeks' ? 14 : item.every === 'year' ? 365 : 31;
    const endless = !item.count;
    let k = endless ? Math.floor((dayNumber(from) - dayNumber(item.next)) / stepDays) - 2 : 0;
    const found = [];
    for (; endless || k < item.count; k++) {
      const date = at(k);
      if (date >= to) break;
      if (date >= from) found.push(date);
    }
    return found;
  }

  function debtStatus(debt, date) {
    const all = occurrences(debt, debt.next, '9999-12-31');
    const due = all.filter(d => d >= date);
    return {
      left: due.length,
      remaining: due.length * debt.amount,
      nextDue: due[0] || null,
      end: all[all.length - 1] || null,
    };
  }

  const total = (list) => list.reduce((a, d) => a + d.amount, 0);

  // What a goal reserves in the period starting `start`: an even share of what
  // was still missing when the period began, or more if you put more in.
  function goalAside(goal, start) {
    const end = shiftPeriod(start, 1);
    if (goal.since && end <= goal.since) return 0;
    const deposits = goal.deposits || [];
    const here = total(deposits.filter(d => d.date >= start && d.date < end));
    if (!goal.by || goal.by < start) return here;
    const need = goal.target - (goal.saved || 0) - total(deposits.filter(d => d.date < start));
    let periods = 1;
    while (shiftPeriod(start, periods) <= goal.by) periods++;
    return Math.max(Math.ceil(Math.max(0, need) / periods), here);
  }

  function goalSaved(goal) {
    return (goal.saved || 0) + total(goal.deposits || []);
  }

  // Money reserved in one period, by category (goals are not a category).
  function asides(settings, start) {
    const end = shiftPeriod(start, 1);
    const fixed = settings.fixed || {};
    const scheduled = (list) => (list || [])
      .filter(i => !i.since || end > i.since)
      .reduce((a, i) => a + i.amount * occurrences(i, start, end).length, 0);
    return {
      loans: scheduled(settings.debts),
      bills: fixed.bills || 0,
      subs: scheduled(settings.subs),
      family: fixed.family || 0,
      goals: (settings.goals || []).reduce((a, g) => a + goalAside(g, start), 0),
    };
  }

  function pot(settings, start) {
    if (!settings.salary) return null;
    return settings.salary - (settings.savings || 0)
      - Object.values(asides(settings, start)).reduce((a, n) => a + n, 0);
  }

  // Debt payments and renewals in [from, from + days), soonest first.
  function upcoming(settings, from, days) {
    const to = addDays(from, days);
    const list = [];
    for (const [kind, items] of [['debt', settings.debts], ['sub', settings.subs]]) {
      for (const item of items || []) {
        for (const date of occurrences(item, from, to)) list.push({ date, kind, name: item.name, amount: item.amount });
      }
    }
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  }

  // Is this transaction one of your debts or subscriptions? The bank text has to
  // name it (its match word, or its name) and the amount has to be within 5%.
  function matchCommitment(settings, text, amount) {
    if (amount === null) return null;
    const haystack = String(text).toLowerCase();
    for (const [category, items] of [['loans', settings.debts], ['subs', settings.subs]]) {
      const hit = (items || []).some(i => {
        const word = String(i.match || i.name || '').trim().toLowerCase();
        return word.length >= 3 && haystack.includes(word) && Math.abs(amount - i.amount) <= i.amount * 0.05;
      });
      if (hit) return category;
    }
    return null;
  }

  // items: [{ kind: 'expense'|'refund'|…, value, category }] in the home currency.
  // Returns what counts against the pot, and where a fixed bill overran.
  function charge(items, reserved) {
    const byFixed = {};
    let spent = 0;
    for (const t of items) {
      const sign = t.kind === 'expense' ? 1 : t.kind === 'refund' ? -1 : 0;
      if (!sign || t.value === null) continue;
      if (reserved[t.category] > 0 && FIXED.some(([id]) => id === t.category)) {
        byFixed[t.category] = (byFixed[t.category] || 0) + sign * t.value;
      } else {
        spent += sign * t.value;
      }
    }
    const overruns = [];
    for (const [id, label] of FIXED) {
      const over = (byFixed[id] || 0) - reserved[id];
      if (over > 0.005) { spent += over; overruns.push({ id, label, amount: over }); }
    }
    return { total: spent, overruns };
  }

  // The state of the period that contains `today`. Items must all be from it.
  function today(items, settings, date) {
    const start = periodStart(date, settings.payday);
    const money = pot(settings, start);
    if (money === null) return null;
    const reserved = asides(settings, start);
    const daysLeft = dayNumber(shiftPeriod(start, 1)) - dayNumber(date);
    const all = charge(items, reserved);
    const before = charge(items.filter(t => t.date !== date), reserved).total;
    const spentToday = all.total - before;
    const daily = (money - before) / daysLeft;
    return {
      pot: money,
      daysLeft,
      daily,
      spentToday,
      leftToday: daily - spentToday,
      leftInPeriod: money - all.total,
      tomorrow: daysLeft > 1 ? (money - all.total) / (daysLeft - 1) : null,
      charged: all.total,
      overruns: all.overruns,
    };
  }

  return {
    FIXED, periodStart, shiftPeriod, addDays, occurrences, debtStatus,
    goalAside, goalSaved, asides, pot, upcoming, matchCommitment, charge, today,
  };
});
