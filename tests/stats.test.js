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

test('flow: every dirham of the salary is on one line', () => {
  const settings = { payday: 20, salary: 10000, savings: 1000, fixed: { bills: 500 }, debts: [{ amount: 2000, every: 'month', next: '2026-12-21', count: 5 }] };
  const items = [buy(S, 300, 'A', 'dining'), buy(S, 700, 'B', 'bills'), buy(S, 100, 'C', 'fun'), { ...buy(S, 40, 'C', 'fun'), kind: 'refund' }];
  const f = T.flow(items, settings, S);
  assert.deepStrictEqual(f.lines.map(x => [x.id, x.value]), [['savings', 1000], ['loans', 2000], ['bills', 700], ['dining', 300], ['fun', 60], ['left', 5940]]);
  assert.strictEqual(f.lines.at(-1).value, L.today(items, settings, '2026-12-25').leftInPeriod);     // the same as Home
  const many = ['dining', 'fun', 'groceries', 'transport', 'shopping', 'travel', 'health', 'home', 'cash', 'other'].map((c, n) => buy(S, 100 - n, 'x', c));
  const g = T.flow(many, settings, S);
  assert.ok(g.lines.length <= 9 && g.lines.some(x => x.id === 'rest'));
  assert.ok(Math.abs(g.lines.reduce((a, x) => a + x.value, 0) - 10000) < 0.01);
  assert.strictEqual(T.flow([buy(S, 9000, 'x', 'travel')], settings, S).over, 2500);
  assert.deepStrictEqual(T.flow([buy(S, 90, 'x', 'travel')], { payday: 20 }, S), { salary: 0, total: 90, over: 0, lines: [{ id: 'travel', category: 'travel', value: 90 }] });
});

test('flow: money gone before you logged it has its own line', () => {
  const settings = { payday: 20, salary: 10000, calib: { period: S, at: `${S}T09:00:00Z`, date: S, balance: 4000 } };
  const f = T.flow([], settings, S);
  assert.deepStrictEqual(f.lines.map(x => [x.id, x.value]), [['unlogged', 6000], ['left', 4000]]);
  const items = [buy('2026-12-22', 500, 'A', 'dining')];
  assert.strictEqual(T.flow(items, settings, S).lines.at(-1).value, L.today(items, settings, '2026-12-25').leftInPeriod);
});

test('goal pace: judged on what you really put in', () => {
  const goal = (deposits, more) => Object.assign({ target: 6000, saved: 0, by: '2027-05-19', since: '2026-12-20', deposits }, more);   // five pay periods
  const put = (date, amount) => ({ date, amount });
  assert.strictEqual(T.goalPace(goal([]), '2027-01-05', 20).status, 'new');
  assert.strictEqual(T.goalPace(goal([]), '2027-02-05', 20).status, 'risk');
  const ok = T.goalPace(goal([put('2026-12-22', 1200), put('2027-01-22', 1200)]), '2027-02-05', 20);
  assert.deepStrictEqual([ok.status, ok.end], ['ok', '2027-04-20']);
  const slow = T.goalPace(goal([put('2026-12-22', 600), put('2027-01-22', 600)]), '2027-02-05', 20);
  assert.deepStrictEqual([slow.status, slow.end], ['risk', '2027-09-20']);
  assert.strictEqual(T.goalPace(goal([put('2026-12-22', 1200)]), '2027-01-25', 20).status, 'ok');              // this period's share isn't late yet
  assert.strictEqual(T.goalPace(goal([put('2026-12-22', 6000)]), '2027-01-25', 20).status, 'done');
  assert.strictEqual(T.goalPace(goal([put('2026-12-22', 10)]), '2027-06-01', 20).status, 'missed');
  assert.strictEqual(T.goalPace(goal([], { since: undefined }), '2027-01-05', 20).status, 'new');
});

test('debt line: falls to zero as payments are made', () => {
  const debts = [{ amount: 100, every: 'month', next: '2027-01-21', count: 2 }, { amount: 50, every: 'month', next: '2026-12-21', count: 4 }];
  assert.deepStrictEqual(T.debtLine(debts, '2027-01-05', 20), [{ date: '2027-01-05', left: 350 }, { date: '2027-01-19', left: 350 },
    { date: '2027-02-19', left: 200 }, { date: '2027-03-19', left: 50 }, { date: '2027-03-21', left: 0 }]);
  assert.deepStrictEqual(T.debtLine([], '2027-01-05', 20), [{ date: '2027-01-05', left: 0 }]);
});

test('debts: progress, and paying one off early', () => {
  const d = { id: 'a', amount: 100, every: 'month', next: '2026-10-21', count: 6 };
  assert.deepStrictEqual(T.progress(d, '2027-01-10'), { total: 6, paid: 3 });
  const done = T.settle(d, '2027-01-10', 20);
  assert.strictEqual(L.debtStatus(done, '2027-01-10').left, 0);
  assert.strictEqual(L.asides({ payday: 20, debts: [done] }, '2026-12-20').loans, 100);   // this period's payment was real
  assert.strictEqual(L.asides({ payday: 20, debts: [done] }, '2027-01-20').loans, 0);
  const unpaid = T.settle({ ...d, next: '2027-01-21' }, '2027-01-10', 20);
  assert.strictEqual(L.debtStatus(unpaid, '2027-01-10').left, 0);
  assert.strictEqual(L.asides({ payday: 20, debts: [unpaid] }, '2026-12-20').loans, 0);
});
test('a subscription finds its real charges', () => {
  const t = (date, merchant, value) => ({ date, merchant, value, kind: 'expense', row: {} });
  const c = T.charges([t('2026-11-03', 'NETFLIX.COM', 39), t('2026-12-03', 'Netflix', 56), t('2026-12-04', 'Netflix gift', 500), t('2026-12-05', 'Zara', 56)], { name: 'Netflix', amount: 56 });
  assert.deepStrictEqual([c.list.length, c.last, c.total], [2, '2026-12-03', 95]);
});
console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
