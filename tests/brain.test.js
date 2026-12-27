// Run: node tests/brain.test.js
const assert = require('assert');
const B = require('../brain.js'), P = require('../parser.js'), L = require('../plan.js');
let passed = 0;
const test = (name, run) => { try { run(); passed++; console.log(`  ✓ ${name}`); } catch (e) { process.exitCode = 1; console.log(`  ✗ ${name}\n    ${e.stack}`); } };
let n = 0;
const buy = (date, value, merchant, category, more) => Object.assign({ date, at: `${date}T10:00:00Z`, value, amount: value, currency: 'AED', category, kind: 'expense', merchant, note: '', account: 'debit', parsed: {}, row: { id: `${String(++n).padStart(8, '0')}-aaaa`, source: 'manual', edits: { amount: value, merchant, category } } }, more);
const settings = (more) => Object.assign({ currency: 'AED', payday: 20, cardDay: 21, salary: 10000, savings: 1000, fixed: { bills: 500, family: 0 }, rules: {}, limits: { fun: 300 }, watch: ['fun'], debts: [{ id: 'loan1', type: 'loan', name: 'Car', amount: 1000, every: 'month', next: '2027-01-18', count: 6, match: '' }], subs: [{ id: 'sub1', name: 'Films', amount: 40, every: 'month', next: '2027-01-05', match: '' }], goals: [{ id: 'g1', name: 'Trip', target: 3000, saved: 500, by: '2027-06-20', deposits: [] }], defaultAccount: 'debit', theme: 'lagoon', mode: 'auto', tone: 'blunt' }, more);
const items = () => [buy('2026-12-26', 50, 'Green Grocer Marina', 'other'), buy('2026-12-25', 80, 'Pizza Place', 'dining'), buy('2026-12-24', 20, 'Green Grocer City', 'groceries'), buy('2026-12-10', 300, 'Shoe Shop', 'shopping')];
const ctx = (more, list) => ({ items: list || items(), settings: settings(more), today: '2026-12-27', categories: P.CATEGORIES.map(([id, name]) => ({ id, name })), newId: () => 'new1', atNoon: (d) => `${d}T08:00:00.000Z`, money: (x, cur = 'AED') => `${cur} ${x}`, day: (d) => d });
const schema = (name) => B.TOOLS.find(t => t.name === name).input_schema;

