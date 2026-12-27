// Run with:  node tests/plan.test.js
// All figures are invented.
'use strict';
const assert = require('assert');
const L = require('../plan.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); process.exitCode = 1; }
}

const START = '2026-12-20';                       // period 20 Dec – 19 Jan
const plan = {
  payday: 20, salary: 10000, savings: 1000, fixed: { bills: 500, family: 0 },
  debts: [{ name: 'Car loan', amount: 1500, every: 'month', next: '2027-01-01', count: 10 }],
  subs: [{ name: 'Netflix', amount: 50, every: 'month', next: '2026-03-05' }],
  goals: [],
};
const spend = (date, value, category = 'other', kind = 'expense') => ({ date, value, category, kind });

test('periods run payday to payday, across years', () => {
  assert.strictEqual(L.periodStart('2026-12-20', 20), '2026-12-20');
  assert.strictEqual(L.periodStart('2026-12-19', 20), '2026-11-20');
  assert.strictEqual(L.periodStart('2027-01-05', 20), '2026-12-20');
  assert.strictEqual(L.shiftPeriod('2026-12-20', 1), '2027-01-20');
  assert.strictEqual(L.shiftPeriod('2027-01-20', -1), '2026-12-20');
});

test('monthly dates keep their day and clamp in short months', () => {
  assert.deepStrictEqual(L.occurrences({ next: '2027-01-31', every: 'month', count: 3 }, '2027-01-01', '2028-01-01'),
    ['2027-01-31', '2027-02-28', '2027-03-31']);
});

test('pay-later can fall twice or three times in one period', () => {
  const bnpl = { next: '2026-12-21', every: '2weeks', count: 4 };
  assert.deepStrictEqual(L.occurrences(bnpl, START, '2027-01-20'), ['2026-12-21', '2027-01-04', '2027-01-18']);
  assert.deepStrictEqual(L.occurrences(bnpl, '2027-01-20', '2027-02-20'), ['2027-02-01']);
});

test('debts stop after their last payment; subscriptions repeat both ways', () => {
  assert.deepStrictEqual(L.occurrences(plan.debts[0], '2027-11-01', '2027-12-01'), []);
  assert.deepStrictEqual(L.occurrences(plan.subs[0], START, '2027-01-20'), ['2027-01-05']);
  const yearly = { next: '2025-01-10', every: 'year' };
  assert.deepStrictEqual(L.occurrences(yearly, START, '2027-01-20'), ['2027-01-10']);
  assert.deepStrictEqual(L.occurrences(yearly, '2027-01-20', '2027-02-20'), []);
});

test('debt status: what is left and when it ends', () => {
  const s = L.debtStatus(plan.debts[0], '2027-02-15');
  assert.deepStrictEqual(s, { left: 8, remaining: 12000, nextDue: '2027-03-01', end: '2027-10-01' });
});

test('a goal takes an even share of what is missing', () => {
  const goal = { target: 6000, saved: 1000, by: '2027-05-01', deposits: [] };
  // Paydays on or before 1 May: Dec (current), Jan, Feb, Mar, Apr.
  assert.strictEqual(L.goalAside(goal, START), 1000);
  goal.deposits = [{ date: '2026-12-25', amount: 1000 }];
  assert.strictEqual(L.goalAside(goal, START), 1000, 'ticking it off does not change this period');
  assert.strictEqual(L.goalAside(goal, '2027-01-20'), 1000);
  goal.deposits[0].amount = 3000;
  assert.strictEqual(L.goalAside(goal, START), 3000, 'putting in more reserves more now');
  assert.strictEqual(L.goalAside(goal, '2027-01-20'), 500);
  assert.strictEqual(L.goalAside(goal, '2027-05-20'), 0, 'date passed');
  assert.strictEqual(L.goalSaved(goal), 4000);
});

test('pot is salary less savings, bills, debts, subscriptions and goals', () => {
  assert.strictEqual(L.pot(plan, START), 10000 - 1000 - 500 - 1500 - 50);
  const withGoal = { ...plan, goals: [{ target: 500, saved: 0, by: '2027-01-15' }] };
  assert.strictEqual(L.pot(withGoal, START), L.pot(plan, START) - 500);
  assert.strictEqual(L.pot({ payday: 20 }, START), null);
});

