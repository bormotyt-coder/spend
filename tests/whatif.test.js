// Run: node tests/whatif.test.js
const assert = require('assert');
const W = require('../whatif.js'), L = require('../plan.js'), T = require('../stats.js'), G = require('../game.js');
let passed = 0;
const test = (name, run) => { try { run(); passed++; console.log(`  ✓ ${name}`); } catch (e) { process.exitCode = 1; console.log(`  ✗ ${name}\n    ${e.stack}`); } };
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} should be ${b}`);
let n = 0;
const buy = (date, value, category = 'dining', more) => Object.assign({ date, at: `${date}T10:00:00Z`, value, amount: value, currency: 'AED', category, kind: 'expense', merchant: 'x', note: '', parsed: {}, row: { id: `r${++n}`, source: 'manual', edits: {} } }, more);
const S = { payday: 20, salary: 3100, debts: [], subs: [], goals: [] };   // 20 Dec to 19 Jan is 31 days
const on = '2026-12-20', opts = { today: on, payday: 20, cardDay: 21 };

test('outlook: this period and the next, as they stand', () => {
  const o = W.outlook([buy(on, 100)], S, on, 3);
  assert.deepStrictEqual(o.map(p => [p.start, p.days]), [['2026-12-20', 31], ['2027-01-20', 31], ['2027-02-20', 28]]);
  near(o[0].money, 3000); near(o[1].daily, 100); near(o[2].daily, 3100 / 28);
  assert.strictEqual(W.outlook([], { payday: 20 }, on), null);
});
test('buy: now, split and saved up each hit the right periods', () => {
  const o = W.outlook([], S, on), { ways } = W.buy(o, 620, Object.assign({ parts: 4, months: 2 }, opts));
  const [now, split, save] = ways;
  near(now.daily[0], 80); near(now.daily[1], 100);
  near(split.daily[0], 95); near(split.daily[3], 95); near(split.daily[4], 3100 / 30 );
  near(save.daily[0], 100); near(save.daily[1], 90); near(save.daily[2], (3100 - 310) / 28); near(save.daily[3], 100);
  assert.strictEqual(save.by, '2027-02-20');
  assert.strictEqual(now.low.k, 0);
});
test('buy: one payment wins when it hardly shows, otherwise the gentlest that fits', () => {
  const o = W.outlook([], S, on), best = (price, more) => W.buy(o, price, Object.assign({ parts: 4, months: 3 }, opts, more)).best;
  assert.strictEqual(best(300), 'now');
  assert.strictEqual(best(3000), 'split');
  assert.strictEqual(best(3000, { months: 5 }), 'save');
  assert.strictEqual(best(50000), null);
  assert.strictEqual(W.buy(o, 5000, Object.assign({ parts: 4, months: 3 }, opts)).ways[0].fits, false);
});
test('split parts add up to the price', () => {
  const [, split, save] = W.buy(W.outlook([], S, on), 100, Object.assign({ parts: 3, months: 3 }, opts)).ways;
  near(split.costs.reduce((a, c) => a + c, 0), 100);
  assert.ok(save.costs.reduce((a, c) => a + c, 0) >= 100);
});
test('usual: averages finished periods, or stretches this one', () => {
  const past = [0, 3, 6, 9, 12].map(d => buy(L.addDays('2026-11-20', d), 60, 'delivery'));
  assert.deepStrictEqual(W.usual([...past, buy(on, 999, 'delivery')], S, on), [{ category: 'delivery', each: 300 }]);
  const u = W.usual([buy('2026-12-25', 100, 'fun'), buy('2026-12-25', 500, 'loans')], S, '2026-12-29');
  assert.strictEqual(u.length, 1); near(u[0].each, 310);
});
test('cut: spending and subscriptions, a year on', () => {
  const c = W.cut([{ category: 'fun', each: 200 }], [{ id: 'a', amount: 30, every: 'month' }, { id: 'b', amount: 120, every: 'year' }], { fun: .5 }, ['a', 'b']);
  near(c.year, 1200 + 360 + 120); near(c.month, 140); near(c.day, 1680 / 365);
});
test('a typed purchase and its bank text count once, and keep your category', () => {
  const typed = (more) => buy(on, 45, 'fun', Object.assign({ merchant: 'Zuma', row: { id: `t${++n}`, source: 'manual', edits: { category: 'fun' } } }, more));
  const text = (more) => buy(on, 45, 'dining', Object.assign({ merchant: 'ZUMA DUBAI', row: { id: `s${++n}`, source: 'sms', raw_text: 'AED 45 at ZUMA DUBAI', edits: {} } }, more));
  let [a, b] = T.tidy([typed(), text()]);
  assert.deepStrictEqual([a.kind, b.kind, b.category], ['ignored', 'expense', 'fun']);
  [a, b] = T.tidy([typed({ merchant: 'Cinema' }), text()]);
  assert.deepStrictEqual([a.kind, b.kind], ['expense', 'expense']);                 // different shops: you're asked instead
  [a, b] = T.tidy([typed({ merchant: '' }), text({ date: '2026-12-21' })]);
  assert.strictEqual(a.kind, 'ignored');
  [a, b] = T.tidy([typed(), text({ date: '2026-12-23' })]);
  assert.strictEqual(a.kind, 'expense');
  const x = typed(), y = text();
  T.tidy([x, y], { dismissed: [[x.row.id, y.row.id].sort().join('+')] });
  assert.strictEqual(x.kind, 'expense');                                            // you said both are right
  const list = T.tidy([typed(), text(), text()]);
  assert.strictEqual(list.filter(t => t.kind === 'expense').length, 2);             // one text can't stand for two
});
test('story: tells a finished period and one still running', () => {
  const items = [buy('2026-11-21', 50), buy('2026-11-22', 50), buy('2026-11-23', 50), buy('2026-11-24', 50), buy('2026-11-24', 50, 'fun'),
    buy('2026-12-20', 300, 'fun', { merchant: 'Bar' }), buy('2026-12-21', 40), buy('2026-12-21', 20), buy('2026-12-22', 20), buy('2026-12-23', 20, 'fun', { merchant: 'Bar' })];
  const s = T.story(items, S, '2026-12-20', '2026-12-24');
  assert.deepStrictEqual([s.running, s.spent, s.count, s.before], [true, 400, 5, 250]);
  assert.strictEqual(s.cats[0].category, 'fun'); near(s.cats[0].share, .8);
  assert.strictEqual(s.shop.count, 3); assert.strictEqual(s.biggest.value, 300);
  assert.deepStrictEqual([s.inside, s.judged, s.days.length, s.days[0].over, s.none], [4, 5, 5, true, 1]);
  assert.deepStrictEqual(s.change, { category: 'fun', diff: 270 });
  assert.strictEqual(T.story(items, S, '2026-10-20', '2026-12-24'), null);
  assert.strictEqual(T.story(items, S, '2026-11-20', '2026-12-24').running, false);
});
test('coins: earned by good days and wins, spent in the shop', () => {
  const s = Object.assign({ game: Object.assign({}, G.EMPTY, { who: 'fox', since: on, log: { 'quest:x': { xp: 40 } } }) }, S);
  const r = G.read([buy(on, 5)], s, '2026-12-22');
  assert.strictEqual(r.coins, 50 + 20 + 30);
  assert.deepStrictEqual(r.places, ['home', 'arcade']);
  const g = Object.assign({}, s.game, G.purchase(s.game, 'outfit', 'beanie', r.coins));
  assert.deepStrictEqual([g.owned, g.paid, g.wear], [['outfit:beanie'], 40, { head: 'beanie' }]);
  assert.strictEqual(G.read([buy(on, 5)], Object.assign({}, s, { game: g }), '2026-12-22').coins, 60);
  assert.strictEqual(G.purchase(g, 'outfit', 'beanie', 999), null);                 // already yours
  assert.strictEqual(G.purchase(g, 'outfit', 'crown', 60), null);                   // can't afford it
  assert.deepStrictEqual(G.use(g, 'outfit', 'beanie').wear, {});
  assert.deepStrictEqual(G.use(g, 'wall', 'match'), { wall: 'match' });
  assert.ok(G.owns(g, 'floor', 'match') && !G.owns(g, 'floor', 'tiles'));
});
test('a milestone opens a place, once', () => {
  const s = Object.assign({}, S, { debts: [{ id: 'a', type: 'bnpl', name: 'Phone', amount: 50, every: 'month', next: '2026-10-21', count: 2 }], game: Object.assign({}, G.EMPTY, { who: 'fox', since: on }) });
  const a = G.advance([buy(on, 5)], s, '2026-12-22');
  assert.deepStrictEqual(a.news.filter(x => x.type === 'place').map(x => x.id), ['camp']);
  s.game = a.game;
  assert.strictEqual(G.advance([buy(on, 5)], s, '2026-12-22'), null);
});
console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
