// Run: node tests/game.test.js
const assert = require('assert');
const G = require('../game.js'), L = require('../plan.js');
let passed = 0;
const test = (name, run) => { try { run(); passed++; console.log(`  ✓ ${name}`); } catch (e) { process.exitCode = 1; console.log(`  ✗ ${name}\n    ${e.stack}`); } };
let n = 0;
const buy = (date, value, category = 'dining', more) => Object.assign({ date, value, amount: value, category, kind: 'expense', merchant: 'x', row: { id: ++n, source: 'manual' } }, more);
const S = '2026-12-20';
const play = (more, game) => Object.assign({ payday: 20, salary: 3100, watch: ['delivery'], debts: [], goals: [], game: Object.assign({}, G.EMPTY, { who: 'fox', since: S }, game) }, more);   // 100 a day
const over = (days, from = S) => days.map(d => buy(L.addDays(from, d), 400));

test('levels: 0, 50, 150, 300, 500', () => {
  assert.deepStrictEqual([1, 2, 3, 4, 5].map(G.need), [0, 50, 150, 300, 500]);
  assert.deepStrictEqual([0, 49, 50, 149, 150].map(G.levelFor), [1, 1, 2, 2, 3]);
});

test('hearts: a day over costs one, two good days win one back', () => {
  const day = (i, result) => ({ date: L.addDays(S, i), result });
  const run = (s) => G.hearts([...s].map((c, i) => day(i, { g: 'good', o: 'over', '-': null }[c])), L.addDays(S, 99));
  assert.strictEqual(run('ggg').left, 5);
  assert.strictEqual(run('o').left, 4);
  assert.strictEqual(run('og').left, 4);
  assert.strictEqual(run('ogg').left, 5);
  assert.strictEqual(run('ogog').left, 3);
  assert.strictEqual(run('ooooooo').left, 0);
  assert.deepStrictEqual([run('ooooogg').left, run('ooooogg').comeback], [1, false]);
  assert.deepStrictEqual([run('ooooogggggggggg').left, run('ooooogggggggggg').comeback], [5, true]);
  assert.strictEqual(run('gg-g').streak, 3);                                      // a day that can't be judged doesn't break it
  assert.strictEqual(G.hearts([day(0, 'good')], S).good, 0);                     // today isn't won until it's over
  assert.strictEqual(G.hearts([day(0, 'over')], S).left, 4);                     // but it can already be lost
});

test('days: judged from the real daily amount, and only if you are logging', () => {
  const items = [buy(S, 50), buy('2026-12-21', 400)];
  const days = G.record(items, play(), '2027-01-05');
  assert.deepStrictEqual(days.slice(0, 3).map(d => d.result), ['good', 'over', 'good']);
  assert.strictEqual(days.find(d => d.date === '2026-12-27').result, 'good');
  assert.strictEqual(days.find(d => d.date === '2026-12-28').result, null);      // a week of nothing is untracked
  assert.strictEqual(G.record(items, play(null, { since: '2026-12-21' }), '2026-12-22').length, 2);
  assert.strictEqual(G.record(items, play({ salary: null }), '2026-12-22')[0].result, null);
});

test('advance: hands things out once', () => {
  const items = [buy(S, 50)], s = play();
  const a = G.advance(items, s, S);
  assert.deepStrictEqual(a.news.map(x => x.id || x.type), ['first']);
  assert.strictEqual(a.game.quest.kind, 'good');
  s.game = a.game;
  assert.strictEqual(G.advance(items, s, S), null);
  assert.strictEqual(G.advance(items, play(null, { who: null }), S), null);
  assert.strictEqual(G.advance(items, play(null, { on: false }), S), null);
});

test('advance: levels up, unlocks things and never takes a level back', () => {
  const s = play({ debts: [{ id: 'a', type: 'bnpl', name: 'Phone', amount: 50, every: 'month', next: '2026-10-21', count: 2 }] });
  const a = G.advance([buy(S, 20)], s, '2026-12-22');
  assert.deepStrictEqual(a.game.log['debt:a'], { xp: 200, on: '2026-12-22', text: 'Phone cleared' });
  assert.ok(a.news.some(x => x.type === 'level' && x.level === 3));              // 200 + 3 badges + 2 days = 295
  assert.deepStrictEqual(a.news.filter(x => x.type === 'item').map(x => x.id), ['rug', 'plant', 'trophy']);
  assert.ok(a.news.some(x => x.type === 'character' && x.id === 'cat'));
  assert.ok(a.game.badges.free);
  s.game = Object.assign({}, a.game, { level: 4 });
  assert.strictEqual(G.read([], s, '2026-12-22').level, 4);
  assert.strictEqual(G.read([], s, '2026-12-22').into, 0);
});

test('goals: only what you put in counts', () => {
  const goal = { id: 'g', name: 'Trip', target: 1000, saved: 300, by: '2027-06-01', deposits: [{ date: S, amount: 250 }] };
  const a = G.advance([], play({ goals: [goal] }), S);
  assert.deepStrictEqual(Object.keys(a.game.log), ['goal:g:50']);
  goal.deposits.push({ date: S, amount: 450 });
  assert.deepStrictEqual(Object.keys(G.advance([], play({ goals: [goal] }), S).game.log), ['goal:g:50', 'goal:g:75', 'goal:g:100']);
});

