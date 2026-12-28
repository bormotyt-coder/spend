// What they get up to: every skit is complete, and the right ones come up.
const assert = require('assert');
const N = require('../antics.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`✓ ${name}`); };
const DAY = { hour: 14, date: 9, month: 6, weekday: 3, toPayday: 11, sincePayday: 20, mood: 'happy', good: true, none: false, streak: 0, place: 'home', hot: true, ramadan: false, eid: false, fasting: false, has: () => false };
const at = (x) => Object.assign({}, DAY, x);
const share = (c, group) => { const all = [...N.options(c)], sum = (l) => l.reduce((a, [, x]) => a + x, 0); return sum(all.filter(([id]) => N.ALL.get(id).when.in.split(' ').includes(group))) / sum(all); };
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('there are over a hundred, each with a reaction that says something', () => {
  assert.ok(N.ALL.size > 120);
  for (const s of N.ALL.values()) {
    assert.ok(s.poke.length, s.id);
    for (const p of s.poke) assert.ok(p.say && p.say.length <= 56, `${s.id}: ${p.say}`);
  }
});
test('no two reactions say the same thing', () => {
  const lines = [...N.ALL.values()].flatMap(s => s.poke.map(p => p.say));
  assert.strictEqual(new Set(lines).size, lines.length);
});
test('every one can come up at some point', () => {
  const met = new Set();
  for (const hour of [1, 7, 10, 13, 15, 18, 20, 23]) for (const mood of ['happy', 'worried', 'sad', 'calm']) for (const [date, month] of [[9, 6], [1, 6], [15, 12], [2, 12], [31, 12], [14, 2], [1, 4], [30, 10]])
    for (const toPayday of [0, 1, 5, 11, 29]) for (const weekday of [1, 3, 5, 6]) for (const place of ['home', 'beach', 'camp', 'arcade', 'rooftop']) for (const holy of [{}, { ramadan: true }, { eid: true }])
      for (const id of N.options(at(Object.assign({ hour, mood, date, month, toPayday, sincePayday: 30 - toPayday, weekday, place, good: mood === 'happy', none: true, streak: 5, big: true, has: () => true }, holy))).keys()) met.add(id);
  assert.deepStrictEqual([...N.ALL.keys()].filter(id => !met.has(id)), []);
});
test('60 openings in a row on an ordinary afternoon show no repeat until the pool runs dry', () => {
  const random = seeded(7), seen = [], size = N.options(DAY).size;
  assert.ok(size >= 45, String(size));
  for (let i = 0; i < Math.min(size, N.KEEP); i++) { const id = N.choose(DAY, seen, random); assert.ok(!seen.includes(id), `${id} again after ${i}`); seen.push(id); }
});
test('once everything has been seen, the one from longest ago comes first', () => {
  const ids = [...N.options(DAY).keys()], id = N.choose(DAY, ids, () => .5);
  assert.ok(ids.indexOf(id) < ids.length / 4 + 1);
});
test('it follows the money', () => {
  assert.ok(share(at({ mood: 'sad', good: false }), 'over') > .4);
  assert.ok(share(at({ mood: 'worried', good: false }), 'close') > .3);
  assert.strictEqual(share(at({ mood: 'sad', good: false }), 'good'), 0);
  assert.strictEqual(share(at({ good: true }), 'over'), 0);
});
test('it follows the clock and the calendar', () => {
  assert.ok(share(at({ hour: 7 }), 'morning') > .3);
  assert.strictEqual(share(at({ hour: 15 }), 'morning'), 0);
  assert.ok(share(at({ hour: 23, mood: 'sleep', good: false }), 'night') > .6);
  assert.ok(share(at({ toPayday: 0, sincePayday: 0 }), 'payday') > .35);
  assert.ok(N.options(at({ date: 31, month: 12 })).has('fireworks'));
  assert.ok(!N.options(at({ date: 31, month: 7 })).has('fireworks'));
});
test('it only mentions what you really bought', () => {
  assert.ok(!N.options(DAY).has('delivery'));
  assert.ok(N.options(at({ has: (id) => id === 'delivery' })).has('delivery'));
});
test('nobody eats in the daytime during Ramadan', () => {
  for (const hour of [8, 13, 17]) for (const id of N.options(at({ hour, ramadan: true, fasting: true, month: 2 })).keys()) assert.ok(!N.ALL.get(id).when.food, id);
});
test('Ramadan and Eid are read from the calendar', () => {
  assert.strictEqual(N.hijri(new Date(2027, 1, 15, 12)).ramadan, true);
  assert.strictEqual(N.hijri(new Date(2027, 5, 1, 12)).ramadan, false);
  assert.strictEqual(N.hijri(new Date(2027, 2, 10, 12)).eid, true);
});
console.log(`${n} passed`);