test('every tool is well formed and none can delete', () => {
  assert.strictEqual(new Set(B.TOOLS.map(t => t.name)).size, B.TOOLS.length);
  for (const t of B.TOOLS) { assert.ok(/^[a-z_]+$/.test(t.name) && t.description); for (const r of t.input_schema.required) assert.ok(t.input_schema.properties[r], r); assert.ok(!/delete|remove|reset/.test(t.name)); }
});
test('input is checked before anything runs', () => {
  const add = schema('add_purchase'), ok = (x) => assert.strictEqual(B.wrong(x, add), null), no = (x, why) => assert.match(String(B.wrong(x, add)), why);
  ok({ amount: 35 }); ok({ amount: 35, shop: 'Cafe', date: '2026-12-26' });
  no({}, /missing/); no({ amount: '35' }, /number/); no({ amount: 0 }, /range/); no({ amount: -5 }, /range/); no({ amount: NaN }, /number/); no({ amount: 5, date: '2026-02-31' }, /real date/); no({ amount: 5, kind: 'gift' }, /one of/); no({ amount: 5, admin: true }, /field/); no(null, /object/); no([], /object/);
  assert.match(B.wrong({ ids: Array(51).fill('x') }, schema('change_purchases')), /too many/);
  no(JSON.parse('{"amount":5,"__proto__":1}'), /field/);
});
test('snapshot: the app’s own figures, with no raw texts', () => {
  const list = items(); list[0].row.raw_text = 'SECRET BANK TEXT'; const c = ctx({}, list), s = B.snapshot(c), st = L.today(list.filter(t => t.date >= '2026-12-20'), c.settings, c.today);
  assert.strictEqual(s.pay_period.from, '2026-12-20'); assert.strictEqual(s.pay_period.days_left_with_today, 24);
  assert.ok(Math.abs(s.daily_amount.amount_for_today - st.daily) < .01);
  assert.deepStrictEqual(s.spent_this_period, { dining: 80, other: 50, groceries: 20 }); assert.deepStrictEqual(s.spent_last_period, { shopping: 300 });
  assert.strictEqual(s.debts[0].payments_left, 6); assert.ok(!JSON.stringify(s).includes('SECRET'));
  assert.strictEqual(typeof B.snapshot(ctx({ salary: null })).daily_amount, 'string');
});
test('looking up: search, totals and what-ifs', () => {
  const c = ctx(), f = B.look('find_purchases', { text: 'green grocer' }, c);
  assert.strictEqual(f.found, 2); assert.strictEqual(f.total, 70);
  assert.deepStrictEqual(B.look('find_purchases', { sort: 'largest', limit: 1 }, c).purchases.map(p => p.shop), ['Shoe Shop']);
  assert.deepStrictEqual(B.look('totals', { group_by: 'period', from: '2026-11-20' }, c).groups, [{ period: '2026-11-20', total: 300, purchases: 1 }, { period: '2026-12-20', total: 150, purchases: 3 }]);
  assert.strictEqual(B.look('what_if_buy', { price: 600 }, c).ways.length, 3);
  assert.strictEqual(B.look('what_if_cut', { cancel: ['sub1'] }, c).keeps.a_year, 480);
  assert.ok(B.look('what_if_cut', { cancel: ['nope'] }, c).error); assert.ok(B.look('totals', { group_by: 'day', category: 'nope' }, c).error);
});
test('totals take refunds off', () => assert.strictEqual(B.look('totals', { group_by: 'category' }, ctx({}, [buy('2026-12-26', 100, 'A', 'shopping'), buy('2026-12-26', 30, 'A', 'shopping', { kind: 'refund' })])).total, 70));
test('adding: a plain purchase is instant, a split one is not', () => {
  const p = B.prepare('add_purchase', { amount: 35, shop: 'Cafe', category: 'dining' }, ctx());
  assert.ok(p.instant && !p.settings); assert.deepStrictEqual(p.rows[0].add.edits, { amount: 35, currency: 'AED', merchant: 'Cafe', kind: 'expense', category: 'dining' });
  const q = B.prepare('add_purchase', { amount: 400, shop: 'Shoes', category: 'shopping', paid_with: 'tabby' }, ctx());
  assert.ok(!q.instant); assert.strictEqual(q.rows[0].add.edits.amount, 100); assert.strictEqual(q.rows[0].add.edits.bnpl.id, q.settings.debts[1].id); assert.strictEqual(q.settings.debts[1].count, 3); assert.strictEqual(q.settings.debts.length, 2);
});
test('adding: twice, in the future, or in a wrong currency is refused', () => {
  assert.match(B.prepare('add_purchase', { amount: 80, date: '2026-12-26' }, ctx()).error, /already/);
  assert.ok(B.prepare('add_purchase', { amount: 80, date: '2026-12-26', even_if_similar: true }, ctx()).instant);
  assert.ok(B.prepare('add_purchase', { amount: 9, date: '2026-12-28' }, ctx()).error); assert.ok(B.prepare('add_purchase', { amount: 9, currency: 'dirhams' }, ctx()).error); assert.ok(B.prepare('add_purchase', { amount: 9, category: 'nope' }, ctx()).error);
});
test('changing: always asks, by exact id, and keeps the rest', () => {
  const c = ctx(), id = c.items[1].row.id.slice(0, 8), p = B.prepare('change_purchases', { ids: [id], category: 'fun', amount: 90 }, c);
  assert.ok(!p.instant); assert.deepStrictEqual(p.rows, [{ id: c.items[1].row.id, patch: { edits: { amount: 90, merchant: 'Pizza Place', category: 'fun' } } }]); assert.match(p.lines.join(), /AED 80 → AED 90/);
  assert.strictEqual(c.items[1].row.edits.amount, 80, 'nothing changes until it is applied');
  assert.ok(B.prepare('change_purchases', { ids: ['0000'], category: 'fun' }, c).error); assert.ok(B.prepare('change_purchases', { ids: [id] }, c).error);
  assert.ok(B.prepare('change_purchases', { ids: c.items.map(t => t.row.id.slice(0, 8)), amount: 5 }, c).error);
  c.items[1].split = { id: 'x', by: 'tabby', total: 320, parts: 4 }; assert.ok(B.prepare('change_purchases', { ids: [id], amount: 5 }, c).error);
});
test('filing a shop covers its branches and clears older choices', () => {
  const c = ctx(), p = B.prepare('always_file', { shop: 'Green Grocer', category: 'groceries' }, c);
  assert.deepStrictEqual(p.settings.rules, { 'green grocer': 'groceries', 'green grocer marina': 'groceries', 'green grocer city': 'groceries' });
  assert.strictEqual(p.rows.length, 1); assert.ok(!('category' in p.rows[0].patch.edits)); assert.match(p.lines[1], /^1 past/);
  assert.ok(B.prepare('always_file', { shop: 'a', category: 'groceries' }, c).error);
});
test('plans: add and change debts, subscriptions, goals, limits and income', () => {
  const c = ctx(), go = (name, input) => B.prepare(name, input, c);
  assert.deepStrictEqual(go('set_limit', { category: 'dining', amount: 500 }).settings.limits, { fun: 300, dining: 500 });
  const d = go('save_debt', { id: 'loan1', months_left: 3 }).settings.debts[0]; assert.strictEqual(L.debtStatus(d, c.today).left, 3); assert.strictEqual(d.next.slice(8), '18'); assert.strictEqual(d.amount, 1000);
  assert.match(go('save_debt', { name: 'TV' }).error, /amount, type, months_left/); assert.ok(go('save_debt', { id: 'nope', amount: 1 }).error);
  assert.strictEqual(go('save_subscription', { name: 'Music', amount: 20, next: '2027-01-09' }).settings.subs.length, 2); assert.strictEqual(go('save_subscription', { id: 'sub1', amount: 45 }).settings.subs[0].amount, 45);
  assert.strictEqual(L.goalSaved(go('save_goal', { id: 'g1', put_in: 200 }).settings.goals[0]), 700); assert.deepStrictEqual(c.settings.goals[0].deposits, []); assert.ok(go('save_goal', { name: 'X', target: 5, by: '2020-01-01' }).error);
  assert.deepStrictEqual(go('set_income', { bills: 600 }).settings, { fixed: { bills: 600, family: 0 } }); assert.ok(go('set_income', {}).error);
  assert.ok(go('change_app', { watch: ['nope'] }).error); assert.ok(go('wipe', {}).error);
  for (const type of ['cardbill']) assert.ok(B.prepare('save_debt', { id: 'c', amount: 1 }, ctx({ debts: [{ id: 'c', type, name: 'Card', amount: 5 }] })).error);
});
test('undo puts back only what it changed', () => {
  const before = [{ id: 'a', n: 1 }, { id: 'b', n: 2 }], after = [{ id: 'a', n: 9 }, { id: 'b', n: 2 }, { id: 'c', n: 3 }];
  assert.deepStrictEqual(B.revert([{ n: 9, id: 'a' }, { id: 'b', n: 7 }, { id: 'c', n: 3 }, { id: 'd', n: 4 }], before, after), [{ id: 'a', n: 1 }, { id: 'b', n: 7 }, { id: 'd', n: 4 }]);
  assert.deepStrictEqual(B.revert({ x: 5, y: 1, z: 2 }, { y: 1 }, { x: 5, y: 1 }), { y: 1, z: 2 }); assert.strictEqual(B.revert(9, 5, 9), 5);
  assert.deepStrictEqual(B.revert([{ id: 'c' }], [], [{ id: 'c' }]), []); assert.deepStrictEqual(B.revert(['fun'], ['dining'], ['fun']), ['dining']);
});
test('cost adds up each kind of token', () => { assert.ok(Math.abs(B.cost({ input_tokens: 1e6, output_tokens: 1e5, cache_read_input_tokens: 1e6, cache_creation_input_tokens: 0 }) - 3.1) < 1e-9); assert.strictEqual(B.cost(null), 0); });
test('puts things on ice, and knows about them', () => {
  const c = ctx(), got = B.prepare('sleep_on_it', { name: ' Shoes ', price: 600 }, c);
  assert.deepStrictEqual(got.settings.wishes, [{ id: 'new1', name: 'Shoes', amount: 600, on: '2026-12-27', until: '2026-12-30', state: 'waiting' }]);
  assert.ok(!got.instant && got.lines.length === 2);
  assert.ok(B.prepare('sleep_on_it', { name: '  ', price: 600 }, c).error);
  assert.ok(B.wrong({ name: 'x', price: 0 }, schema('sleep_on_it')) && B.wrong({ name: 'x', price: 5, days: 90 }, schema('sleep_on_it')));
  const snap = B.snapshot(ctx({ wishes: [...got.settings.wishes, { id: 'z', name: 'Hat', amount: 5, on: '2026-12-01', until: '2026-12-02', state: 'skipped' }], accounts: { debit: { balance: 4000, at: '2026-12-26T00:00:00Z', date: '2026-12-26' } } }, items().map((t, i) => i ? t : Object.assign(t, { worth: false }))));
  assert.deepStrictEqual(snap.on_ice, [{ name: 'Shoes', price: 600, ask_again_on: '2026-12-30' }]);
  assert.strictEqual(snap.worth_it_last_90_days.not_worth_it, 50);
  assert.strictEqual(snap.latest_purchases[0].worth_it, false);
  assert.ok(Number.isFinite(snap.debit_forecast_at_their_usual_pace.lowest));
  assert.strictEqual(B.snapshot(ctx()).worth_it_last_90_days, null);
});

console.log(`${passed} passed`);
