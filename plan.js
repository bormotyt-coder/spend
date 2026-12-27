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

  // Salary often lands a day or two before payday, and the month's spending starts
  // with it. `early` maps a payday to the day the money really came.
  let early = {};
  const planned = (start) => Object.keys(early).find(day => early[day] === start) || start;
  function periodStart(date, payday) {
    const [y, m, d] = parts(date);
    const start = iso(y, d >= payday ? m - 1 : m - 2, payday), [a, b] = parts(start), next = iso(a, b, payday);
    return early[next] && date >= early[next] ? early[next] : early[start] || start;
  }
  function shiftPeriod(start, n) {
    const [y, m, d] = parts(planned(start));
    const to = iso(y, m - 1 + n, d);
    return early[to] || to;
  }
  // Reads the paydays off your salary texts. Up to five days early counts.
  function learnPaydays(items, settings) {
    early = {};
    for (const t of items) {
      if (t.kind !== 'income' || !(t.parsed || {}).salary || (settings.salary && t.value < settings.salary / 2)) continue;
      const [y, m, d] = parts(t.date), next = iso(y, d >= settings.payday ? m : m - 1, settings.payday);
      if (dayNumber(next) - dayNumber(t.date) <= 5 && !(early[next] <= t.date)) early[next] = t.date;
    }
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

  // The same month as `date`, on another day.
  const onDay = (date, day) => { const [y, m] = parts(date); return iso(y, m - 1, Math.min(day, new Date(Date.UTC(y, m, 0)).getUTCDate())); };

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
    if (!c || periodStart(c.date, settings.payday) !== start) return null;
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

  // Balances now. A text that says what's left is the truth; between those, what
  // you entered or the last such text is moved by everything since.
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

  const round = (n) => Math.round(n * 100) / 100 + 0;   // + 0: never -0
  const inOrder = (items) => [...items].reverse().filter(t => !(t.parsed || {}).copy).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  // What the text said is left, in your currency: `field` is 'balance' or 'limit'.
  const reading = (t, field, settings) => {
    const p = t.parsed || {};
    return p[field] === undefined || p[field] === null || (settings.currency && p.reading !== settings.currency) ? null : p[field];
  };

  // → { debit, card }: { value, date, at, base, read, exact }. `base` is what you
  // entered, if you did; `read` is the last text that gave a balance; `exact`
  // means nothing has happened since that text.
  function balances(items, settings) {
    const out = {}, ordered = inOrder(items), once = new Set(onePerPayment(ordered));
    for (const kind of ['debit', 'card']) {
      const base = (settings.accounts || {})[kind] || null;
      let value = base ? base.balance : null, read = null, exact = false, ref = null;
      for (const t of ordered) {
        if (base && !(t.at > base.at)) continue;
        const paid = t.account === 'cardpay';
        if (t.account !== kind && !paid) continue;
        const says = reading(t, kind === 'debit' ? 'balance' : 'limit', settings);
        let move = 0;
        if (paid) {
          if (once.has(t) && t.value !== null) {
            // The bill includes your monthly card instalments, which aren't in what you owe here.
            // Unless you paid exactly what you said you owe: then they were in it.
            const on = addDays(t.date, EARLY), due = kind === 'card' && !(value !== null && Math.abs(value - t.value) < 0.02) ? cardInstalments(settings, on) : 0, part = t.value > due ? due : 0;
            move = part - t.value;
            // The bill's interest came off the limit when the statement did, so only
            // the rest of the instalment moves out of the unbilled part.
            if (ref) ref.value += part && base && typeof base.rate === 'number' ? cardInstalments(settings, on, base.rate) : part;
          }
        } else if (t.value !== null) {
          const spent = t.kind === 'expense' ? t.value : t.kind === 'refund' || (t.kind === 'income' && kind === 'debit') ? -t.value : 0;
          move = kind === 'card' ? spent : -spent;
        }
        const was = value;
        if (value !== null) value = round(value + move);
        if (says === null) { if (move) exact = false; continue; }
        if (kind === 'debit') {
          // An instalment that empties the account can state what is still owed, not what is left.
          const emptied = was !== null && move < 0 && Math.abs(was + move) < 0.015 && says > 0;
          if (!emptied) value = says;
          read = t; exact = true;
        } else if (value !== null) {
          // The limit only says how much changed, so it needs a starting point.
          if (ref) {
            const now = round(ref.value + ref.limit - says), jump = Math.abs(now - value);
            const newLimit = (now < -0.01 && value >= 0) || (jump >= 1000 && Math.abs(jump / 500 - Math.round(jump / 500)) < 1e-6);
            if (!newLimit) value = now;
            exact = true; read = t;
          }
          ref = { value, limit: says };
        }
      }
      if (value !== null) out[kind] = { value, base, read, exact, date: read ? read.date : base.date, at: read ? read.at : base.at };
    }
    return out;
  }
  // With a monthly `rate`, only what those instalments pay off, without interest.
  function cardInstalments(settings, date, rate) {
    const start = periodStart(date, settings.payday || 1), end = shiftPeriod(start, 1);
    return cardPlans(settings).reduce((a, d) => a + d.amount * occurrences(d, start, end)
      .reduce((n, on) => n + (rate ? Math.pow(1 + rate, -occurrences(d, on, FOREVER).length) : 1), 0), 0);
  }

  // ── What the card really asks for ──────────────────────────
  // The balance a bank shows includes instalments it hasn't billed yet. They are
  // paid month by month, so the next bill is your purchases and one instalment each.
  const FOREVER = '9999-12-31', EARLY = 3;          // a bill can be paid a few days before payday
  const cardPlans = (settings) => (settings.debts || []).filter(d => d.type === 'card');
  // The first day whose instalments haven't been paid with a bill yet.
  function unbilledFrom(items, settings, date) {
    const last = items.filter(t => t.account === 'cardpay' && t.date <= date).map(t => t.date).sort().pop();
    const next = last ? shiftPeriod(periodStart(addDays(last, EARLY), settings.payday || 1), 1) : date;
    return next > date ? next : date;
  }
  const worth = (amount, count, rate) => rate ? amount * (1 - Math.pow(1 + rate, -count)) / rate : amount * count;
  const unbilled = (settings, from, rate) => cardPlans(settings).reduce((a, d) => a + worth(d.amount, occurrences(d, from, FOREVER).length, rate), 0);
  // The monthly interest that turns `left` still owed into the payments you have.
  // Null when the payments don't even cover it.
  function planRate(items, settings, left, date) {
    const from = unbilledFrom(items, settings, date), all = unbilled(settings, from, 0);
    if (!all || left > all * 1.01) return null;
    if (left >= all * 0.9999) return 0;
    let low = 0, high = 1;
    for (let i = 0; i < 60; i++) { const mid = (low + high) / 2; if (unbilled(settings, from, mid) > left) low = mid; else high = mid; }
    return low;
  }
  // → { bought, plans, total, on, monthly: [{ name, amount }], bill, interest },
  // or null until you've said how much of the balance is instalments.
  function cardBill(items, settings, date) {
    const card = balances(items, settings).card, rate = card && card.base ? card.base.rate : null;
    if (typeof rate !== 'number') return null;
    const from = unbilledFrom(items, settings, date), on = nextDay(settings.cardDay || 21, from);
    const start = periodStart(on, settings.payday || 1), end = shiftPeriod(start, 1);
    const monthly = cardPlans(settings).map(d => ({ id: d.id, name: d.name, amount: d.amount * occurrences(d, from, end).length })).filter(x => x.amount > 0);
    const plans = round(unbilled(settings, from, rate)), bought = card.value;
    return { bought, plans, total: round(bought + plans), on, monthly, bill: round(Math.max(0, bought + total(monthly))), interest: round(unbilled(settings, from, 0) - plans) };
  }
  // A balance entered whole, with the instalments still inside it. Only when what's
  // left after your purchases since the last payment is about what the plans owe.
  function unsplit(items, settings, date) {
    const card = (settings.accounts || {}).card;
    if (!card || typeof card.rate === 'number') return null;
    const from = unbilledFrom(items, settings, date), all = unbilled(settings, from, 0);
    if (!all) return null;
    const last = items.filter(t => t.account === 'cardpay' && t.at <= card.at).map(t => t.at).sort().pop();
    const bought = last ? items.filter(t => t.account === 'card' && t.at > last && t.at <= card.at && t.value !== null)
      .reduce((a, t) => a + (t.kind === 'expense' ? t.value : t.kind === 'refund' ? -t.value : 0), 0) : 0;
    const guess = round(card.balance - bought);
    if (last ? guess < unbilled(settings, from, 0.045) : card.balance < all) return null;
    return { total: card.balance, guess: last && guess <= all ? guess : null };
  }

  // Money that left your account without a text: two texts in a row whose balances
  // are lower than everything between them explains, by the same amount.
  // Only looks at texts your iPhone sent, since pasted ones may skip some.
  function gaps(items, settings) {
    const found = [];
    let from = null, expected = 0, doubt = null;
    const ordered = inOrder(items), once = new Set(onePerPayment(ordered));
    for (const t of ordered) {
      if ((t.account !== 'debit' && t.account !== 'cardpay') || !once.has(t)) continue;
      // A part-paid loan instalment can state what is still owed instead.
      const says = t.row && t.row.source === 'sms' && !LOAN_RE.test(t.row.raw_text || '') ? reading(t, 'balance', settings) : null;
      // Moved to your own account, or left out by you: money you know about.
      if (t.kind === 'ignored' && t.account === 'debit' && says !== null) { from = t; expected = says; doubt = null; continue; }
      const move = t.value === null || (t.kind === 'ignored' && t.account !== 'cardpay') ? 0
        : t.kind === 'income' || t.kind === 'refund' ? t.value : -t.value;
      expected = round(expected + move);
      if (says === null) continue;
      const missing = from ? round(expected - says) : 0;
      if (from && Math.abs(missing) >= 0.015 && !(doubt && Math.abs(doubt.missing - missing) < 0.015)) {
        doubt = { missing, first: t };             // believe it when the next text agrees
        continue;
      }
      if (from && doubt && Math.abs(missing) >= 0.015 && missing >= 5) {
        found.push({ key: `gap:${from.row.id}:${doubt.first.row.id}`, amount: missing, from: from.date, to: doubt.first.date });
      }
      from = t; expected = says; doubt = null;
    }
    return found;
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

  // Which debt or subscription is this? The text has to name it and the amount has
  // to be within 5%. Shops such as Apple and Tabby also bundle several into one
  // charge, so it can be a few of them added up. → { category, ids } or null.
  const LOAN_RE = /\bloan\s+(install?ment|emi|repayment)\b/i;
  const FEE = 1.0313;                             // what cards here add to a purchase from abroad
  function bundle(items, amount) {
    let best = null;
    const list = items.slice(0, 10);
    for (let mask = 1; mask < 1 << list.length; mask++) {
      const some = list.filter((_, i) => mask & 1 << i);
      if (some.length < 2) continue;
      const sum = some.reduce((a, i) => a + i.amount, 0);
      const off = Math.min(...[1, FEE, 1 / FEE].map(x => Math.abs(amount - sum * x) / amount));
      if (off <= 0.003 && (!best || some.length < best.some.length || (some.length === best.some.length && off < best.off))) best = { some, off };
    }
    return best && best.some;
  }
  function findCommitment(settings, text, amount) {
    if (amount === null || !(amount > 0)) return null;
    for (const [category, items] of [['loans', settings.debts], ['subs', settings.subs]]) {
      const named = (items || []).filter(i => names(i, text));
      // Bills that move from month to month (`varies`) get more room.
      const near = named.filter(i => Math.abs(amount - i.amount) <= i.amount * (i.varies ? 0.35 : 0.05))
        .sort((a, b) => Math.abs(amount - a.amount) - Math.abs(amount - b.amount));
      if (near.length) return { category, ids: [near[0].id] };
      const some = bundle(named.filter(i => !i.varies), amount);
      if (some) return { category, ids: some.map(i => i.id) };
      // Banks take a loan instalment without saying which loan.
      if (category === 'loans' && LOAN_RE.test(text)) {
        const loan = (items || []).find(i => i.type === 'loan' && Math.abs(amount - i.amount) <= i.amount * 0.01);
        if (loan) return { category, ids: [loan.id] };
      }
    }
    return null;
  }
  const matchCommitment = (settings, text, amount) => (findCommitment(settings, text, amount) || { category: null }).category;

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
    FIXED, periodStart, shiftPeriod, planned, learnPaydays, gaps, findCommitment, LOAN_RE, addDays, occurrences, debtStatus,
    nextDay, onDay, ordinal, monthly, split, names, goalAside, goalSaved, asides, pot, settleCardBill, potFor, fromBalance, balances, cardBill, planRate, unsplit, upcoming, matchCommitment, charge, today,
  };
});