test('daily amount covers today through the day before payday', () => {
  const simple = { payday: 20, salary: 5800 };
  const s = L.today([], simple, '2027-01-10');
  assert.strictEqual(s.daysLeft, 10);
  assert.strictEqual(s.daily, 580);
  assert.strictEqual(L.today([], simple, '2027-01-19').daysLeft, 1);
  assert.strictEqual(L.today([], simple, '2027-01-19').tomorrow, null);
  const later = L.today([spend('2027-01-02', 800), spend('2027-01-10', 100)], simple, '2027-01-10');
  assert.strictEqual(later.daily, 500);
  assert.strictEqual(later.leftToday, 400);
  assert.strictEqual(Math.round(later.tomorrow), 544);
});

test('reserved payments leave the daily number alone, overruns do not', () => {
  const ok = L.today([spend('2027-01-01', 1500, 'loans'), spend('2027-01-05', 50, 'subs')], plan, '2027-01-05');
  assert.strictEqual(ok.spentToday, 0);
  assert.strictEqual(ok.overruns.length, 0);
  const over = L.today([spend('2027-01-05', 450, 'bills'), spend('2027-01-10', 150, 'bills')], plan, '2027-01-10');
  assert.strictEqual(over.spentToday, 100);
  assert.deepStrictEqual(over.overruns, [{ id: 'bills', label: 'Utilities & phone', amount: 100 }]);
});

test('a fixed category with nothing reserved counts as spending', () => {
  assert.strictEqual(L.today([spend('2027-01-10', 300, 'family')], plan, '2027-01-10').spentToday, 300);
});

test('refunds give money back; salary and ignored entries do not', () => {
  const s = L.today([
    spend('2027-01-10', 200), spend('2027-01-10', 50, 'other', 'refund'),
    spend('2027-01-10', 9000, 'other', 'income'), spend('2027-01-10', 900, 'other', 'ignored'),
  ], plan, '2027-01-10');
  assert.strictEqual(s.spentToday, 150);
});

test('bank texts match a debt or subscription by name and amount', () => {
  assert.strictEqual(L.matchCommitment(plan, 'AED 1,500 debited CAR LOAN', 1500), 'loans');
  assert.strictEqual(L.matchCommitment(plan, 'Netflix.com', 51.4), 'subs');
  assert.strictEqual(L.matchCommitment(plan, 'Netflix gift card at Carrefour', 500), null);
  assert.strictEqual(L.matchCommitment({ subs: [{ name: 'Gym', match: 'FitCo', amount: 200 }] }, 'FITCO LLC', 200), 'subs');
});

test('upcoming lists payments soonest first', () => {
  assert.deepStrictEqual(L.upcoming(plan, '2026-12-26', 30).map(u => [u.date, u.name]),
    [['2027-01-01', 'Car loan'], ['2027-01-05', 'Netflix']]);
});

