// ═══════════════════════════════════════════════════════════════
// What if: what a purchase or a cutback does to your daily amount.
// Pure functions, no DOM. Nothing here changes your plan.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plan.js'));
  else root.SpendWhatIf = factory(root.SpendPlan);
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';
  const day = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;

  // Your daily amount in this pay period and the ones after it, as things stand.
  // items: this period's. Null if there's no salary or balance to go on.
  function outlook(items, settings, today, count = 6) {
    const now = L.today(items, settings, today);
    if (!now) return null;
    const start = L.periodStart(today, settings.payday);
    const list = [{ start, days: now.daysLeft, money: now.leftInPeriod, daily: now.leftInPeriod / now.daysLeft }];
    for (let k = 1; k < count; k++) {
      const from = L.shiftPeriod(start, k), money = L.pot(settings, from), days = day(L.shiftPeriod(from, 1)) - day(from);
      if (money === null) break;                  // only a balance is known: later periods can't be
      list.push({ start: from, days, money, daily: money / days });
    }
    return list;
  }

  // The same periods after setting money aside: costs[k] comes out of period k.
  const less = (list, costs) => list.map((p, k) => (p.money - (costs[k] || 0)) / p.days);

  // Three ways to pay for something, side by side.
  //   now:   all of it today
  //   split: in `parts`, the first today
  //   save:  a share from each of the next `months` paydays, then buy it
  function buy(list, price, { parts = 4, months = 3, today, cardDay = 21, payday }) {
    const s = L.split(price, parts, today, cardDay, payday);
    const share = Math.ceil(price / months * 100 - 1e-6) / 100;
    const ways = [
      { id: 'now', first: price, costs: [price] },
      { id: 'split', first: s.first, each: s.each, costs: [s.first, ...Array(parts - 1).fill(s.each)] },
      { id: 'save', first: 0, each: share, costs: [0, ...Array(months).fill(share)], by: L.shiftPeriod(list[0].start, months) },
    ].map(w => Object.assign(w, { daily: less(list, w.costs) }));
    for (const w of ways) {
      // The worst any day gets, compared with what that day would have been.
      const touched = w.daily.map((d, k) => ({ d, k })).filter(({ k }) => w.costs[k] > 0);
      w.low = touched.length ? touched.reduce((a, x) => x.d < a.d ? x : a) : { d: w.daily[0], k: 0 };
      w.fits = w.daily.every((d, k) => !(w.costs[k] > 0) || d >= 0);
      w.keeps = touched.length ? Math.min(...touched.map(({ d, k }) => list[k].daily > 0 ? d / list[k].daily : 0)) : 1;
    }
    // Paying in one go is simplest, so it wins if you'd barely notice.
    const fits = ways.filter(w => w.fits);
    const best = ways[0].fits && ways[0].keeps >= .8 ? ways[0] : [...fits].sort((a, b) => b.keeps - a.keeps)[0];
    return { ways, best: best ? best.id : null };
  }

  // What each category usually costs a pay period: the last three finished ones,
  // or this one so far, stretched to its full length, if there are none yet.
  function usual(items, settings, today) {
    const start = L.periodStart(today, settings.payday), spent = items.filter(t => t.kind === 'expense' && t.value !== null);
    const fixed = L.FIXED.map(([id]) => id), done = [1, 2, 3].map(n => L.shiftPeriod(start, -n)).map(p => spent.filter(t => t.date >= p && t.date < L.shiftPeriod(p, 1))).filter(x => x.length >= 5);
    const lists = done.length ? done : [spent.filter(t => t.date >= start)];
    const gone = day(today) - day(start) + 1, stretch = done.length ? 1 : (day(L.shiftPeriod(start, 1)) - day(start)) / Math.max(7, gone);
    const by = {};
    for (const t of lists.flat()) if (!fixed.includes(t.category)) by[t.category] = (by[t.category] || 0) + t.value;
    return Object.entries(by).map(([category, n]) => ({ category, each: n / lists.length * stretch })).filter(x => x.each >= 20).sort((a, b) => b.each - a.each);
  }

  // cuts: { category: share cut, 0 to 1 }, dropped: subscription ids.
  function cut(usualList, subs, cuts, dropped) {
    const spending = usualList.reduce((a, x) => a + x.each * (cuts[x.category] || 0), 0);
    const bills = (subs || []).filter(x => dropped.includes(x.id)).reduce((a, x) => a + x.amount * (x.every === 'year' ? 1 : 12), 0);
    const year = spending * 12 + bills;
    return { month: year / 12, year, day: year / 365 };
  }

  return { outlook, buy, usual, cut };
});
