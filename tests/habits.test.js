// Run with:  node tests/habits.test.js
// All figures are invented.
'use strict';
const assert = require('assert');
const H = require('../habits.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); process.exitCode = 1; }
}
const TODAY = '2027-01-10';
let n = 0;
const buy = (date, value, merchant = 'Shop', more = {}) => Object.assign({ row: { id: `r${n++}`, raw_text: '' }, date, at: `${date}T09:00:00Z`, value, amount: value, currency: 'AED', merchant, category: 'shopping', kind: 'expense', account: 'debit', side: 'debit', parsed: {}, commit: null, split: null, worth: null }, more);
const plan = (more) => Object.assign({ currency: 'AED', payday: 20, cardDay: 21, salary: 10000, savings: 0, fixed: {}, debts: [], subs: [], goals: [], defaultAccount: 'debit', accounts: { debit: { balance: 2000, at: '2027-01-10T00:00:00Z', date: '2027-01-10' } } }, more);

test('only asks about things you chose to buy, from the last 30 days', () => {
  const items = [buy('2027-01-09', 90), buy('2027-01-08', 40, 'DEWA', { category: 'bills' }), buy('2027-01-08', 40, 'Pharmacy', { category: 'health' }), buy('2027-01-07', 56, 'Netflix', { commit: { ids: ['s'] } }),
    buy('2026-12-01', 70), buy('2027-01-06', 30, 'Cafe', { worth: true }), buy('2027-01-05', 20, 'Shop', { kind: 'refund' }), buy('2027-01-11', 20)];
  assert.deepStrictEqual(H.unasked(items, TODAY).map(t => t.value), [90]);
});

test('adds up what you regret, by shop and category', () => {
  const v = H.verdict([buy('2027-01-09', 90, 'ZARA', { worth: false }), buy('2027-01-08', 60, 'Zara', { worth: false }), buy('2027-01-08', 30, 'Talabat', { worth: false, category: 'delivery' }), buy('2027-01-07', 25, 'Cafe', { worth: true }), buy('2027-01-07', 5)]);
  assert.deepStrictEqual([v.count, v.yes.total, v.no.total, v.no.count], [4, 25, 180, 3]);
  assert.deepStrictEqual(v.no.shops.map(x => [x.count, x.total]), [[2, 150], [1, 30]]);
  assert.strictEqual(v.no.categories[0].key, 'shopping');
});

test('warns about a shop only once you have regretted it twice, and at least half the time', () => {
  const z = (worth) => buy('2027-01-01', 10, 'Zara', { worth });
  assert.strictEqual(H.regrets([z(false)], 'zara'), null);
  assert.deepStrictEqual(H.regrets([z(false), z(false), z(true)], 'ZARA'), { no: 2, of: 3 });
  assert.strictEqual(H.regrets([z(false), z(false), z(true), z(true), z(true)], 'zara'), null);
  assert.strictEqual(H.regrets([z(false), z(false)], ''), null);
});

test('frozen things thaw on their day, and skipped ones add up', () => {
  const s = { wishes: [{ id: 'a', amount: 600, until: '2027-01-10', state: 'waiting' }, { id: 'b', amount: 90, until: '2027-01-12', state: 'waiting' }, { id: 'c', amount: 250, until: '2027-01-02', state: 'skipped' }, { id: 'd', amount: 50, until: '2027-01-02', state: 'bought' }] };
  assert.deepStrictEqual(H.ready(s, TODAY).map(w => w.id), ['a']);
  assert.deepStrictEqual(H.waiting(s).map(w => w.id), ['a', 'b']);
  assert.strictEqual(H.kept(s), 250);
  assert.strictEqual(H.kept({}), 0);
});

test('a price in days of work', () => {
  assert.strictEqual(Math.round(H.workdays(600, 13000) * 100) / 100, 1);
  assert.strictEqual(H.workdays(600, null), null);
});

test('no forecast without a balance', () => assert.strictEqual(H.road([], plan({ accounts: {} }), TODAY), null));

test('bills with a date come out on it, and the salary comes in on payday', () => {
  const s = plan({ debts: [{ id: 'l', type: 'loan', name: 'Car', amount: 500, every: 'month', next: '2027-01-15', count: 5 }], subs: [{ id: 'n', name: 'Netflix', amount: 50, every: 'month', next: '2027-01-12' }] });
  const r = H.road([], s, TODAY, 'none'), on = (d) => r.days.find(x => x.date === d).balance;
  assert.deepStrictEqual([on('2027-01-10'), on('2027-01-12'), on('2027-01-15'), on('2027-01-19'), on('2027-01-20')], [2000, 1950, 1450, 1450, 11450]);
  assert.deepStrictEqual([r.eve, r.payday, r.under, r.end], [1450, '2027-01-20', null, 11450]);
  assert.strictEqual(r.days.find(x => x.date === '2027-01-15').events[0].after, 1450);
});

test('says when it runs out', () => {
  const s = plan({ debts: [{ id: 'l', type: 'loan', name: 'Car', amount: 2500, every: 'month', next: '2027-01-15', count: 5 }] });
  const r = H.road([], s, TODAY, 'none');
  assert.deepStrictEqual([r.under, r.low.date, r.low.balance], ['2027-01-15', '2027-01-15', -500]);
});

test('on plan, the money runs down to nothing on the eve of payday and no further', () => {
  const s = plan({ calib: { period: '2026-12-20', at: '2027-01-10T00:00:00Z', date: '2027-01-10', balance: 2000 } });
  const r = H.road([], s, TODAY, 'plan');
  assert.ok(Math.abs(r.eve) < 1, String(r.eve));
  assert.ok(r.days[0].balance < 2000 && r.days[0].balance > 1700);
});

test('card purchases wait for the card bill', () => {
  const s = plan({ defaultAccount: 'card', accounts: { debit: plan().accounts.debit, card: { balance: 800, at: '2027-01-10T00:00:00Z', date: '2027-01-10', rate: 0 } } });
  const past = Array.from({ length: 28 }, (_, i) => buy(`2026-12-${String(i + 1).padStart(2, '0')}`, 100, 'Shop', { account: 'card', side: 'card' }));
  const r = H.road(past, s, TODAY, 'usual');
  assert.strictEqual(r.onCard, 1);
  assert.strictEqual(r.eve, 2000);                                  // nothing left the account before payday
  const bill = r.days.flatMap(d => d.events).find(e => e.kind === 'card');
  assert.strictEqual(bill.date, '2027-01-21');
  assert.ok(Math.abs(-bill.amount - (800 + r.usual * 11)) < .1, String(bill.amount));   // what's owed plus 11 more days
});

test('a payment your bank already texted about is not taken twice', () => {
  const s = plan({ debts: [{ id: 'l', type: 'loan', name: 'Car', amount: 500, every: 'month', next: '2027-01-15', count: 5 }] });
  const r = H.road([buy('2027-01-09', 500, 'Car', { commit: { ids: ['l'] }, category: 'loans' })], s, TODAY, 'none');
  assert.strictEqual(r.eve, 2000);
});

test('undated bills leave a little at a time, less what has been paid', () => {
  const r = H.road([buy('2027-01-02', 100, 'DEWA', { category: 'bills' })], plan({ fixed: { bills: 400 } }), TODAY, 'none');
  assert.strictEqual(r.eve, 1700);
});

console.log(`${passed} passed`);