const items = (list) => list.map(([date, value, category, at, account = 'debit', kind = 'expense']) => ({ date, value, category, at: at || `${date}T08:00:00.000Z`, account, kind }));
const checked = (extra) => Object.assign({}, plan, { calib: { period: START, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z', balance: 6000, savingsMoved: false, billsPaid: false, familySent: false } }, extra);

test('a balance check takes what is still due out of the account', () => {
  // 6000 − car 1500 (1 Jan) − Netflix 50 (5 Jan) − bills 500 − savings 1000
  const t = L.today([], checked(), '2026-12-27');
  assert.strictEqual(t.leftInPeriod, 2950);
  assert.strictEqual(t.fromBalance, true);
  assert.strictEqual(L.today([], checked({ calib: { ...checked().calib, savingsMoved: true, billsPaid: true } }), '2026-12-27').leftInPeriod, 4450);
});

test('spending before the check is already in the balance; after it, it counts', () => {
  const before = items([['2026-12-22', 800, 'other']]);
  assert.strictEqual(L.today(before, checked(), '2026-12-27').leftInPeriod, 2950);
  const after = before.concat(items([['2026-12-28', 100, 'other']]));
  assert.strictEqual(L.today(after, checked(), '2026-12-28').leftInPeriod, 2850);
});

test('the plan wins when the account holds more than it allows', () => {
  const rich = checked({ calib: { ...checked().calib, balance: 90000 } });
  const t = L.today([], rich, '2026-12-27');
  assert.strictEqual(t.pot, L.pot(plan, START));
  assert.strictEqual(t.fromBalance, false);
});

test('a balance check works with no salary, and only for its own period', () => {
  const noSalary = checked({ salary: null });
  assert.strictEqual(L.today([], noSalary, '2026-12-27').leftInPeriod, 2950);
  assert.strictEqual(L.today([], noSalary, '2027-01-25'), null);
});

test('estimated balances follow later texts', () => {
  const s = { accounts: { debit: { balance: 1000, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z' }, card: { balance: 500, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z' } } };
  const later = items([
    ['2026-12-28', 100, 'other'], ['2026-12-28', 40, 'other', null, 'card'],
    ['2026-12-29', 300, 'other', null, 'cardpay', 'ignored'], ['2026-12-29', 50, 'other', null, 'debit', 'income'],
    ['2026-12-20', 999, 'other'],
  ]);
  const b = L.balances(later, s);
  assert.strictEqual(b.debit.value, 1000 - 100 - 300 + 50);
  assert.strictEqual(b.card.value, 500 + 40 - 300);
});

test('a card bill reserves only what spending has not already counted', () => {
  const s = Object.assign({}, plan, { debts: [{ name: 'Card bill', amount: 2000, counted: 500, every: 'month', next: '2027-01-02', count: 1 }] });
  assert.strictEqual(L.asides(s, START).loans, 1500);
  assert.strictEqual(L.asides(s, '2027-01-20').loans, 0);
  // the account still has to pay all of it
  const calib = { period: START, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z', balance: 6000, savingsMoved: true, billsPaid: true, familySent: true };
  assert.strictEqual(L.today([], Object.assign({}, s, { calib }), '2026-12-27').leftInPeriod, 6000 - 2000 - 50);
});

const cardSetup = (due) => Object.assign({}, plan, {
  debts: [{ id: 'card-bill', name: 'Credit card bill', amount: 2000, every: 'month', next: due, count: 1 }], subs: [],
  accounts: { card: { balance: 2000, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z' } },
  calib: { period: START, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z', balance: 6000, savingsMoved: true, billsPaid: true, familySent: true },
});

test('card purchases logged before you entered the balance count once', () => {
  const list = items([['2026-12-22', 800, 'other', null, 'card']]);
  const s = L.settleCardBill(list, cardSetup('2027-01-02'));
  assert.strictEqual(s.debts[0].counted, 800);
  assert.strictEqual(L.pot(s, START), 10000 - 1000 - 500 - 1200);
  assert.strictEqual(L.today(list, s, '2026-12-27').leftInPeriod, 6000 - 2000);
});

test('card spending is budgeted once when the bill falls after payday', () => {
  const list = items([['2026-12-22', 800, 'other', null, 'card']]);
  const s = L.settleCardBill(list, cardSetup('2027-01-25'));
  assert.strictEqual(L.today(list, s, '2026-12-27').leftInPeriod, 6000 - 800);       // counts now
  assert.strictEqual(L.asides(s, '2027-01-20').loans, 2000 - 800);                   // the rest next time
});

const bill = (amount, date, since) => Object.assign(cardSetup('2027-01-02'), {
  debts: [{ id: 'card-bill', name: 'Credit card bill', amount, every: 'month', next: '2027-01-02', count: 1 }],
  accounts: { since, card: { balance: amount, date, at: `${date}T10:00:00.000Z` } },
});

test('paying last month’s bill doesn’t hide this period’s card spending', () => {
  const list = items([['2026-12-21', 1000, 'other', null, 'cardpay', 'ignored'], ['2026-12-22', 800, 'other', null, 'card']]);
  assert.strictEqual(L.settleCardBill(list, bill(800, '2026-12-27')).debts[0].counted, 800);
});

test('purchases from the period before count as budgeted only if you were using balances then', () => {
  const list = items([['2026-12-10', 2500, 'other', null, 'card'], ['2026-12-22', 800, 'other', null, 'card']]);
  assert.strictEqual(L.settleCardBill(list, bill(3000, '2026-12-27', '2026-12-27')).debts[0].counted, 800);    // just started
  assert.strictEqual(L.settleCardBill(list, bill(3000, '2026-12-27', '2026-11-25')).debts[0].counted, 3000);   // tracked already
});

test('a card payment reported by both accounts comes off balances once', () => {
  const list = items([['2026-12-28', 1000, 'other', null, 'cardpay', 'ignored'], ['2026-12-29', 1000, 'other', null, 'cardpay', 'ignored']]);
  const s = { accounts: { debit: { balance: 5000, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z' }, card: { balance: 1500, date: '2026-12-27', at: '2026-12-27T10:00:00.000Z' } } };
  const b = L.balances(list, s);
  assert.deepStrictEqual([b.debit.value, b.card.value], [4000, 500]);
});

test('statement day: the next one, and ordinals', () => {
  assert.strictEqual(L.nextDay(21, '2026-12-27'), '2027-01-21');
  assert.strictEqual(L.nextDay(21, '2027-01-21'), '2027-01-21');
  assert.strictEqual(L.nextDay(31, '2027-02-01'), '2027-02-28');
  assert.deepStrictEqual([1, 2, 3, 11, 14, 21, 22, 31].map(L.ordinal), ['1st', '2nd', '3rd', '11th', '14th', '21st', '22nd', '31st']);
});

test('instalments: this period’s payment is set aside, paid or not', () => {
  const paid = L.monthly(4, 21, '2026-12-27', 20), due = L.monthly(4, 21, '2026-12-20', 20);
  assert.deepStrictEqual(paid, { next: '2026-12-21', count: 5 });
  assert.deepStrictEqual(due, { next: '2026-12-21', count: 4 });
  const debt = Object.assign({ id: 'x', amount: 439, every: 'month' }, paid);
  assert.strictEqual(L.asides({ payday: 20, debts: [debt] }, START).loans, 439);
  assert.deepStrictEqual([L.debtStatus(debt, '2026-12-27').left, L.debtStatus(debt, '2026-12-27').end], [4, '2027-04-21']);
});

test('a two-letter bill matches only as a word, and may vary', () => {
  const s = { debts: [], subs: [{ match: 'du', amount: 400, varies: true }, { match: 'netflix', amount: 50 }] };
  assert.strictEqual(L.matchCommitment(s, 'Apple Pay at DU DUBAI', 368.15), 'subs');
  assert.strictEqual(L.matchCommitment(s, 'Parking in DUBAI', 400), null);
  assert.strictEqual(L.matchCommitment(s, 'NETFLIX.COM', 60), null);
});

test('a split purchase: first part now, one in each following pay period', () => {
  assert.deepStrictEqual(L.split(400, 4, '2027-01-05', 21, 20), { first: 100, each: 100, count: 3, next: '2027-01-21' });
  assert.strictEqual(L.split(400, 4, '2027-01-20', 21, 20).next, '2027-02-21');     // bought on payday
  const odd = L.split(100, 3, '2027-01-05', 21, 20);
  assert.deepStrictEqual([odd.first, odd.each], [33.34, 33.33]);
  const debt = { amount: 100, every: 'month', next: '2027-01-21', count: 3 };
  assert.deepStrictEqual(['2026-12-20', '2027-01-20', '2027-02-20', '2027-03-20', '2027-04-20'].map(s => L.asides({ debts: [debt] }, s).loans), [0, 100, 100, 100, 0]);
});

let n = 0;
const text = (at, account, kind, value, parsed = {}, more = {}) => Object.assign({ row: { id: `r${++n}`, source: 'sms', edits: {} }, at: `${at}Z`, date: at.slice(0, 10), account, kind, value, category: 'other', parsed: Object.assign({ reading: 'AED' }, parsed) }, more);
const newest = (...list) => list.reverse();
const AED = { currency: 'AED', payday: 20 };

test('debit balance: the last text that says it wins, then what came after', () => {
  const a = text('2026-12-21T10:00', 'debit', 'expense', 20, { balance: 980 }), b = text('2026-12-22T10:00', 'debit', 'expense', 30);
  assert.deepStrictEqual([L.balances([a], AED).debit.value, L.balances([a], AED).debit.exact], [980, true]);
  assert.deepStrictEqual([L.balances(newest(a, b), AED).debit.value, L.balances(newest(a, b), AED).debit.exact], [950, false]);
  const later = Object.assign({}, AED, { accounts: { debit: { balance: 500, at: '2026-12-23T00:00Z', date: '2026-12-23' } } });
  assert.strictEqual(L.balances(newest(a, b), later).debit.value, 500);
});

test('debit balance: an instalment that empties the account leaves nothing', () => {
  const a = text('2026-12-17T10:00', 'debit', 'expense', 5, { balance: 400 }), b = text('2026-12-18T01:00', 'debit', 'expense', 400, { balance: 100 });
  assert.strictEqual(L.balances(newest(a, b), AED).debit.value, 0);
});

test('card: the limit catches what no text said, and the bill includes instalments', () => {
  const s = Object.assign({}, AED, { accounts: { card: { balance: 1000, at: '2026-12-19T00:00Z', date: '2026-12-19' } }, debts: [{ id: 'i', type: 'card', amount: 200, every: 'month', next: '2026-12-21', count: 3 }] });
  const a = text('2026-12-19T10:00', 'card', 'expense', 50, { limit: 5000 }), b = text('2026-12-19T12:00', 'card', 'expense', 30, { limit: 4950 });
  assert.strictEqual(L.balances(newest(a, b), s).card.value, 1100);
  const pay = text('2026-12-21T10:00', 'cardpay', 'ignored', 1300), got = text('2026-12-22T10:00', 'cardpay', 'ignored', 1300, { limit: 6250 });
  assert.strictEqual(L.balances(newest(a, b, pay, got), s).card.value, 0);
  const c = text('2026-12-23T10:00', 'card', 'expense', 10, { limit: 6240 });
  assert.strictEqual(L.balances(newest(a, b, pay, got, c), s).card.value, 10);
  // The bank raising your limit is not money paid back.
  assert.strictEqual(L.balances(newest(a, b, text('2026-12-20T10:00', 'card', 'expense', 10, { limit: 9940 })), s).card.value, 1110);
});

test('gaps: money that left without a text, once a second text agrees', () => {
  const a = text('2026-12-18T10:00', 'debit', 'expense', 10, { balance: 1000 }), b = text('2026-12-21T10:00', 'debit', 'expense', 10, { balance: 900 }), c = text('2026-12-22T10:00', 'debit', 'expense', 20, { balance: 880 });
  assert.deepStrictEqual(L.gaps(newest(a, b), AED), []);
  assert.deepStrictEqual(L.gaps(newest(a, b, c), AED).map(g => [g.amount, g.from, g.to]), [[90, '2026-12-18', '2026-12-21']]);
  // One odd balance that the next text corrects is not a gap, nor is a card payment told twice.
  const odd = text('2026-12-19T01:00', 'debit', 'expense', 400, { balance: 700 });
  assert.deepStrictEqual(L.gaps(newest(a, odd, text('2026-12-20T10:00', 'debit', 'expense', 10, { balance: 590 })), AED), []);
  assert.deepStrictEqual(L.gaps(newest(a, text('2026-12-20T10:00', 'cardpay', 'ignored', 300), text('2026-12-20T11:00', 'cardpay', 'ignored', 300), text('2026-12-21T10:00', 'debit', 'expense', 10, { balance: 690 }), text('2026-12-22T10:00', 'debit', 'expense', 10, { balance: 680 })), AED), []);
});

test('a salary that lands early starts the period early', () => {
  L.learnPaydays([text('2026-12-18T07:00', 'debit', 'income', 9000, { salary: true })], Object.assign({ salary: 9000 }, AED));
  assert.deepStrictEqual(['2026-12-17', '2026-12-18', '2026-12-20', '2027-01-19', '2027-01-20'].map(d => L.periodStart(d, 20)), ['2026-11-20', '2026-12-18', '2026-12-18', '2026-12-18', '2027-01-20']);
  assert.deepStrictEqual([L.shiftPeriod('2026-12-18', 1), L.shiftPeriod('2026-12-18', -1), L.shiftPeriod('2026-11-20', 1), L.planned('2026-12-18')], ['2027-01-20', '2026-11-20', '2026-12-18', '2026-12-20']);
  L.learnPaydays([text('2026-12-05T07:00', 'debit', 'income', 9000, { salary: true }), text('2026-12-18T07:00', 'debit', 'income', 100, { salary: true })], Object.assign({ salary: 9000 }, AED));
  assert.strictEqual(L.periodStart('2026-12-19', 20), '2026-11-20');
  L.learnPaydays([], AED);
});

test('commitments: several billed as one, and a loan the bank does not name', () => {
  const s = { subs: [{ id: 'a', name: 'Mail', match: 'apple.com', amount: 7.99 }, { id: 'b', name: 'Sport', match: 'apple.com', amount: 69.99 }, { id: 'c', name: 'Cloud', match: 'apple.com', amount: 39.99 }],
    debts: [{ id: 'l', type: 'loan', name: 'Car', amount: 700 }, { id: 't', type: 'bnpl', name: 'Sofa', match: 'tabby', amount: 100 }] };
  assert.deepStrictEqual(L.findCommitment(s, 'APPLE.COM/BILL', 77.98), { category: 'subs', ids: ['a', 'b'] });
  assert.deepStrictEqual(L.findCommitment(s, 'APPLE.COM/BILL', 41.25), { category: 'subs', ids: ['c'] });
  assert.deepStrictEqual(L.findCommitment(s, 'debited for loan installment', 700).ids, ['l']);
  assert.strictEqual(L.findCommitment(s, 'at TABBY', 55), null);
});

// 1,000 at 3% a month over 4 months is 269.03 a month.
const PLAN = { id: 'i', type: 'card', name: 'Phone', amount: 269.03, every: 'month', next: '2027-01-21', count: 4 };
const carded = (balance, left, more = {}) => {
  const s = Object.assign({}, AED, { cardDay: 21, debts: [PLAN] }, more);
  const rate = L.planRate([], s, left, '2026-12-27');
  return Object.assign(s, { accounts: { card: { balance: balance - left, at: '2026-12-27T00:00Z', date: '2026-12-27', rate } } });
};

test('card bill: purchases and one instalment, not the whole balance', () => {
  const s = carded(1300, 1000), b = L.cardBill([], s, '2026-12-27');
  assert.ok(Math.abs(s.accounts.card.rate - 0.03) < 1e-4);
  assert.deepStrictEqual([b.bought, b.plans, b.total, b.on, b.bill, b.interest], [300, 1000, 1300, '2027-01-21', 569.03, 76.12]);
  assert.strictEqual(L.cardBill([text('2026-12-28T10:00', 'card', 'expense', 50)], s, '2026-12-28').bill, 619.03);
  // More than the payments can cover, no interest at all, and not told yet.
  assert.strictEqual(L.planRate([], s, 1200, '2026-12-27'), null);
  assert.strictEqual(L.planRate([], s, 1076.12, '2026-12-27'), 0);
  assert.strictEqual(L.cardBill([], Object.assign({}, s, { accounts: { card: { balance: 1300, at: '2026-12-27T00:00Z', date: '2026-12-27' } } }), '2026-12-27'), null);
});

test('card bill: paying it moves on to the next one, with or without the limit', () => {
  const s = carded(1300, 1000), before = text('2026-12-28T10:00', 'card', 'expense', 50, { limit: 8650 });
  for (const day of ['2027-01-19', '2027-01-21']) {
    // The statement adds 30 of interest, so the limit goes up by 589.03 for a bill of 619.03.
    for (const parsed of [{}, { limit: 9239.03 }]) {
      const b = L.cardBill(newest(before, text(`${day}T10:00`, 'cardpay', 'ignored', 619.03, parsed)), s, day);
      assert.deepStrictEqual([b.bought, b.on, b.bill, b.plans], [0, '2027-02-21', 269.03, 760.97], day + JSON.stringify(parsed));
    }
  }
  const last = text('2027-04-21T10:00', 'cardpay', 'ignored', 269.03);
  assert.strictEqual(L.cardBill([last], carded(1000, 1000), '2027-04-22').plans, 0);
});

test('a card balance entered whole is noticed, with a guess at the split', () => {
  const card = { balance: 1300, at: '2026-12-27T00:00Z', date: '2026-12-27' }, s = Object.assign({}, AED, { cardDay: 21, debts: [PLAN], accounts: { card } });
  const items = newest(text('2026-12-21T10:00', 'cardpay', 'ignored', 700), text('2026-12-23T10:00', 'card', 'expense', 290));
  assert.deepStrictEqual(L.unsplit(items, s, '2026-12-27'), { total: 1300, guess: 1010 });
  assert.deepStrictEqual(L.unsplit([], s, '2026-12-27'), { total: 1300, guess: null });
  assert.strictEqual(L.unsplit(items, Object.assign({}, s, { accounts: { card: Object.assign({}, card, { balance: 300 }) } }), '2026-12-27'), null);
  assert.strictEqual(L.unsplit([], Object.assign({}, s, { accounts: { card: Object.assign({}, card, { balance: 1000 }) } }), '2026-12-27'), null);
  assert.strictEqual(L.unsplit(items, carded(1300, 1000), '2026-12-27'), null);
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
