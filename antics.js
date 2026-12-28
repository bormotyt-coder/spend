// ═══════════════════════════════════════════════════════════════
// More skits, for how your money is doing, for certain days and for the night.
// And how one is picked each time you open the app. See skits.js for the format.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./skits.js'));
  else root.SpendAntics = factory(root.SpendSkits);
})(typeof self !== 'undefined' ? self : this, function (SK) {
  'use strict';
  const { ALL, S } = SK, { K, W, RED, GOLD, BLUE, GREEN, WOOD, DARK, PINK, GREY, odd, wave, ease, UP, GLAD, steam, coins, pile, box, zed, moon, table, phone, burst, LOL } = SK.parts;
  const wallet = (k, x, y, c = '#8a5a2e') => { k.b(x, y, 16, 11, c); k.r(x + 1, y + 3, 14, 1, K); k.r(x + 11, y + 5, 4, 3, GOLD); };
  const pig = (k, x, y, c = PINK) => { k.disc(x, y, 7, K); k.disc(x, y, 6, c); k.b(x + 5, y - 2, 5, 5, c); k.r(x + 7, y, 1, 1, K); k.r(x + 3, y - 3, 1, 2, K); k.r(x - 1, y - 9, 3, 3, c); k.r(x - 5, y + 6, 3, 3, K); k.r(x + 2, y + 6, 3, 3, K); k.r(x - 2, y - 6, 4, 1, K); };
  const sheet = (k, x, y, w = 14, h = 16, top = RED) => { k.b(x, y, w, h, W); k.r(x + 1, y + 1, w - 2, 3, top); };

  // ═══ Doing well ═════════════════════════════════════════════
  S('coinpool', 'good', (t) => ({ dy: -2, handL: [9, 18 + (odd(t, 16) ? 4 : 0)], handR: [31, 18 + (odd(t, 16) ? 0 : 4)], eyes: 'happy', mouth: 'open', blush: true }),
    (k) => pile(k, 0, -1, 62, 13), { say: 'Backstroke! It’s mostly 25 fils coins.', n: 40, pose: (t) => ({ dy: 4, rot: -1, dx: Math.round(wave(t, 24) * 8), handL: [10, 14 + (odd(t, 12) ? 8 : 0)], handR: [30, 14 + (odd(t, 12) ? 0 : 8)], eyes: 'shut', mouth: 'smile' }), bits: ['gold', 2, 0, -20, 50] });
  S('pigfeed', 'good', (t) => ({ handR: [29, t % 30 < 12 ? 16 : 24], handL: [12, 28], look: 1.5, eyes: 'happy', mouth: 'smile' }),
    (k, t) => { pig(k, 26, -9); if (t % 30 > 11 && t % 30 < 18) k.bit('coin', 24, -30 + (t % 30 - 11) * 2.4); else if (t % 30 < 12) k.bit('coin', k.R.x - 1, k.R.y - 4); },
    [{ say: 'He burped. In dirhams.', n: 30, pose: { handR: [28, 26], handL: [12, 28], look: 1.5, eyes: 'wide', mouth: 'o' }, draw: (k, t) => { pig(k, 26, -9 - (t < 5 ? 3 : 0)); }, pop: ['coin', 3, 34, -14] }, { say: 'Good pig. Gooood pig.', n: 34, pose: (t) => ({ handR: [32, 26 + (odd(t, 8) ? 2 : 0)], handL: [12, 28], look: 1.5, hx: 2, eyes: 'love', mouth: 'smile' }), draw: (k) => pig(k, 26, -9), bits: ['heart', 7, 26, -24] }]);
  S('podium', 'good', (t) => Object.assign({ dy: 12, base: 'cheer' }, { eyes: 'happy', mouth: 'open', blush: true }),
    (k) => { k.b(-14, -12, 28, 12, GOLD); k.r(-1, -10, 2, 7, K); k.r(-3, -9, 2, 1, K); k.b(-30, -8, 17, 8, '#c9d2e0'); k.b(13, -5, 17, 5, '#c98d55'); k.disc(0, k.head.y + 30, 3, GOLD); k.line(-5, k.head.y + 20, 0, k.head.y + 28, RED); k.line(5, k.head.y + 20, 0, k.head.y + 28, RED); },
    { say: 'I’d like to thank… not buying things.', n: 42, pose: () => ({ dy: 12, handL: [18, 24], handR: [27, 22], eyes: 'shut', mouth: 'open', hx: 1 }), draw: (k, t) => { ALL.get('podium').draw(k, t); k.r(k.R.x, k.R.y - 4, 2, 7, K); k.disc(k.R.x + 1, k.R.y - 5, 2, GREY); const y = t % 8; k.r(k.eyes.x - 7, k.eyes.y + y, 1, 2, BLUE); k.r(k.eyes.x + 6, k.eyes.y + y, 1, 2, BLUE); }, bits: ['star', 5] });
  S('royal', 'good', (t) => ({ base: 'sit', dy: 8, handL: [11, 29], handR: [30, 18 + (odd(t, 14) ? 0 : 3)], eyes: 'shut', mouth: 'smile', footL: [16, 37], footR: [24, 37] }),
    (k) => { k.r(k.head.x - 6, k.head.y - 3, 12, 4, GOLD); for (const x of [-6, -1, 4]) k.r(k.head.x + x, k.head.y - 6, 2, 3, GOLD); k.r(k.head.x - 1, k.head.y - 2, 2, 2, RED); },
    { say: 'You may kiss the coin.', n: 34, pose: { base: 'sit', dy: 8, handL: [11, 29], handR: [33, 24], eyes: 'wink', mouth: 'smile', footL: [16, 37], footR: [24, 37] }, draw: (k, t) => { ALL.get('royal').draw(k, t); k.bit('coin', k.R.x, k.R.y - 5); }, pop: ['heart', 5] }, { back: (k) => { k.b(-19, -44, 38, 44, '#b3283f'); k.r(-17, -42, 34, 2, GOLD); k.r(-19, -14, 38, 14, '#8f1d33'); k.disc(-17, -45, 3, GOLD); k.disc(17, -45, 3, GOLD); } });
  S('kite', { in: 'good eve' }, (t) => ({ handR: [29, 18], handL: [24, 23], look: 1.5, hy: -1, eyes: 'happy', mouth: 'open', dx: Math.round(wave(t, 50) * 3) }),
    (k, t) => { const x = 24 + wave(t, 36) * 7, y = -52 + wave(t, 23) * 4; k.line(k.R.x, k.R.y, x, y, '#ffffffaa'); for (let i = -5; i <= 5; i++) k.r(x - 5 + Math.abs(i), y + i, 11 - Math.abs(i) * 2, 1, i < 0 ? RED : GOLD); for (let i = 1; i < 4; i++) k.r(x + wave(t + i * 4, 16) * 3, y + 5 + i * 3, 2, 2, BLUE); },
    { say: 'It’s flying ME now!', n: 40, pose: (t) => ({ dy: Math.sin(Math.min(1, t / 38) * Math.PI) * 22, dx: Math.round(wave(t, 20) * 8), handR: [28, 12], handL: [25, 13], footL: [13, 36], footR: [21, 38], eyes: 'wide', mouth: 'open' }), bits: ['leaf', 5, 0, -40, 60] });
  S('surf', 'good', (t) => ({ dy: 14 + Math.round(wave(t, 22) * 3), handL: [8, 22], handR: [32, 20], footL: [13, 36], footR: [27, 35], eyes: 'happy', mouth: 'open', hx: wave(t, 22) }),
    (k, t) => { const y = -14 - Math.round(wave(t, 22) * 3); k.r(-18, y, 36, 3, RED); k.r(-16, y, 32, 1, '#ffb3bc'); k.r(17, y - 1, 3, 2, RED); for (let i = 0; i < 44; i++) { const q = -y - 2 + Math.round(Math.sin((i + t) / 5) * 2); k.r(-44 + i * 2, -q + 2, 2, q, i % 2 ? '#3fa9d8' : BLUE); k.r(-44 + i * 2, -q + 2, 2, 1, '#fff'); } },
    { say: 'Riding the surplus, baby.', n: 30, pose: (t) => ({ dy: 16 + Math.sin(Math.min(1, t / 20) * Math.PI) * 22, sx: [1, .4, -.6, -1, -.4, .6][(t >> 1) % 6], handL: [9, 13], handR: [31, 13], eyes: 'happy', mouth: 'open' }), bits: ['drop', 2, 0, -16, 60] });
  S('garden', 'good', (t) => ({ handR: [28, 26], handL: [24, 28], look: 1, eyes: 'happy', mouth: 'smile', hy: 1 }),
    (k, t) => { for (let i = 0; i < 4; i++) { const n = Math.min(12, Math.max(0, (t >> 2) - i * 4)), x = 18 + i * 8; k.r(x - 2, -2, 8, 2, DARK); k.r(x + 1, -2 - n, 1, n, GREEN); if (n > 6) k.r(x + 2, -n, 2, 1, GREEN); if (n > 10) k.bit('coin', x - 1, -7 - n); } },
    { say: 'This one’s called Emergency Fund.', n: 34, pose: () => Object.assign({ handR: [30, 27], handL: [12, 28], look: 1.5 }, { eyes: 'love', mouth: 'open' }), pop: ['heart', 5, 26, -20] });
  S('safe', { in: 'good none' }, (t) => ({ handL: [13, 25], handR: [27, 25], look: wave(t, 44) * 1.6, eyes: 'open', mouth: 'flat' }),
    (k) => { k.b(18, -24, 22, 24, '#7b869c'); k.r(20, -22, 18, 20, '#5c667a'); k.disc(29, -12, 4, GOLD); k.r(28, -16, 2, 9, K); k.r(25, -13, 9, 2, K); k.r(k.eyes.x - 9, k.eyes.y - 2, 18, 4, K); },
    { say: 'Password? Wrong. Even I don’t know it.', n: 36, pose: (t) => ({ handR: [31, 17], handL: [12, 28], eyes: 'open', mouth: 'open', hx: t < 14 ? wave(t, 6) * 2 : 0 }), pop: ['what', 1, 10, -46] });
  S('hammock', { in: 'none noon' }, (t) => ({ hide: true }),
    (k, t) => { const s = wave(t, 40) * 3; k.line(-34, -46, -20, -20 + s, DARK); k.line(34, -46, 20, -20 + s, DARK); k.me({ base: 'sleep', eyes: t % 90 > 70 ? 'open' : 'shut', mouth: 'smile', footL: [14, 36], footR: [26, 36] }, 0, -9 + s); for (let i = 0; i < 40; i++) { const y = Math.sin(i / 39 * Math.PI) * 8; k.r(-20 + i, -20 + y + s, 1, 4 + y * .6, i % 6 < 3 ? RED : W); } if (t % 90 < 70) zed(k, t, 8, -40); },
    { say: 'Nothing bought today. Exhausting.', n: 34, draw: (k, t) => { for (const s of [-1, 1]) k.line(s * 34, -46, s * 20, -8, DARK); k.r(-20, -2, 40, 2, RED); k.me({ eyes: t < 14 ? 'cross' : 'wide', mouth: 'wavy', handL: [9, 18], handR: [31, 18] }, 0, t < 4 ? -10 + t * 3 : 0); }, pop: ['star', 4] });
  S('cobweb', 'none', (t) => ({ handL: [14, 26], handR: [26, 26], eyes: 'happy', mouth: 'smile', look: 0, hy: 2 }),
    (k, t) => { wallet(k, -8, -14); k.line(-8, -14, -2, -6, '#ffffffcc'); k.line(-8, -8, 2, -13, '#ffffffcc'); k.line(-6, -14, -8, -5, '#ffffffcc'); const y = -26 + (t % 40 > 20 ? 3 : 0); k.line(12, -34, 12, y, '#ffffff99'); k.disc(12, y, 1, K); },
    { say: 'Unopened all day. A museum piece.', n: 34, pose: () => Object.assign({ handL: [10, 18], handR: [30, 18] }, GLAD), draw: (k) => { k.b(-13, -8, 26, 8, '#d9d2c4'); wallet(k, -8, -19); k.line(-8, -19, -2, -11, '#ffffffcc'); k.r(-7, -5, 14, 2, GOLD); }, pop: ['star', 4, 0, -20] });
  S('streakflame', { in: 'good', if: (c) => c.streak >= 3 }, (t) => ({ handL: [15, 25], handR: [25, 25], eyes: 'happy', mouth: 'smile', blush: true }),
    (k, t) => { k.b(-10, -4, 20, 4, WOOD); for (let i = 0; i < 9; i++) { const n = 12 - Math.abs(i - 4) * 2 + (i * 3 + t) % 4; k.r(-9 + i * 2, -3 - n, 2, n, i % 3 ? '#ff8a3d' : RED); k.r(-9 + i * 2, -3 - n / 2, 2, n / 2, GOLD); } },
    { say: 'Look at our streak! Don’t blow on it.', n: 36, pose: (t) => t < 14 ? { handR: [26, 14], handL: [12, 28], eyes: 'wide', mouth: 'open' } : { handL: [15, 25], handR: [25, 25], eyes: 'happy', mouth: 'chew' }, draw: (k, t) => { ALL.get('streakflame').draw(k, t); if (t < 14) { k.line(k.R.x, k.R.y, 2, -20, WOOD); k.r(0, -23, 5, 4, W); } }, bits: ['spark', 2, 0, -20] });
  S('lemonade', 'good', (t) => ({ dy: 0, handL: [12, 24], handR: [28, 22 + (odd(t, 14) ? 0 : 2)], eyes: 'open', mouth: 'smile' }),
    (k, t) => { k.r(-22, -44, 2, 44, WOOD); k.r(20, -44, 2, 44, WOOD); for (let i = 0; i < 8; i++) k.r(-24 + i * 6, -47, 6, 6, i % 2 ? W : GOLD); k.b(-22, -14, 44, 14, WOOD); k.r(-20, -10, 40, 6, W); k.r(-14, -8, 5, 2, K); k.r(-6, -8, 12, 2, K); k.r(9, -8, 6, 2, K); k.b(8, -21, 6, 8, '#ffe97a'); },
    { say: 'First cup free. Second cup: a mortgage.', n: 34, pose: () => Object.assign({ handR: [31, 17], handL: [12, 24] }, GLAD), draw: (k, t) => { ALL.get('lemonade').draw(k, t); k.b(k.R.x, k.R.y - 6, 6, 8, '#ffe97a'); }, pop: ['drop', 3, 14, -30] });

  // ═══ Close to the edge ══════════════════════════════════════
  S('tightrope', 'close', (t) => ({ dy: 20, dx: Math.round(wave(t, 90) * 14), handL: [7, 22 + wave(t, 14) * 3], handR: [33, 22 - wave(t, 14) * 3], hx: wave(t, 14) * 1.5, rot: wave(t, 14) * .1, footL: [18, 36], footR: [22, 36], eyes: 'wide', mouth: 'wavy' }),
    (k) => { k.r(-44, -20, 88, 1, W); k.r(-44, -44, 2, 44, WOOD); k.r(42, -44, 2, 44, WOOD); k.line(k.L.x - 6, k.L.y, k.R.x + 6, k.R.y, '#e2b27a'); },
    { say: 'Don’t. Shake. The. Budget.', n: 34, pose: (t) => ({ dy: t < 20 ? 20 : 9, dx: 0, handL: [9, t < 20 ? 14 : 12], handR: [31, t < 20 ? 20 - t % 6 : 12], rot: t < 20 ? wave(t, 6) * .3 : 0, eyes: 'wide', mouth: 'open' }), draw: (k) => { k.r(-44, -20, 88, 1, W); k.r(-44, -44, 2, 44, WOOD); k.r(42, -44, 2, 44, WOOD); }, bits: ['drop', 5, 0, -50] });
  S('counting', { in: 'close' }, (t) => ({ base: 'sit', handR: [28, 28 + (odd(t, 12) ? 0 : 2)], handL: [14, 31], look: 1, eyes: 'open', mouth: odd(t, 12) ? 'o' : 'flat', hy: 3 }),
    (k, t) => { const n = t % 130 < 104 ? Math.floor(t % 130 / 13) : 8; coins(k, 16, -2, Math.min(4, n)); coins(k, 26, -2, Math.max(0, Math.min(4, n - 4))); },
    { say: 'Fourteen, fifteen… now I have to start again.', n: 38, pose: (t) => ({ base: 'sit', eyes: t < 10 ? 'wide' : 'shut', mouth: t < 10 ? 'o' : 'flat', handL: [10, t < 10 ? 20 : 31], handR: [30, t < 10 ? 20 : 31] }), draw: (k, t) => { for (let i = 0; i < 7; i++) k.r(12 + (i * 5 + Math.min(t, 8) * (i % 3)) % 28, -1 - Math.max(0, 6 - Math.abs(t - 4) - i % 3) * 2, 6, 2, GOLD); } });
  S('coupons', 'close', (t) => ({ base: 'sit', handL: [14, 25], handR: [26, 24 + (odd(t, 6) ? 0 : 1)], eyes: 'open', mouth: 'smile', hy: 2 }),
    (k, t) => { k.b(-12, -17, 15, 11, '#fff3c4'); k.r(-10, -14, 6, 4, RED); k.r(-2, -14, 3, 1, K); k.r(-2, -12, 3, 1, K); const o = odd(t, 6) ? 2 : 0; k.line(5, -13, 0, -15 - o, GREY); k.line(5, -13, 0, -12 + o, GREY); k.disc(8, -15, 2, RED); k.disc(8, -11, 2, RED); for (let i = 0; i < Math.min(6, t >> 5); i++) k.r(-20 + i * 7, -1 - i % 2, 6, 2, i % 2 ? '#fff3c4' : RED); },
    { say: '50% off things we don’t need!', n: 34, pose: () => ({ base: 'sit', eyes: 'love', mouth: 'open', handL: [10, 16], handR: [30, 16] }), draw: (k) => { for (const h of [k.L, k.R]) { k.b(h.x - 5, h.y - 9, 12, 9, '#fff3c4'); k.r(h.x - 3, h.y - 7, 4, 4, RED); } }, bits: ['red', 3, 0, -40, 40] });
  S('binoculars', { in: 'close payeve' }, (t) => ({ handL: [15, 19], handR: [25, 19], hx: wave(t, 60) * 2, look: 0, mouth: 'flat', dy: 9 }),
    (k) => { k.b(-13, -9, 26, 9, WOOD); const { x, y } = k.eyes; k.disc(x - 5, y, 4, K); k.disc(x + 5, y, 4, K); k.r(x - 6, y - 2, 3, 3, BLUE); k.r(x + 4, y - 2, 3, 3, BLUE); k.r(x - 1, y - 1, 3, 2, K); },
    { say: 'I can see payday from here!', n: 36, pose: { dy: 9, handL: [15, 19], handR: [32, 17], hx: 1, mouth: 'open' }, draw: (k, t) => { ALL.get('binoculars').draw(k, t); k.r(32, -8, 12, 5, GREEN); k.bit('coin', 36, -14 - (odd(t, 8) ? 1 : 0)); } });
  S('calc', 'close', (t) => ({ handL: [14, 24], handR: [25, 25 + (odd(t, 4) ? 0 : 2)], eyes: t % 40 > 30 ? 'wide' : 'open', mouth: 'flat', hy: 3, look: 0 }),
    (k, t) => { k.b(-9, -18, 14, 17, '#33304a'); k.r(-7, -16, 10, 4, '#b8ffcf'); for (let i = 0; i < 9; i++) k.r(-7 + i % 3 * 4, -10 + Math.floor(i / 3) * 3, 2, 2, i === (t >> 2) % 9 ? GOLD : GREY); k.r(6, -9, 6, Math.min(10, t >> 5), W); },
    { say: 'Carry the one… drop the takeaway…', n: 34, pose: (t) => ({ handL: [12, 20], handR: [28, 20], eyes: t < 20 ? 'cross' : 'happy', mouth: t < 20 ? 'wavy' : 'open' }), draw: (k, t) => { ALL.get('calc').draw(k, t); for (let i = 0; i < 4; i++) { const a = t / 5 + i * 1.57; k.r(k.head.x + Math.cos(a) * 15, k.head.y - 2 + Math.sin(a) * 4, 3, 1, W); k.r(k.head.x + Math.cos(a) * 15 + 1, k.head.y - 3 + Math.sin(a) * 4, 1, 3, W); } } });
  S('diet', 'close', (t) => ({ handL: [10, 24], handR: [31, 22], look: -1, eyes: 'sad', mouth: 'flat' }),
    (k) => { k.b(18, -40, 20, 40, '#dfe6f0'); k.r(18, -26, 20, 1, K); k.r(20, -34, 2, 6, K); k.r(20, -22, 2, 8, K); for (let i = 0; i < 3; i++) k.line(17, -36 + i * 12, 38, -30 + i * 12, GREY, 2); k.b(24, -22, 8, 8, GOLD); },
    { say: 'The takeaway apps are in there. Safe.', n: 36, pose: { handL: [12, 28], handR: [28, 20], look: 1.5, hx: 2, eyes: 'wide', mouth: 'wavy' }, draw: (k, t) => { ALL.get('diet').draw(k, t); if (odd(t, 6)) k.b(23, -23, 10, 10, GOLD); } });
  S('robotvac', 'close', (t) => ({ dx: Math.round(wave(t, 100) * 20), dy: 6, base: 'sit', footL: [15, 36], footR: [25, 36], eyes: 'open', mouth: 'flat', handL: [13, 31], handR: [27, 31] }),
    (k, t) => { const x = Math.round(wave(t, 100) * 20); k.b(x - 14, -7, 28, 7, '#33304a'); k.r(x - 11, -5, 3, 1, GREEN); k.r(x + 8, -5, 3, 1, RED); },
    { say: 'Public transport. Very affordable.', n: 40, pose: (t) => ({ base: 'sit', dy: 6, sx: [1, .5, -.5, -1, -.5, .5][(t >> 1) % 6], eyes: t < 24 ? 'wide' : 'cross', mouth: 'open' }), draw: (k) => { k.b(-14, -7, 28, 7, '#33304a'); k.r(-11, -5, 3, 1, GREEN); }, bits: ['puff', 5, -16, -4] });

  // ═══ Over ═══════════════════════════════════════════════════
  S('moths', 'over', (t) => ({ handL: [13, 25], handR: [27, 25], eyes: 'sad', mouth: 'flat', hy: 2, look: 0 }),
    (k, t) => { k.b(-10, -14, 20, 10, '#8a5a2e'); k.r(-9, -14, 18, 3, K); for (let i = 0; i < 3; i++) { const q = (t + i * 26) % 78, x = wave(q, 26) * 9 + i * 3, y = -16 - q * .55, o = odd(t + i, 4) ? 3 : 1; k.r(x - o, y, o, 2, '#d9d2c4'); k.r(x + 1, y, o, 2, '#d9d2c4'); k.r(x, y, 1, 2, K); } },
    { say: 'They pay rent, at least.', n: 36, pose: (t) => ({ handL: [13, 25], handR: [27, 25], eyes: 'wide', mouth: 'wavy', hy: -1 }), draw: (k, t) => { k.b(-10, -14, 20, 10, '#8a5a2e'); for (let i = 0; i < 9; i++) { const x = Math.cos(i * 2.4) * t * 1.3, y = -16 - t * (.5 + i % 4 * .25), o = odd(t + i, 4) ? 3 : 1; k.r(x - o, y, o, 2, '#d9d2c4'); k.r(x + 1, y, o, 2, '#d9d2c4'); } } });
  S('violin', 'over', (t) => ({ handL: [11, 20], handR: [26 + wave(t, 20) * 3, 23], eyes: 'shut', mouth: 'sad', hx: -1.5, hy: 1 }),
    (k, t) => { k.disc(-5, -17, 3, '#c8643c'); k.disc(-1, -15, 2, '#c8643c'); k.line(-8, -18, k.L.x, k.L.y, DARK); const x = k.R.x; k.line(x, k.R.y, x - 13, k.R.y - 5, '#e2b27a'); },
    { say: 'This one’s called “Tap to pay, in D minor”.', n: 40, pose: (t) => ({ handL: [11, 20], handR: [26 + wave(t, 6) * 4, 23], eyes: 'shut', mouth: 'open', hx: -2 }), bits: ['note', 3] }, { bits: ['note', 16] });
  S('broom', 'over', (t) => ({ handL: [22, 23], handR: [27, 27], dx: Math.round(wave(t, 24) * 3), look: 1, eyes: 'sad', mouth: 'flat', hy: 1 }),
    (k, t) => { const s = wave(t, 24) * 4; k.line(k.L.x, k.L.y - 8, k.R.x + 8 + s, -6, WOOD, 2); k.r(k.R.x + 4 + s, -6, 10, 6, GOLD); for (const [x, y] of [[26, 0], [31, -2], [36, 0], [40, -1]]) k.r(x + s / 2, y - 2, 4, 3, PINK); },
    { say: 'He was a good pig. He was TOO full.', n: 38, pose: (t) => ({ base: 'cry' }), draw: (k) => { pig(k, 28, -26, '#ffffffbb'); k.r(23, -39, 10, 1, GOLD); k.r(24, -3, 5, 3, PINK); k.r(32, -2, 4, 2, PINK); } });
  S('busking', 'over', (t) => ({ base: 'dance', eyes: 'open', mouth: 'smile' }),
    (k, t) => { k.r(20, -4, 18, 4, K); k.r(24, -9, 10, 6, K); k.r(24, -6, 10, 1, RED); k.b(-40, -20, 20, 13, '#c98d55'); k.r(-37, -17, 14, 1, K); k.r(-37, -14, 10, 1, K); k.r(-31, -7, 2, 7, WOOD); if (t > 60) k.r(27, -8, 4, 2, GOLD); },
    { say: 'Thank you! Only eleven thousand to go.', n: 34, pose: () => Object.assign({ base: 'cheer' }, GLAD), draw: (k, t) => { ALL.get('busking').draw(k, 0); k.bit('coin', 27, Math.min(-10, -50 + t * 3)); }, pop: ['heart', 3] }, { bits: ['note', 18] });
  S('barrel', 'over', (t) => ({ handL: [8, 27], handR: [32, 27], eyes: 'open', mouth: 'flat', blush: true, look: wave(t, 60) * 1.5 }),
    (k) => { k.b(-14, -21, 28, 18, WOOD); k.r(-14, -18, 28, 2, GREY); k.r(-14, -8, 28, 2, GREY); k.r(-6, -20, 1, 16, DARK); k.r(5, -20, 1, 16, DARK); k.line(-9, -21, -6, -28, DARK); k.line(9, -21, 6, -28, DARK); },
    { say: 'It’s vintage. It’s a look.', n: 34, pose: (t) => ({ sx: [1, .6, -.6, -1, -.6, .6][(t >> 2) % 6], handL: [9, 24], handR: [31, 16], eyes: 'wink', mouth: 'smile', blush: true }), pop: ['star', 3] });
  S('hidebox', 'over', (t) => ({ dy: t % 70 < 46 ? -1 : -14, eyes: 'wide', look: t % 46 > 22 ? -1.5 : 1.5, mouth: null, handL: [13, 28], handR: [27, 28] }),
    (k) => { box(k, -20, -19, 40, 19); k.r(-20, -20, 40, 2, '#a87440'); },
    { say: 'Nobody’s here. This is a box.', n: 34, pose: (t) => ({ dy: t < 8 ? -1 : -16, eyes: 'wide', mouth: null, handL: [13, 28], handR: [27, 28], dx: t % 2 }), pop: ['drop', 2, 8, -30] });
  S('firefight', 'over', (t) => ({ handL: [23, 24], handR: [27, 26], look: 1.5, eyes: 'wide', mouth: 'wavy', dx: -8 + t % 2 }),
    (k, t) => { k.b(4, -17, 6, 12, RED); k.r(6, -20, 3, 3, K); k.line(10, -18, 15, -15, K); wallet(k, 28, -8); for (let i = 0; i < 6; i++) { const n = 5 + (i * 5 + t * 2) % 8; k.r(29 + i * 2.4, -8 - n, 2, n, i % 2 ? '#ff8a3d' : RED); k.r(29 + i * 2.4, -8 - n / 2, 2, n / 2, GOLD); } for (let i = 0; i < 4; i++) k.disc(17 + (t * 2 + i * 4) % 14, -14 + (i * 3) % 6, 2, '#ffffffcc'); },
    { say: 'It’s fine. Everything is FINE.', n: 38, pose: (t) => ({ base: 'sit', dx: -8, eyes: t % 20 < 10 ? 'wide' : 'happy', mouth: 'smile', handL: [14, 30], handR: [27, 24] }), draw: (k, t) => { k.b(k.R.x, k.R.y - 4, 7, 6, W); wallet(k, 28, -8); for (let q = 0; q < 2; q++) for (let i = 0; i < 6; i++) { const n = 8 + (i * 5 + t * 2) % 12; k.r((q ? 28 : -34) + i * 3, -(q ? 8 : 0) - n, 2, n, i % 2 ? '#ff8a3d' : RED); k.r((q ? 28 : -34) + i * 3, -(q ? 8 : 0) - n / 2, 2, n / 2, GOLD); } } });
  S('umbrella', 'over', (t) => ({ handR: [26, 21], handL: [12, 29], eyes: 'sad', mouth: 'flat', look: 0, footL: [16, 36], footR: [24, 36] }),
    (k, t) => { const x = k.R.x, y = k.R.y; k.r(x, y - 26, 1, 28, DARK); for (let i = 0; i < 8; i++) { const q = Math.floor(Math.sqrt(1 - ((7 - i) / 8) ** 2) * 20); k.r(x - q - 3, y - 28 + i, q * 2, 1, i % 3 ? RED : '#d8344a'); } for (let i = 0; i < 9; i++) k.r(-34 + (i * 17) % 68, -62 + (i * 13 + t * 3) % 60, 1, 3, '#d3e8ffaa'); },
    { say: 'It’s only raining on me. Personally.', n: 38, pose: (t) => ({ handR: [30, 28], handL: [10, 28], eyes: t < 26 ? 'shut' : 'open', mouth: 'flat', hy: 2 }), draw: (k, t) => { k.disc(-6, -58, 5, GREY); k.disc(2, -60, 6, GREY); k.disc(9, -57, 5, GREY); for (let i = 0; i < 6; i++) k.r(-8 + i * 4, -52 + (t * 3 + i * 7) % 20, 1, 3, BLUE); } });
  S('blanket', { in: 'over night' }, (t) => ({ base: 'sit', eyes: 'sad', mouth: 'flat', look: 0, handL: [15, 28], handR: [25, 28] }),
    (k) => { const { x, y } = k.head; k.r(x - 11, y + 1, 22, 5, '#7f8fd8'); k.r(x - 14, y + 5, 5, 34, '#7f8fd8'); k.r(x + 9, y + 5, 5, 34, '#7f8fd8'); k.r(-17, -14, 8, 14, '#7f8fd8'); k.r(9, -14, 8, 14, '#7f8fd8'); k.r(-10, -8, 20, 8, '#7f8fd8'); k.r(x - 9, y + 2, 3, 2, '#a9b6f0'); k.r(-6, -6, 3, 2, '#a9b6f0'); k.r(6, -4, 3, 2, '#a9b6f0'); },
    { say: 'Tell me tomorrow is a new day.', n: 38, pose: (t) => ({ base: 'sit', eyes: t < 18 ? 'wide' : 'happy', mouth: 'smile', blush: true, handL: [15, 28], handR: [25, 28] }), bits: ['heart', 9] });

  // ═══ Payday, and the days around it ═════════════════════════
  S('moneyrain', 'payday', (t) => ({ handL: [9, 15], handR: [31, 15], hx: wave(t, 20) * 2, eyes: 'happy', mouth: 'open', blush: true }), null,
    { say: 'IT’S RAINING DIRHAMS!', n: 44, pose: (t) => ({ base: 'dance', sx: t % 12 < 6 ? 1 : -1, dy: t % 6 < 3 ? 6 : 0 }), bits: [['bill', 'gold'], 1, 0, -60, 100] }, { bits: [['bill', 'gold', 'bill'], 4, 0, -62, 90], back: (k) => pile(k, 0, 0, 50, 4) });
  S('salarybag', 'payday', (t) => ({ handL: [8, 23], handR: [32, 23], dx: Math.round(wave(t, 60) * 10), eyes: 'open', mouth: 'smile', footL: [16 + wave(t, 8), 36], footR: [24 - wave(t, 8), 36], hy: 1 }),
    (k) => { const y = k.head.y - 13; k.disc(k.head.x, y + 5, 9, K); k.disc(k.head.x, y + 5, 8, '#c98d55'); k.r(k.head.x - 4, y - 6, 8, 4, '#c98d55'); k.r(k.head.x - 5, y - 3, 10, 2, GOLD); k.disc(k.head.x, y + 6, 3, GOLD); },
    { say: 'Heavy! Good heavy.', n: 38, pose: (t) => t < 10 ? { handL: [8, 20], handR: [32, 20], eyes: 'wide', mouth: 'wavy', dx: t % 2 * 2 } : { base: 'sit', eyes: 'cross', mouth: 'smile', sy: t < 14 ? .7 : 1 }, draw: (k, t) => { if (t < 10) ALL.get('salarybag').draw(k, t); else { pile(k, 0, k.head.y + 2, 24, 7); pile(k, 0, 0, 56, 6); } }, bits: ['gold', 2, 0, -40, 40] });
  S('stamping', { in: 'payday bills' }, (t) => ({ base: 'sit', handR: [28, t % 16 < 6 ? 20 : 27], handL: [24, 30], look: 1, eyes: 'open', mouth: 'flat', hy: 2 }),
    (k, t) => { table(k, 12, 32, 9); for (let i = 0; i < 3; i++) k.r(16, -11 - i * 2, 16, 2, i % 2 ? '#e8dfcc' : W); if (t % 16 > 5) k.r(20, -16, 9, 2, RED); k.r(k.R.x, k.R.y - 1, 5, 5, WOOD); k.r(k.R.x - 1, k.R.y + 4, 7, 2, K); },
    { say: 'PAID. Paid. Paid. You’re paid. I’m paid.', n: 34, pose: (t) => ({ base: 'sit', handR: [28, t % 6 < 3 ? 18 : 27], handL: [24, 30], look: 1, eyes: 'happy', mouth: 'open' }), draw: (k, t) => { ALL.get('stamping').draw(k, t * 3); k.r(k.head.x - 5, k.head.y + 9, 10, 4, RED); k.r(k.head.x - 4, k.head.y + 10, 8, 2, W); }, bits: ['red', 3, 24, -20] });
  S('paydance', 'payday', (t) => ({ base: 'dance' }), (k, t) => { for (const h of [k.L, k.R]) for (let i = 0; i < 3; i++) k.b(h.x - 5 + i * 3, h.y - 7 - i % 2, 6, 8, GREEN); k.r(k.head.x - 8, k.head.y + 8, 7, 3, K); k.r(k.head.x + 1, k.head.y + 8, 7, 3, K); },
    { say: 'Rich for exactly one day. Enjoy it.', n: 40, pose: (t) => ({ base: 'cheer', sx: [1, .5, -.5, -1, -.5, .5][(t >> 1) % 6], dy: t % 6 < 3 ? 5 : 0 }), bits: ['bill', 1, 0, -50, 60] }, { bits: ['note', 14] });
  S('calendarx', 'payeve', (t) => ({ handR: [30, 20 + (odd(t, 10) ? 0 : 2)], handL: [12, 28], look: 1.5, eyes: 'open', mouth: 'smile' }),
    (k, t) => { sheet(k, 18, -42, 24, 24); for (let i = 0; i < 12; i++) k.r(20 + i % 4 * 5, -36 + Math.floor(i / 4) * 5, 3, 3, i < 10 ? RED : i === 11 ? GOLD : '#cfc4b0'); k.line(k.R.x, k.R.y, k.R.x + 4, k.R.y - 3, K); },
    { say: 'I’ve been very patient. Is it today?', n: 38, pose: (t) => ({ handL: [18, 24], handR: [22, 24], eyes: 'wide', mouth: 'open', hx: t % 2, dy: odd(t, 6) ? 2 : 0 }), pop: ['what', 1, 10, -46] });
  S('camping', 'payeve', (t) => ({ base: 'sit', eyes: t % 80 > 60 ? 'shut' : 'open', mouth: 'flat', handL: [14, 30], handR: [27, 26], dx: 4 }),
    (k, t) => { for (let i = 0; i < 20; i++) k.r(-40 + i / 1.6, -i, 28 - i * 1.25, 1, i % 6 < 3 ? '#e8743c' : '#ff9a5a'); k.r(-30, -10, 6, 10, K); k.b(24, -30, 16, 9, W); k.r(26, -28, 12, 1, K); k.r(26, -25, 8, 1, K); k.r(31, -21, 2, 21, WOOD); k.b(k.R.x, k.R.y - 3, 6, 6, W); steam(k, t, k.R.x + 1, k.R.y - 6); },
    { say: 'First in the queue for payday.', n: 34, pose: { base: 'sit', dx: 4, handR: [31, 16], handL: [14, 30], eyes: 'happy', mouth: 'open' }, pop: ['star', 3] });
  S('squeeze', { in: 'payeve lastdays' }, (t) => ({ handL: [16, 24], handR: [24, 24], dx: t % 20 > 10 ? t % 2 : 0, eyes: t % 20 > 10 ? 'shut' : 'open', mouth: t % 20 > 10 ? 'wavy' : 'flat' }),
    (k, t) => { const s = t % 20 > 10 ? 2 : 0; k.b(-5 + s, -17, 10 - s * 2, 14, '#8fc3ff'); k.r(-4 + s, -17, 8 - s * 2, 2, W); k.r(-2, -3, 4, 2, K); if (t % 20 > 15) k.r(-2, -1, 4, 1, GOLD); },
    { say: 'One. More. Coin. In there. Somewhere.', n: 34, pose: (t) => ({ handL: [16, 22], handR: [24, 22], dx: t % 3 - 1, eyes: 'shut', mouth: 'open', dy: t % 4 < 2 ? 2 : 0 }), draw: (k, t) => { k.b(-2, -20, 5, 17, '#8fc3ff'); if (t > 16) k.bit('coin', -2, Math.min(-3, -14 + (t - 16) * 2)); } });
  S('noodles', { in: 'lastdays payeve', food: 1 }, (t) => ({ base: 'sit', handL: [15, 28], handR: [26, 23 + (odd(t, 14) ? 0 : 3)], eyes: odd(t, 14) ? 'happy' : 'open', mouth: odd(t, 14) ? 'chew' : 'open' }),
    (k, t) => { k.b(-8, -12, 14, 9, RED); k.r(-6, -9, 10, 2, W); steam(k, t, -4, -15); for (let i = 0; i < 3; i++) k.r(-2 + i * 2, -21, 1, 9 - (odd(t, 14) ? 3 : 0), '#ffe48a'); k.line(k.R.x, k.R.y, -1, -20, WOOD); },
    { say: 'Chef’s special: Tuesday’s noodles, again.', n: 34, pose: (t) => ({ base: 'sit', handL: [15, 28], handR: [31, 15], eyes: 'wink', mouth: 'chew' }), pop: ['star', 3] });
  S('newmonth', 'first', (t) => ({ handR: [29, 18], handL: [12, 28], look: 1.5, eyes: 'open', mouth: 'smile' }),
    (k, t) => { sheet(k, 18, -40, 22, 24, BLUE); k.r(28, -33, 3, 12, K); k.r(26, -31, 2, 2, K); k.r(25, -21, 9, 2, K); const q = t % 60; if (q < 30) k.b(20 + q / 2, -36 + q * 1.4, 16, 14, W); },
    { say: 'New month, who dis?', n: 34, pose: () => Object.assign({ base: 'cheer' }, GLAD), bits: ['puff', 3, 28, -44, 30], pop: ['star', 4] });

  // ═══ Days of the week, seasons and special days ═════════════
  S('monday', { in: 'special', if: (c) => c.weekday === 1 && c.hour < 14 }, (t) => ({ eyes: t % 40 > 34 ? 'open' : 'shut', mouth: 'flat', handL: [13, 31], handR: [27, 31], hy: 4, dx: Math.round(wave(t, 50) * 2) }),
    (k, t) => { k.r(20, -44, 2, 44, GREY); k.b(15, -52, 12, 13, '#dff4ff'); k.r(16, -47, 10, 7, '#7a4a2a'); k.line(21, -39, k.R.x + 2, k.R.y, '#7a4a2a'); k.r(17, -1, 9, 2, GREY); },
    { say: 'It’s Monday. Increase the dose.', n: 34, pose: (t) => ({ eyes: 'wide', mouth: 'open', dx: t % 3 - 1, handL: [10, 20], handR: [30, 20] }), bits: ['zap', 3] });
  S('friday', { in: 'special', if: (c) => c.weekday === 5 && c.hour > 11 }, (t) => ({ base: 'dance' }), (k) => { k.r(k.eyes.x - 9, k.eyes.y - 2, 18, 5, K); k.r(k.eyes.x - 7, k.eyes.y - 1, 3, 1, PINK); k.r(k.eyes.x + 3, k.eyes.y - 1, 3, 1, BLUE); k.disc(k.head.x, k.head.y - 2, 3, GOLD); for (let i = 0; i < 6; i++) k.r(k.head.x - i, k.head.y - 4 + i, i * 2, 1, i % 2 ? RED : GOLD); },
    { say: 'It’s Friday! Cheap fun only!', n: 40, pose: (t) => Object.assign({ base: 'dance', dy: t % 6 < 3 ? 7 : 0 }), bits: [LOL, 1, 0, -50, 80] }, { bits: ['note', 12] });
  S('weekend', { in: 'special', if: (c) => (c.weekday === 6 || c.weekday === 0) && c.hour > 8 && c.hour < 18 }, (t) => ({ base: 'sleep', mouth: 'smile', eyes: null }),
    (k, t) => { k.r(-24, -2, 48, 3, RED); for (let i = 0; i < 6; i++) k.r(-24 + i * 8, -2, 4, 3, W); k.r(26, -46, 2, 46, WOOD); for (let i = 0; i < 9; i++) k.r(27 - i * 2.4, -50 + i, i * 4.8, 1, i % 4 < 2 ? RED : W); k.r(k.eyes.x - 9, k.eyes.y - 2, 18, 5, K); k.r(k.eyes.x - 6, k.eyes.y - 1, 3, 1, W); k.b(-32, -8, 6, 8, '#ffb347'); k.line(-29, -8, -27, -13, W); },
    { say: 'You’re blocking my lamp.', n: 34, pose: { base: 'sit', mouth: 'flat', eyes: 'open', handR: [26, 18], handL: [13, 31] }, draw: (k) => { k.r(-24, -2, 48, 3, RED); for (let i = 0; i < 6; i++) k.r(-24 + i * 8, -2, 4, 3, W); k.r(k.head.x - 9, k.head.y + 3, 18, 4, K); } });
  S('fireworks', { in: 'special', if: (c) => c.month === 12 && c.date === 31 || c.month === 1 && c.date < 3, w: 4 }, (t) => ({ handL: [9, 16], handR: [31, 16], eyes: 'happy', mouth: 'open', hy: -1 }),
    null, { say: 'Happy new year! New budget, same me.', n: 44, pose: (t) => ({ base: 'cheer', dy: t % 6 < 3 ? 6 : 0 }), bits: [LOL.concat('star'), 1, 0, -50, 100] }, { back: (k, t) => { for (let i = 0; i < 4; i++) { const q = (t + i * 11) % 44, x = -46 + i * 30, y = -52 + i % 2 * 12; if (q < 12) k.r(x, -8 - q * 3.6, 1, 4, GOLD); else if (q < 32) for (let j = 0; j < 10; j++) { const a = j * .628, d = (q - 12) * .8; k.r(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 2, [RED, GOLD, BLUE, PINK][i]); } } } });
  S('flagday', { in: 'special', if: (c) => c.month === 12 && (c.date === 2 || c.date === 3) || c.month === 11 && c.date === 3, w: 4 }, (t) => ({ handR: [30, 17 + (odd(t, 10) ? 0 : 3)], handL: [12, 28], eyes: 'happy', mouth: 'open' }),
    (k, t) => { const x = k.R.x, y = k.R.y; k.r(x, y - 20, 1, 24, GREY); for (let i = 0; i < 18; i++) { const s = Math.round(Math.sin((i + t) / 3)); k.r(x + 1 + i, y - 20 + s, 1, 4, i < 5 ? '#e23a3a' : '#2f9e4f'); k.r(x + 1 + i, y - 16 + s, 1, 4, i < 5 ? '#e23a3a' : W); k.r(x + 1 + i, y - 12 + s, 1, 4, i < 5 ? '#e23a3a' : K); } },
    { say: 'Happy National Day!', n: 40, pose: (t) => ({ base: 'cheer', dy: t % 6 < 3 ? 5 : 0 }), bits: [['red', 'spark', 'leaf'], 1, 0, -50, 90] });
  S('lantern', { in: 'special', if: (c) => c.ramadan, w: 3 }, (t) => ({ handR: [29, 19], handL: [12, 28], look: 1, eyes: 'happy', mouth: 'smile' }),
    (k, t) => { const x = k.R.x + 1, y = k.R.y + wave(t, 24); k.disc(x, y + 9, 11, '#ffd97a33'); k.r(x - 1, y, 2, 3, GOLD); k.b(x - 5, y + 3, 11, 12, GOLD); k.r(x - 3, y + 5, 7, 8, odd(t, 6) ? '#fff0a6' : '#ffd97a'); k.r(x, y + 5, 1, 8, '#e0a52a'); k.r(x - 6, y + 14, 13, 2, '#e0a52a'); moon(k, -24, -48); },
    { say: 'Ramadan Kareem. Save me a samosa.', n: 40, pose: () => Object.assign({ handR: [29, 17], handL: [10, 20] }, GLAD), bits: ['star', 5] });
  S('eid', { in: 'special', if: (c) => c.eid, w: 5 }, (t) => ({ handR: [29, 22], handL: [11, 22], eyes: 'happy', mouth: 'open', blush: true }),
    (k, t) => { for (const h of [k.L, k.R]) { k.b(h.x - 5, h.y - 9, 11, 8, '#8f6fd6'); k.disc(h.x, h.y - 5, 1, GOLD); } moon(k, 0, -58); for (let i = 0; i < 7; i++) k.bit('star', -44 + i * 14, -58 + (i % 2) * 5 + (odd(t + i * 3, 12) ? 0 : 1)); },
    { say: 'Eid Mubarak! Where’s my eidiya?', n: 40, pose: (t) => ({ handL: [17, 20], handR: [23, 20], eyes: 'love', mouth: 'open', dy: odd(t, 6) ? 3 : 0 }), bits: [['gold', 'star'], 2, 0, -46, 60] });
  S('valentine', { in: 'special', if: (c) => c.month === 2 && c.date === 14, w: 4 }, (t) => ({ handR: [26, 24], handL: [14, 24], eyes: 'love', mouth: 'smile', blush: true }),
    (k, t) => { k.b(-9, -22, 18, 12, PINK); k.line(-8, -21, 0, -15, K); k.line(7, -21, 0, -15, K); k.bit('heart', -2, -17); }, { say: 'It’s for my savings account. …And you.', n: 36, pose: { handR: [32, 22], handL: [13, 24], eyes: 'happy', mouth: 'smile', blush: true }, bits: ['heart', 2, 0, -30, 50] }, { bits: ['heart', 12] });
  S('prank', { in: 'special', if: (c) => c.month === 4 && c.date === 1, w: 6 }, (t) => ({ rot: 2, dy: 24, eyes: 'open', mouth: 'smile', handL: [10, 22], handR: [30, 22] }), null,
    { say: 'I turned your phone upside down. April!', n: 40, pose: (t) => ({ rot: t < 16 ? 2 - t / 8 : 0, dy: t < 16 ? 24 - t * 1.5 : 0, eyes: 'happy', mouth: 'open', handL: [10, 18], handR: [30, 18] }), pop: ['star', 6] });
  S('snowman', { in: 'special', if: (c) => c.month === 12 && c.date > 10 || c.month === 1, w: .7 }, (t) => ({ handR: [30, 24 + (odd(t, 10) ? 0 : 2)], handL: [26, 26], look: 1.5, eyes: 'happy', mouth: 'smile' }),
    (k) => { k.disc(30, -8, 8, W); k.disc(30, -21, 6, W); k.r(27, -23, 2, 2, K); k.r(32, -23, 2, 2, K); k.r(30, -20, 5, 1, '#ff8a3d'); k.r(24, -28, 12, 2, K); k.r(26, -34, 8, 7, K); k.r(23, -16, 14, 2, RED); k.r(29, -9, 2, 2, K); },
    { say: 'He has four minutes. He knows.', n: 44, pose: (t) => t < 26 ? { handR: [28, 26], handL: [12, 28], look: 1.5, eyes: 'wide', mouth: 'wavy' } : { base: 'sad' }, draw: (k, t) => { const q = Math.min(1, t / 26), s = Math.round(q * 14); k.r(20 - q * 4, -3, 20 + q * 8, 3, BLUE); if (q < 1) { k.disc(30, -8 + s / 3, 8 - q * 5, W); k.disc(30, -21 + s, 6 - q * 3, W); } k.r(24, -28 + q * 25, 12, 2, K); k.r(26, -34 + q * 25, 8, 7, K); } }, { bits: ['snow', 5, 0, -62, 100] });
  S('cocoa', { in: 'special', food: 1, if: (c) => (c.month === 12 || c.month < 3) && (c.hour > 16 || c.hour < 9), w: .7 }, (t) => ({ base: 'sit', handL: [16, 26], handR: [24, 26], eyes: 'shut', mouth: 'smile', blush: true }),
    (k, t) => { k.b(-5, -16, 11, 9, RED); k.r(-4, -17, 9, 2, W); steam(k, t, -2, -20); k.r(k.head.x - 8, k.head.y + 19, 17, 4, GREEN); k.r(k.head.x + 5, k.head.y + 22, 4, 9, GREEN); },
    { say: 'Marshmallow moustache. Very distinguished.', n: 34, pose: { base: 'sit', handL: [14, 30], handR: [27, 28], eyes: 'open', mouth: null }, draw: (k) => { k.b(8, -13, 9, 8, RED); k.r(k.eyes.x - 6, k.eyes.y + 4, 13, 3, W); k.r(k.eyes.x - 7, k.eyes.y + 3, 3, 2, W); k.r(k.eyes.x + 5, k.eyes.y + 3, 3, 2, W); }, pop: ['heart', 3] });

  // ═══ After what you bought ══════════════════════════════════
  S('delivery', { in: 'bought', if: (c) => c.has('delivery') }, (t) => ({ dx: Math.round(wave(t, 80) * 18), dy: 5, base: 'sit', handL: [24, 24], handR: [27, 25], footL: [20, 35], footR: [26, 35], eyes: 'open', mouth: 'smile', look: 1 }),
    (k, t) => { const x = Math.round(wave(t, 80) * 18); k.b(x - 26, -26, 14, 14, GREEN); k.r(x - 16, -8, 26, 4, RED); k.r(x + 8, -20, 2, 14, RED); k.r(x + 5, -21, 6, 2, K); for (const q of [-12, 12]) { k.disc(x + q, -3, 4, K); k.disc(x + q, -3, 1, GREY); } k.r(k.head.x - 8, k.head.y - 1, 16, 6, RED); },
    { say: 'Delivery for… us. Again. Hello, us.', n: 36, pose: () => Object.assign({ handR: [30, 20], handL: [27, 22], look: 1 }, GLAD), draw: (k, t) => { k.b(12, -29, 16, 14, '#c98d55'); k.r(17, -32, 6, 3, '#c98d55'); steam(k, t, 18, -34); k.r(k.head.x - 8, k.head.y - 1, 16, 6, RED); }, pop: ['heart', 2] });
  S('haul', { in: 'bought', if: (c) => c.has('shopping') }, (t) => ({ handL: [8, 26], handR: [32, 26], eyes: 'happy', mouth: 'smile', hx: wave(t, 24), blush: true }),
    (k) => { for (const [h, c] of [[k.L, PINK], [k.R, BLUE]]) { k.b(h.x - 5, h.y + 2, 12, 12, c); k.r(h.x - 1, h.y - 2, 1, 4, K); k.r(h.x + 3, h.y - 2, 1, 4, K); } k.r(k.head.x - 10, k.head.y + 1, 20, 2, '#e8c25c'); k.r(k.head.x - 5, k.head.y - 3, 10, 4, '#e8c25c'); },
    { say: 'I got you nothing. But look at MY hat.', n: 36, pose: (t) => ({ sx: [1, .5, -.5, -1, -.5, .5][(t >> 2) % 6], handL: [10, 24], handR: [29, 14], eyes: 'wink', mouth: 'smile' }), pop: ['star', 4] });
  S('cart', { in: 'bought', if: (c) => c.has('groceries') }, (t) => ({ dx: Math.round(wave(t, 70) * 12) - 8, handL: [25, 24], handR: [28, 24], look: 1, eyes: 'open', mouth: 'smile', footL: [16 + wave(t, 8), 36], footR: [24 - wave(t, 8), 36] }),
    (k, t) => { const x = k.R.x + 2; k.r(x, -15, 4, 1, K); k.r(x + 3, -15, 20, 10, GREY); for (let i = 0; i < 4; i++) k.r(x + 5 + i * 4, -14, 2, 8, W); k.disc(x + 8, -20, 3, RED); k.r(x + 13, -24, 3, 9, '#e8b05c'); k.disc(x + 20, -18, 3, GREEN); k.disc(x + 6, -2, 2, K); k.disc(x + 20, -2, 2, K); },
    { say: 'Went in for milk. Forgot the milk.', n: 38, pose: (t) => ({ dx: Math.round(wave(t, 38) * 26), dy: 12, base: 'sit', eyes: 'happy', mouth: 'open', handL: [9, 16], handR: [31, 16], hx: wave(t, 38) }), draw: (k, t) => { const x = Math.round(wave(t, 38) * 26) - 13; k.r(x, -15, 26, 11, GREY); for (let i = 0; i < 6; i++) k.r(x + 2 + i * 4, -14, 2, 9, W); k.disc(x + 5, -2, 2, K); k.disc(x + 21, -2, 2, K); } });
  S('recover', { in: 'bought', if: (c) => c.has('fun') && c.hour < 16 }, (t) => ({ base: 'sleep' }), (k, t) => { k.disc(k.head.x, k.head.y - 1, 6, BLUE); k.r(k.head.x - 2, k.head.y - 8, 5, 3, K); k.r(k.eyes.x - 9, k.eyes.y - 2, 18, 5, K); k.b(18, -10, 7, 10, '#dff4ff'); },
    { say: 'Shhh. Tap quieter.', n: 32, pose: (t) => ({ base: 'sit', eyes: 'cross', mouth: 'wavy', handL: [13, 16], handR: [27, 16] }), draw: (k) => { k.disc(k.head.x, k.head.y - 1, 6, BLUE); k.r(k.head.x - 2, k.head.y - 8, 5, 3, K); }, bits: ['star', 6] });
  S('receipt', { in: 'bought', if: (c) => c.big }, (t) => ({ handL: [14, 21], handR: [26, 21], eyes: 'wide', mouth: 'o', look: wave(t, 30) }),
    (k, t) => { const n = Math.min(24, 8 + (t >> 2)); k.r(-6, -18, 12, n > 17 ? 17 : n, W); for (let i = 0; i < Math.min(5, n / 3); i++) k.r(-4, -16 + i * 3, 8 - i % 2 * 3, 1, GREY); if (n > 17) k.r(-6, -2, 12 + (n - 17) * 3, 2, W); },
    { say: 'It just… keeps… going.', n: 40, pose: (t) => ({ eyes: 'wide', mouth: 'wavy', handL: [13, 27], handR: [27, 27], dx: t % 2 }), draw: (k, t) => { for (let i = 0; i < 6; i++) { k.r(-11 + i % 2, -31 + i * 5, 22, 3, W); k.r(-7, -30 + i * 5, 8, 1, GREY); } } });

  // ═══ Late ═══════════════════════════════════════════════════
  S('sheep', 'night', (t) => ({ base: 'sit', eyes: t % 60 > 40 ? 'shut' : 'open', mouth: 'flat', dx: -20, look: 1, handL: [14, 31], handR: [26, 31] }),
    (k, t) => { k.r(14, -10, 2, 10, W); k.r(26, -10, 2, 10, W); k.r(12, -8, 18, 2, W); const q = t % 34 / 34, x = -4 + q * 50, y = -7 - Math.sin(q * Math.PI) * 18; k.disc(x, y, 5, W); k.disc(x + 6, y - 1, 2, K); k.r(x - 3, y + 5, 1, 3, K); k.r(x + 3, y + 5, 1, 3, K); k.r(x + 6, y - 2, 1, 1, W); },
    { say: 'Forty-one… you made me lose count.', n: 42, pose: { base: 'sit', eyes: 'open', mouth: 'flat', dx: -20, handL: [14, 31], handR: [26, 31] }, draw: (k, t) => { k.r(14, -10, 2, 10, W); k.r(26, -10, 2, 10, W); k.r(12, -8, 18, 2, W); k.disc(20, -17, 6, W); k.disc(20, -20, 3, K); k.r(18, -21, 1, 1, W); k.r(21, -21, 1, 1, W); if (t > 8) k.b(26, -34, 16, 8, W); if (t > 8) { k.r(29, -31, 2, 2, K); k.r(33, -31, 2, 2, K); k.r(37, -31, 2, 2, K); } } });
  S('sleepwalk', 'night', (t) => ({ dx: Math.round(wave(t, 110) * 22), base: 'walk', eyes: 'shut', mouth: 'flat', handL: [26, 21], handR: [30, 21], sx: wave(t + 27, 110) > 0 ? 1 : -1 }),
    (k, t) => { const s = wave(t + 27, 110) > 0 ? 1 : -1; for (let i = 0; i < 7; i++) k.r(k.head.x - 6 + i, k.head.y - i, 12 - i * 2, 1, i % 4 < 2 ? BLUE : W); k.disc(k.head.x + 2 * s, k.head.y - 7, 1, W); zed(k, t, 6 + k.head.x, -40); },
    { say: 'Mmm… no… not the credit card…', n: 38, pose: (t) => ({ dx: t < 6 ? 0 : t % 2, eyes: t > 20 ? 'wide' : 'shut', mouth: 'o', handL: t > 20 ? [10, 18] : [26, 21], handR: [30, t > 20 ? 18 : 21] }), pop: ['what', 1, 10, -46] });
  S('snack', { in: 'night', food: 1 }, (t) => ({ handL: [23, 26], handR: [28, t % 24 < 8 ? 18 : 25], look: 1.5, eyes: 'wide', mouth: 'chew' }),
    (k, t) => { k.b(18, -42, 20, 42, '#dfe6f0'); k.r(20, -40, 16, 38, '#fff6c8'); k.r(20, -28, 16, 1, GREY); k.r(20, -15, 16, 1, GREY); k.disc(25, -31, 2, RED); k.r(30, -36, 4, 8, GREEN); k.r(22, -20, 7, 5, GOLD); k.r(31, -21, 3, 6, BLUE); for (let i = 0; i < 12; i++) k.r(17 - i * 2, -36 + i, 2, 34 - i, '#fff6c81c'); if (t % 24 > 7) k.r(k.R.x, k.R.y - 3, 4, 4, GOLD); },
    { say: 'You can’t prove anything.', n: 34, pose: { handL: [12, 28], handR: [28, 28], look: 0, eyes: 'wide', mouth: null }, draw: (k) => { k.r(-34, -60, 0, 0, W); for (let i = 0; i < 40; i++) { const q = Math.round(Math.sqrt(400 - (i - 20) ** 2)); k.r(-q, -40 + i, q * 2, 1, '#fff6c82e'); } k.r(k.eyes.x - 5, k.eyes.y + 5, 10, 4, GOLD); k.r(k.R.x, k.R.y - 3, 4, 4, GOLD); }, pop: ['crumb', 6] });
  S('stars', { in: 'night eve' }, (t) => ({ handL: [24, 21], handR: [27, 23], look: 1.5, hy: 1, eyes: t % 60 > 50 ? 'happy' : 'wink', mouth: 'smile' }),
    (k, t) => { k.line(20, 0, 26, -16, GREY); k.line(33, 0, 27, -16, GREY); k.line(12, -20, 34, -32, '#4a5bd0', 4); k.line(12, -20, 34, -32, '#8f9cf0'); for (let i = 0; i < 9; i++) if (odd(t + i * 7, 30)) k.r(-46 + i * 12, -60 + (i * 7) % 16, 1, 1, W); const c = t % 90; if (c < 10) k.line(-30 + c * 4, -62 + c * 2, -36 + c * 4, -65 + c * 2, W); },
    { say: 'Found the moon. It’s made of dirhams.', n: 38, pose: () => Object.assign({ handL: [12, 26], handR: [31, 14] }, GLAD), draw: (k, t) => { const y = -52 + Math.max(0, 6 - t); k.disc(28, y, 9, K); k.disc(28, y, 8, GOLD); k.disc(28, y, 5, '#e0a52a'); k.r(26, y - 3, 2, 7, '#fff0a6'); }, bits: ['star', 6, 28, -46, 40] });
  S('torch', 'night', (t) => ({ base: 'sit', handL: [14, 28], handR: [26, 28], eyes: 'open', look: wave(t, 40), mouth: t % 60 > 50 ? 'o' : 'smile', hy: 2 }),
    (k, t) => { k.dim(.3); for (let i = 0; i < 22; i++) k.r(-8 - i / 2, -12 - i, 16 + i, 1, '#fff6c822'); k.b(-10, -13, 20, 10, RED); k.r(-8, -12, 7, 8, W); k.r(1, -12, 7, 8, W); for (let i = 0; i < 3; i++) { k.r(-7, -10 + i * 2, 5, 1, GREY); k.r(2, -10 + i * 2, 5, 1, GREY); } },
    { say: '“…and then he opened his bank app. ALONE.”', n: 42, pose: { base: 'sit', eyes: 'wide', mouth: 'open', handL: [15, 27], handR: [25, 27] }, draw: (k, t) => { k.dim(.42); for (let i = 0; i < 26; i++) k.r(-4 - i / 2, -10 - i, 8 + i, 1, '#fff6c84a'); k.r(-2, -11, 5, 8, K); }, pop: ['puff', 3] });
  S('scroll', 'night', (t) => ({ base: 'sleep', eyes: 'open', mouth: 'flat', look: 0, handL: [16, 27], handR: [24, 27 + (odd(t, 20) ? 0 : 1)] }),
    (k, t) => { k.r(-20, -11, 40, 11, '#7f8fd8'); k.r(-20, -11, 40, 2, '#a9b6f0'); phone(k, -3, -20, '#dff4ff'); for (let i = 0; i < 9; i++) k.r(-6 - i, -21 - i, 12 + i * 2, 1, '#dff4ff26'); },
    { say: 'Ow. Phone. Face. Every night.', n: 38, pose: { base: 'sleep', eyes: 'shut', mouth: 'wavy' }, draw: (k, t) => { k.r(-20, -11, 40, 11, '#7f8fd8'); k.r(-20, -11, 40, 2, '#a9b6f0'); const y = Math.min(k.eyes.y - 4, k.eyes.y - 22 + t * 5); k.b(k.eyes.x - 4, y, 9, 11, '#33304a'); if (t > 3 && t < 12) burst(k, t - 3, k.eyes.x, k.eyes.y); } });
  S('snore', 'night', (t) => ({ base: 'sleep' }),
    (k, t) => { const q = 1 + Math.round((1 + wave(t, 30)) * 3); k.disc(k.eyes.x + 9, k.eyes.y + 4, q, '#bfeaffaa'); k.r(k.eyes.x + 8, k.eyes.y + 4 - q / 2, 2, 1, W); for (let i = 0; i < 7; i++) k.r(k.head.x - 6 + i, k.head.y - i + 1, 12 - i * 2, 1, i % 4 < 2 ? RED : W); k.disc(k.head.x + 1, k.head.y - 6, 1, W); zed(k, t, 14, -36); },
    { say: 'Wha— who— I’m up. Is it payday?', n: 38, pose: (t) => t < 24 ? { eyes: 'wide', mouth: 'open', dy: t < 6 ? 6 - t : 0, handL: [9, 18], handR: [31, 18] } : { base: 'sleep' }, draw: (k, t) => { if (t < 5) burst(k, t, k.eyes.x + 9, k.eyes.y + 4, BLUE); } });
  S('monster', 'night', (t) => ({ base: 'sit', dx: -12, eyes: 'wide', look: 1.5, mouth: 'wavy', handL: [15, 24], handR: [25, 24], }),
    (k, t) => { k.b(14, -20, 32, 5, '#7f8fd8'); k.r(14, -15, 32, 15, '#14102e'); k.r(14, -15, 2, 15, WOOD); k.r(44, -15, 2, 15, WOOD); if (t % 50 < 44) { k.r(23, -9, 4, 4, GOLD); k.r(32, -9, 4, 4, GOLD); k.r(25, -8, 1, 2, K); k.r(33, -8, 1, 2, K); } },
    { say: 'Oh! It’s just last month’s receipts.', n: 40, pose: (t) => ({ base: 'sit', dx: -12, eyes: t < 12 ? 'wide' : 'happy', mouth: t < 12 ? 'open' : 'smile', handR: [31, 18], handL: [14, 28] }), draw: (k, t) => { k.b(14, -20, 32, 5, '#7f8fd8'); k.r(14, -15, 2, 15, WOOD); k.r(44, -15, 2, 15, WOOD); for (let i = 0; i < 6; i++) k.b(18 + i * 4, -9 - i % 3 * 2, 7, 9, W); k.r(26, -13, 2, 2, K); k.r(31, -13, 2, 2, K); } });
  S('teddy', 'night', (t) => ({ base: 'sleep', handL: [16, 28], handR: [25, 28], mouth: 'smile', blush: true }),
    (k, t) => { k.disc(4, -10, 5, '#c98d55'); k.disc(4, -17, 4, '#c98d55'); k.disc(0, -20, 1, '#c98d55'); k.disc(8, -20, 1, '#c98d55'); k.r(2, -18, 1, 1, K); k.r(6, -18, 1, 1, K); k.r(3, -16, 3, 1, DARK); zed(k, t, 12, -36); },
    { say: 'Zzz… five more dirhams… zzz…', n: 34, pose: { base: 'sleep', hx: 2, handL: [18, 27], handR: [24, 27], mouth: 'open', blush: true }, bits: ['heart', 7] });
  S('lullaby', 'night', (t) => ({ base: 'sit', hx: wave(t, 40) * 2, eyes: 'shut', mouth: odd(t, 20) ? 'o' : 'smile', handL: [14, 29], handR: [26, 29] }),
    (k, t) => { k.b(14, -11, 18, 11, '#8f6fd6'); k.r(16, -9, 14, 1, GOLD); k.r(32, -7, 3, 1, GREY); k.r(34, -7 + (odd(t, 8) ? -2 : 1), 2, 2, RED); k.r(22, -18, 2, 7, W); k.disc(23, -20, 2, PINK); k.r(19 + (odd(t, 10) ? 1 : 0), -15, 8, 2, PINK); },
    { say: 'Hush little wallet, don’t say a word…', n: 42, pose: (t) => ({ base: 'sit', hx: wave(t, 20) * 3, eyes: 'happy', mouth: 'open', handL: [15, 26], handR: [25, 26] }), draw: (k, t) => { wallet(k, -8, -16); k.r(-6, -10, 2, 1, K); k.r(0, -10, 2, 1, K); }, bits: ['note', 7] }, { bits: ['note', 14, 22, -28] });

  for (const s of ALL.values()) if (s.when.in.includes('night')) { const { back } = s; s.back = (k, t) => { if (k.o.sky === 'night') k.dim(.2); if (back) back(k, t); }; }

  // ═══ Only in some places ════════════════════════════════════
  S('sandcastle', { in: 'place', at: 'beach' }, (t) => ({ base: 'sit', handR: [30, 28 + (odd(t, 8) ? 0 : 2)], handL: [13, 31], look: 1.5, eyes: 'open', mouth: 'smile' }),
    (k, t) => { const n = Math.min(14, 4 + (t >> 4)); k.b(18, -n, 24, n, '#e8c98a'); if (n > 11) for (const x of [18, 35]) k.b(x, -n - 9, 7, 10, '#e8c98a'); if (n > 13) { k.r(29, -26, 1, 12, DARK); k.r(30, -26, 6, 4, RED); } },
    { say: 'Service charge: AED 0. My kind of tower.', n: 42, pose: (t) => t < 20 ? { base: 'sit', handR: [30, 16], eyes: 'happy', mouth: 'open' } : { base: 'sad' }, draw: (k, t) => { if (t < 20) ALL.get('sandcastle').draw(k, 300); else k.r(16, -3, 28, 3, '#e8c98a'); if (t > 12 && t < 32) for (let i = 0; i < 4; i++) k.r(50 - (t - 12) * 4 + i * 6, -8 + i * 2, 40, 2, i % 2 ? W : BLUE); } });
  S('toastfire', { in: 'place', at: 'camp' }, (t) => ({ base: 'sit', handR: [30, 23], handL: [13, 31], look: 1.5, eyes: 'open', mouth: 'smile' }),
    (k, t) => { k.line(k.R.x, k.R.y, k.R.x + 14, k.R.y - 5, WOOD); k.b(k.R.x + 13, k.R.y - 8, 6, 6, t > 160 ? '#d99a5a' : W); }, { say: 'It’s crispy. It’s charcoal. It’s fine.', n: 38, pose: (t) => ({ base: 'sit', handR: [30, 20], handL: [12, 24], look: 1.5, eyes: 'wide', mouth: 'o', hx: t % 2 }), draw: (k, t) => { k.line(k.R.x, k.R.y, k.R.x + 14, k.R.y - 5, WOOD); k.b(k.R.x + 13, k.R.y - 8, 6, 6, K); k.bit('flame', k.R.x + 14, k.R.y - 12 - t % 2); } });
  S('highscore', { in: 'place', at: 'arcade' }, (t) => ({ base: 'game', eyes: 'wide' }), null,
    { say: 'HIGH SCORE! …It’s last week’s. Mine.', n: 36, pose: (t) => ({ base: 'cheer', dy: t % 6 < 3 ? 5 : 0 }), bits: [LOL, 1, 0, -46, 50] }, { bits: ['zap', 10] });
  S('rooftop', { in: 'place', at: 'rooftop' }, (t) => ({ base: 'sit', handL: [12, 31], handR: [27, 24], look: -1, eyes: 'happy', mouth: 'smile' }),
    (k, t) => { k.b(k.R.x, k.R.y - 4, 7, 7, '#c8643c'); steam(k, t, k.R.x + 1, k.R.y - 7); }, { say: 'Karak, a view, and one dirham spent.', n: 38, pose: () => Object.assign({ handR: [31, 14], handL: [12, 28] }, GLAD), draw: (k) => k.b(k.R.x, k.R.y - 4, 7, 7, '#c8643c'), pop: ['star', 4] });

  // ═══ Picking one ════════════════════════════════════════════
  // Which groups suit the moment, and how much each one counts.
  function groups(c) {
    const night = c.hour >= 22 || c.hour < 6, g = new Map(), add = (id, n) => g.set(id, (g.get(id) || 0) + n);
    add('special', night ? 14 : 30);
    if (c.toPayday === 0) add('payday', 110); else if (c.toPayday <= 2) add('payeve', 40); else if (c.toPayday <= 6) add('lastdays', 12);
    if (c.sincePayday >= 1 && c.sincePayday <= 2) add('bills', 18);
    if (c.date === 1) add('first', 40);
    if (night) { add('night', 80); if (c.mood === 'sad') add('over', 12); return g; }
    if (c.mood === 'sad') add('over', 60); else if (c.mood === 'worried') add('close', 55); else if (c.good) add('good', 28);
    if (c.none && c.hour >= 12) add('none', 16);
    if (c.mood !== 'sad') { add('bought', 16); add('place', 20); add('day', 34); }
    if (c.hour < 11) add('morning', 42); else if (c.hour < 16) add('noon', 26); else if (c.hour >= 17) add('eve', 34);
    return g;
  }
  const fits = (s, c) => (!s.when.if || s.when.if(c)) && (!s.when.at || s.when.at === c.place) && !(s.when.food && c.fasting);
  // Everything that could happen now, with its weight. Several groups can want the same one.
  function options(c) {
    c = Object.assign({ has: () => false }, c);
    const out = new Map();
    for (const [group, n] of groups(c)) {
      const mine = [...ALL.values()].filter(s => s.when.in.split(' ').includes(group) && fits(s, c));
      const total = mine.reduce((a, s) => a + (s.when.w || 1), 0);
      // A group with little in it shouldn't show the same thing over and over.
      const pull = Math.min(n, total * (group === 'payday' || group === 'first' || mine.some(s => s.when.w > 2) ? 60 : 9));
      for (const s of mine) out.set(s.id, (out.get(s.id) || 0) + pull * (s.when.w || 1) / total * (s.when.boost ? s.when.boost(c) : 1));
    }
    return out;
  }
  // `seen` is the latest ones shown, newest last. Nothing on it comes back
  // until everything else that fits has had a turn.
  function choose(c, seen = [], random = Math.random) {
    const all = options(c);
    let pool = [...all].filter(([id]) => !seen.includes(id));
    if (!pool.length) { const old = [...all].sort((a, b) => seen.lastIndexOf(a[0]) - seen.lastIndexOf(b[0])); pool = old.slice(0, Math.max(1, old.length >> 2)); }
    let r = random() * pool.reduce((a, [, n]) => a + n, 0);
    for (const [id, n] of pool) if ((r -= n) <= 0) return id;
    return pool.length ? pool[pool.length - 1][0] : '';
  }
  // Ramadan and Eid, from the phone's own calendar.
  function hijri(date) {
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric' }).formatToParts(date).map(x => [x.type, Number(x.value)]));
      return { ramadan: p.month === 9, eid: p.month === 10 && p.day <= 3 || p.month === 12 && p.day >= 10 && p.day <= 13 };
    } catch { return { ramadan: false, eid: false }; }
  }
  return { ALL, choose, options, hijri, KEEP: 60 };
});
