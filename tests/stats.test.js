// Run with:  node tests/stats.test.js
// All figures are invented.
'use strict';
const assert = require('assert');
const T = require('../stats.js');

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

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
