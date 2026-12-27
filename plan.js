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
  // The next date with this day of the month, today included. Short months clamp.
  function nextDay(day, from) {
    const [y, m] = parts(from);
    const on = (month) => iso(y, month, Math.min(day, new Date(Date.UTC(y, month + 1, 0)).getUTCDate()));
    return on(m - 1) >= from ? on(m - 1) : on(m);
  }

  const ordinal = (n) => `${n}${[11, 12, 13].includes(n) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

  // An instalment is paid on statement day, soon after payday. `left` counts what
  // is still to pay. If this pay period's payment has already gone, it stays in
  // the schedule, so the period still has it set aside.
  function monthly(left, day, date, payday) {
    const next = nextDay(day, periodStart(date, payday));
    return { next, count: next < date ? left + 1 : left };
  }

  // A purchase split with Tabby or Tamara: the first part is paid at checkout, the
  // rest once in each following pay period, on statement day.
  function split(total, count, date, day, payday) {
    const each = Math.floor(total / count * 100 + 1e-6) / 100;
    return {
      first: Math.round((total - each * (count - 1)) * 100) / 100,
      each, count: count - 1, next: nextDay(day, shiftPeriod(periodStart(date, payday), 1)),
    };
  }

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
      .reduce((a, i) => {
        const n = occurrences(i, start, end).length;
        return a + (n ? Math.max(0, i.amount * n - (i.counted || 0)) : 0);
      }, 0);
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

  // Card purchases logged before you said what you owe are part of that bill and
  // have been budgeted already, so the bill mustn't set them aside again.
  // What you owe is your newest purchases, so this looks back one period at most,
  // and never before you started giving balances.
  function settleCardBill(items, settings) {
    const accounts = settings.accounts || {}, card = accounts.card;
    if (!card || !(settings.debts || []).some(d => d.id === 'card-bill')) return settings;
    const start = periodStart(card.date, settings.payday);
    const first = periodStart(accounts.since || card.date, settings.payday);
    const previous = shiftPeriod(start, -1), from = first > previous ? first : previous;
    const bought = (after) => items.reduce((a, t) => {
      if (t.account !== 'card' || t.value === null || !(t.at <= card.at) || t.date < after || t.date > card.date) return a;
      return a + (t.kind === 'expense' ? t.value : t.kind === 'refund' ? -t.value : 0);
    }, 0);
    const upTo = (amount, value) => Math.max(0, Math.min(amount, value));
    return Object.assign({}, settings, { debts: settings.debts.map(d => d.id !== 'card-bill' ? d
      : Object.assign({}, d, { counted: upTo(d.amount, bought(from)), spent: upTo(d.amount, bought(start)) })) });
  }

  // A balance check: what is really in the account, less what still has to
  // come out of it before payday. Only for the period it was made in.
  // calib: { period, at, date, balance, savingsMoved, billsPaid, familySent }
  function cashPot(items, settings, start) {
    const c = settings.calib;
    if (!c || c.period !== start) return null;
    const end = shiftPeriod(start, 1);
    const reserved = asides(settings, start);
    const before = items.filter(t => t.at <= c.at);
    const due = (list) => (list || []).filter(i => !i.since || end > i.since)
      .reduce((a, i) => a + i.amount * occurrences(i, c.date, end).length, 0);
    const paid = (category) => before.reduce((a, t) => a + (t.category !== category || t.value === null ? 0
      : t.kind === 'expense' ? t.value : t.kind === 'refund' ? -t.value : 0), 0);
    const goals = (settings.goals || []).reduce((a, g) => a + Math.max(0, goalAside(g, start)
      - total((g.deposits || []).filter(d => d.date >= start && d.date <= c.date))), 0);
    // A card bill due after payday comes out of the next salary, but what you
    // already spent on the card still counts against this period.
    const later = (settings.debts || []).find(d => d.id === 'card-bill' && d.next >= end);
    const owed = due(settings.debts) + due(settings.subs) + goals + (later ? later.spent || 0 : 0)
      + (c.billsPaid ? 0 : Math.max(0, reserved.bills - paid('bills')))
      + (c.familySent ? 0 : Math.max(0, reserved.family - paid('family')))
      + (c.savingsMoved ? 0 : settings.savings || 0);
    // Spending up to the check is already out of the balance.
    return c.balance - owed + charge(before, reserved).total;
  }

  // What the period has to spend: your plan, or less if your account says so.
  // items must all be from the period that starts on `start`.
  function potFor(items, settings, start) {
    const plan = pot(settings, start);
    const cash = cashPot(items, settings, start);
    if (cash === null) return plan;
    return plan === null ? cash : Math.min(plan, cash);
  }
  function fromBalance(items, settings, start) {
    const cash = cashPot(items, settings, start);
    const plan = pot(settings, start);
    return cash !== null && (plan === null || cash < plan);
  }

  // Estimated balances now: what you entered, moved by every text since.
  // A card payment is often reported twice, by your account and by your card.
  function onePerPayment(items) {
    const seen = [];
    return [...items].sort((a, b) => a.date.localeCompare(b.date)).filter(t => {
      if (t.account !== 'cardpay') return true;
      const twin = seen.find(x => !x.paired && x.value === t.value && dayNumber(t.date) - dayNumber(x.date) <= 3);
      if (twin) { twin.paired = true; return false; }
      seen.push({ value: t.value, date: t.date });
      return true;
    });
  }

  function balances(items, settings) {
    const out = {};
    const once = onePerPayment(items);
    for (const kind of ['debit', 'card']) {
      const from = (settings.accounts || {})[kind];
      if (!from) continue;
      let value = from.balance;
      for (const t of once) {
        if (!(t.at > from.at) || t.value === null) continue;
        if (t.account === 'cardpay') { value -= t.value; continue; }   // leaves debit, clears card
        if (t.account !== kind) continue;
        const spent = t.kind === 'expense' ? t.value : t.kind === 'refund' || (t.kind === 'income' && kind === 'debit') ? -t.value : 0;
        value += kind === 'card' ? spent : -spent;
      }
      out[kind] = { value, date: from.date };
    }
    return out;
  }

  // Debt payments and renewals in [from, from + days), soonest first.
  function upcoming(settings, from, days) {
    const to = addDays(from, days);
    const list = [];
    for (const [kind, items] of [['debt', settings.debts], ['sub', settings.subs]]) {
      for (const item of items || []) {
        for (const date of occurrences(item, from, to)) list.push({ date, kind, id: item.id, name: item.name, amount: item.amount });
      }
    }
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  }

  // Does a text name this debt or subscription (its match word, or its name)?
  function names(item, text) {
    const haystack = String(text).toLowerCase();
    const word = String(item.match || item.name || '').trim().toLowerCase();
    if (word.length < 2) return false;
    // A two-letter name such as "du" has to stand alone, not sit inside "Dubai".
    return word.length > 2 ? haystack.includes(word)
      : new RegExp(`(^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u').test(haystack);
  }

  // Is this transaction one of your debts or subscriptions? The bank text has to
  // name it and the amount has to be within 5%.
  function matchCommitment(settings, text, amount) {
    if (amount === null) return null;
    for (const [category, items] of [['loans', settings.debts], ['subs', settings.subs]]) {
      // Bills that move from month to month (`varies`) get more room.
      const hit = (items || []).some(i => names(i, text) && Math.abs(amount - i.amount) <= i.amount * (i.varies ? 0.35 : 0.05));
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
    const money = potFor(items, settings, start);
    if (money === null) return null;
    const reserved = asides(settings, start);
    const daysLeft = dayNumber(shiftPeriod(start, 1)) - dayNumber(date);
    const all = charge(items, reserved);
    const before = charge(items.filter(t => t.date !== date), reserved).total;
    const spentToday = all.total - before;
    const daily = (money - before) / daysLeft;
    return {
      pot: money,
      fromBalance: fromBalance(items, settings, start),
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
    nextDay, ordinal, monthly, split, names, goalAside, goalSaved, asides, pot, settleCardBill, potFor, fromBalance, balances, upcoming, matchCommitment, charge, today,
  };
});
