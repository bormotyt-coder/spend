// Run with:  node tests/stats.test.js
// All figures are invented.
'use strict';
const assert = require('assert');
const T = require('../stats.js');
const L = require('../plan.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); process.exitCode = 1; }
}
const S = '2026-12-20';                            // 31 days, to 19 Jan
const plan = { payday: 20, salary: 3100, debts: [{ name: 'Loan', amount: 0.0001, every: 'month', next: '2030-01-01', count: 1 }] };
const buy = (date, value, merchant = 'Shop', category = 'other') => ({ date, value, merchant, category, kind: 'expense' });

test('each day has its own allowance, and overspending lowers the next', () => {
  const d = T.days([buy('2026-12-20', 400)], plan, S, '2026-12-22');
  assert.strictEqual(d.length, 31);
  assert.strictEqual(d[0].allowance, 100);
  assert.strictEqual(d[0].over, true);
  assert.strictEqual(d[1].allowance, 90);
  assert.strictEqual(d[2].over, false);
  assert.strictEqual(d[5].future, true);
});

test('streak counts back from yesterday and ignores days before tracking', () => {
  const run = (items, first) => T.streak(T.days(items, plan, S, '2026-12-27'), '2026-12-27', first);
  assert.strictEqual(run([buy('2026-12-23', 900)], '2026-12-20'), 3);
  assert.strictEqual(run([buy('2026-12-25', 10)], '2026-12-25'), 2);
  assert.strictEqual(run([buy('2026-12-27', 900)], '2026-12-20'), 7, 'today is still open');
  assert.strictEqual(run([], null), 0);
});

test('pace: projection and the day the money runs out', () => {
  const h = T.days([buy('2026-12-20', 1000)], plan, S, '2026-12-24');
  const p = T.pace(h, 3100, '2026-12-24');
  assert.strictEqual(p.perDay, 200);
  assert.strictEqual(p.projected, 6200);
  assert.strictEqual(p.runsOut, '2027-01-04');
  assert.strictEqual(T.pace(h, 3100, '2026-12-22'), null, 'too early to say');
  assert.strictEqual(T.pace(T.days([], plan, S, '2026-12-24'), 3100, '2026-12-24').runsOut, null);
});

test('shops add up under one name', () => {
  const s = T.shops([buy(S, 10, 'ZARA 001'), buy(S, 15, 'Zara'), buy(S, 20, 'Noon')]);
  assert.deepStrictEqual(s.map(x => [x.total, x.count]), [[25, 2], [20, 1]]);
});

test('repeating charges: monthly and steady only, and not ones you listed', () => {
  const items = [buy('2026-10-05', 22, 'Spotify'), buy('2026-11-05', 22, 'Spotify'), buy('2026-12-05', 23, 'Spotify'),
    buy('2026-11-20', 50, 'Cafe'), buy('2026-11-23', 50, 'Cafe'), buy('2026-11-01', 100, 'Zara'), buy('2026-12-01', 400, 'Zara')];
  assert.deepStrictEqual(T.repeating(items, {}).map(r => [r.name, r.amount, r.last]), [['Spotify', 23, '2026-12-05']]);
  assert.strictEqual(T.repeating(items, { subs: [{ name: 'Spotify', amount: 23 }] }).length, 0);
  assert.strictEqual(T.repeating(items, { notSubs: ['spotify'] }).length, 0);
});

const tx = (id, date, value, merchant, more = {}) => Object.assign({ row: { id, raw_text: more.raw || null, edits: more.edits || {} }, parsed: { wallet: more.wallet },
  kind: 'expense', date, at: more.at || `${date}T10:00:00.000Z`, value, amount: value, currency: 'AED', merchant, category: 'other', split: null }, more);

test('tidy: a Tabby text for the first payment is not counted again', () => {
  const split = { id: 'x', by: 'tabby', total: 400, parts: 4 };
  const list = T.tidy([tx('a', S, 100, 'Zara', { split }), tx('b', S, 100, 'TABBY', { raw: 'AED 100 paid at TABBY' }), tx('c', S, 100, 'TABBY', { raw: 'AED 100 paid at TABBY' })]);
  assert.deepStrictEqual(list.map(t => t.kind), ['expense', 'ignored', 'expense']);
  const kept = T.tidy([tx('a', S, 100, 'Zara', { split }), tx('b', S, 100, 'TABBY', { raw: 'at TABBY', edits: { kind: 'expense' } })]);
  assert.deepStrictEqual(kept.map(t => t.kind), ['expense', 'expense']);
});

test('tidy: one tap seen by Apple Pay and the bank', () => {
  const w = (at) => tx('w', S, 45, 'Costa', { raw: 'Apple Pay: 45 at Costa', wallet: true, at });
  const sms = () => tx('s', S, 45, 'COSTA 12', { raw: 'AED 45 spent at COSTA 12', at: `${S}T10:03:00+00:00` });
  assert.deepStrictEqual(T.tidy([w(`${S}T10:00:00.000Z`), sms()]).map(t => t.kind), ['ignored', 'expense']);
  assert.deepStrictEqual(T.tidy([w(`${S}T12:00:00.000Z`), sms()]).map(t => t.kind), ['expense', 'expense']);
});

test('doubles: typed and texted, or charged twice', () => {
  const day = L.addDays(S, 3);
  const pair = T.doubles([tx('m', S, 90, 'Blue Door'), tx('t', S, 90, 'BD TRADING', { raw: 'x' })], {}, day);
  assert.deepStrictEqual(pair.map(d => [d.drop.row.id, d.keep.row.id, d.typed]), [['m', 't', true]]);
  assert.strictEqual(T.doubles([tx('m', S, 90, 'A'), tx('t', S, 90, 'B', { raw: 'x' })], { dismissed: ['m+t'] }, day).length, 0);
  assert.strictEqual(T.doubles([tx('m', S, 90, 'A'), tx('n', S, 90, 'A')], {}, day).length, 0);           // both typed by you
  assert.strictEqual(T.doubles([tx('a', S, 90, 'A', { raw: 'x' }), tx('b', S, 90, 'B', { raw: 'y' })], {}, day).length, 0);
  assert.strictEqual(T.doubles([tx('a', S, 90, 'A', { raw: 'x' }), tx('b', S, 90, 'A', { raw: 'y', at: `${S}T11:00:00Z` })], {}, day)[0].drop.row.id, 'b');
});

test('rises: a subscription charging more than the plan', () => {
  const subs = [{ id: 'n', name: 'Netflix', amount: 45 }, { id: 'v', name: 'du', amount: 300, varies: true }];
  const list = [tx('a', S, 56, 'Netflix'), tx('b', S, 420, 'du')];
  assert.deepStrictEqual(T.rises(list, { subs }, S).map(r => [r.sub.id, r.now, r.key]), [['n', 56, 'n:56']]);
  assert.strictEqual(T.rises(list, { subs, dismissed: ['n:56'] }, S).length, 0);
  assert.strictEqual(T.rises([tx('a', S, 46, 'Netflix')], { subs }, S).length, 0);
});

test('recap of a finished pay period', () => {
  const items = [1, 2, 3, 4, 5].map(n => tx(`i${n}`, L.addDays(S, n), 100, 'Shop'));
  const r = T.recap(items, { salary: 3000, payday: 20 }, S);
  assert.deepStrictEqual([r.spent, r.left, r.top.category, r.top.amount], [500, 2500, 'other', 500]);
  assert.ok(r.inside > 20);
  assert.strictEqual(T.recap(items.slice(1), { salary: 3000, payday: 20 }, S), null);
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