test('payday: a whole period in budget, really tracked', () => {
  const week = (v) => [0, 5, 10, 15, 20, 25, 30].map(d => buy(L.addDays(S, d), v));
  const won = (items, since) => !!G.advance(items, play(null, { since }), '2027-01-20').game.log[`payday:${S}`];
  assert.strictEqual(won(week(100), S), true);
  assert.strictEqual(won(week(600), S), false);
  assert.strictEqual(won([buy(S, 10)], S), false);                                // hardly anything logged
  assert.strictEqual(won(week(100), '2027-01-02'), true);
  assert.strictEqual(won(week(100), '2027-01-10'), false);                        // joined too late
  assert.strictEqual(!!G.advance(week(100), play(), '2027-01-19').game.log[`payday:${S}`], false);
});

test('quests: picked from your habits, and settled fairly', () => {
  const s = play({ watch: ['delivery'] }, { since: '2026-12-01' });
  const cap = { start: '2026-12-22', kind: 'cap', target: 100, category: 'delivery' };
  const state = (q, items, day) => G.questState(q, items, s, G.record(items, s, day), day);
  assert.strictEqual(state(cap, [buy('2026-12-23', 80, 'delivery')], '2026-12-25').done, false);
  assert.strictEqual(state(cap, [buy('2026-12-23', 80, 'delivery')], '2026-12-29').done, true);
  assert.strictEqual(state(cap, [buy('2026-12-23', 180, 'delivery')], '2026-12-25').broken, true);
  assert.strictEqual(state(cap, [], '2026-12-29').done, false);
  const skip = { start: '2026-12-22', kind: 'skip', target: 3, category: 'delivery' }, items = [buy('2026-12-23', 30, 'delivery')];
  assert.strictEqual(state(skip, items, '2026-12-26').now, 2);
  assert.strictEqual(state(skip, items, '2026-12-27').done, true);
  // Finished while the app was closed: still paid, and a new one starts.
  const g = play({ watch: ['delivery'] }, { since: '2026-12-22', quest: skip });
  const a = G.advance(items, g, '2026-12-30');
  assert.ok(a.game.log['quest:2026-12-22']);
  assert.strictEqual(a.game.quest.start, '2026-12-29');
});

test('quests: sized from what you usually spend', () => {
  const s = play({ watch: ['delivery'] }, { since: '2026-12-01' });
  const habit = [0, 4, 8, 12, 16, 20].map(d => buy(L.addDays('2026-12-01', d), 90, 'delivery'));
  const seen = new Set();
  for (let w = 4; w < 7; w++) { const q = G.newQuest(habit, Object.assign({}, s, { game: Object.assign({}, s.game, { since: L.addDays('2026-12-29', -w * 7) }) }), '2026-12-29'); seen.add(`${q.kind} ${q.target}`); }
  assert.deepStrictEqual([...seen].sort(), ['cap 100', 'good 5', 'skip 3']);
});

test('yesterday: reported once, the next day', () => {
  const s = play(null, { seen: S, badges: { first: S } });
  const a = G.advance([buy(S, 50)], s, '2026-12-21');
  assert.strictEqual(a.yesterday, 'good');
  s.game = a.game;
  assert.strictEqual(G.advance([buy(S, 50)], s, '2026-12-21'), null);
});

test('friendship: grows per character, and only so much a day', () => {
  let g = G.gameOf({ game: { who: 'fox' } });
  for (let i = 0; i < 9; i++) Object.assign(g, G.interact(g, 'pet', '2027-01-01'));
  assert.strictEqual(g.bond.fox, 5);                          // petting stops counting at 5
  Object.assign(g, G.interact(g, 'play', '2027-01-01', 30), {});
  Object.assign(g, G.interact(g, 'play', '2027-01-01', 90));
  assert.strictEqual(g.bond.fox, 15);                         // playing stops at 10
  assert.strictEqual(g.top, 90);
  Object.assign(g, G.interact(g, 'feed', '2027-01-01'));
  assert.deepStrictEqual([g.bond.fox, g.fed], [19, 1]);
  Object.assign(g, G.interact(g, 'pet', '2027-01-02'));       // a new day starts again
  assert.strictEqual(g.bond.fox, 20);
  assert.strictEqual(G.friendship(g).level, 2);
  assert.strictEqual(G.friendship(g, 'cat').level, 1);
  assert.ok(G.friendship({ who: 'fox', bond: { fox: 120 } }).top);
});
test('treats: three to start, one more for each good day, less what was eaten', () => {
  const items = [0, 1, 2, 3].map(d => buy(L.addDays('2026-12-20', d), 10));
  const r = (fed) => G.read(items, play(null, { since: '2026-12-20', fed }), '2026-12-24');
  assert.strictEqual(r(0).treats, 3 + r(0).good);
  assert.ok(r(0).good > 0);
  assert.strictEqual(r(2).treats, 1 + r(0).good);
  assert.strictEqual(r(99).treats, 0);
});
console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
