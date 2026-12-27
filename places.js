// ═══════════════════════════════════════════════════════════════
// Where your character can be: walls and floors for the room, and the places
// that open with big milestones. Everything is drawn in code, in art pixels.
// ═══════════════════════════════════════════════════════════════
window.SpendPlaces = (function () {
  'use strict';
  const K = '#2b1a33', FLOOR = 50, RH = 72;
  // A steady "random" number from 0 to 1 for a whole number.
  const rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const disc = (r, cx, cy, n, c) => { for (let y = -n; y <= n; y++) { const w = Math.round(Math.sqrt(n * n - y * y + n * .6)); r(cx - w, cy + y, w * 2 + 1, 1, c); } };

  // ── The room's look ────────────────────────────────────────
  // What "match my theme" means for each: floorboards, skirting and curtains.
  const LOOKS = {
    lagoon: { boards: ['#7f9aa3', '#5f7a84', '#94afb7', '#a6bfc6'], trim: ['#f3fbff', '#b9d2da'], cloth: ['#1f8fa8', '#6fd6e6', '#12657a'] },
    palm: { boards: ['#9c7a4a', '#7a5c34', '#ad8a57', '#b99865'], trim: ['#f4f7e6', '#c5cfa6'], cloth: ['#3a9a5c', '#8ae89c', '#23693d'] },
    dusk: { boards: ['#6b4560', '#4e3048', '#7d5470', '#8a6280'], trim: ['#ffe9f2', '#d1a9c0'], cloth: ['#c0548f', '#ff9ac8', '#83305e'] },
    saffron: { boards: ['#b9693a', '#8f4c26', '#ca7a48', '#d58c5a'], trim: ['#fff1da', '#dcb98a'], cloth: ['#e8a02c', '#ffd97e', '#ad6d12'] },
    hibiscus: { boards: ['#a5683f', '#84502f', '#b4744a', '#bd8054'], trim: ['#fff1da', '#cdb795'], cloth: ['#d8405a', '#ff7a93', '#a32a48'] },
    ink: { boards: ['#6a6c76', '#4b4d57', '#7a7c87', '#888a95'], trim: ['#f4f4f8', '#b4b5bf'], cloth: ['#5c5f73', '#9ea2b8', '#3c3e4e'] },
    neon: { boards: ['#150f30', '#23d5ff', '#1c1540', '#150f30'], trim: ['#ff3fc8', '#8a1f86'], cloth: ['#7a2bd6', '#ff6fe0', '#481a8c'] },
    sakura: { boards: ['#d9a679', '#b98458', '#e6b88d', '#efc79f'], trim: ['#fffaf2', '#ecccc4'], cloth: ['#f291ae', '#ffd3de', '#d06a8c'] },
  };
  const look = (id) => LOOKS[id] || LOOKS.hibiscus;

  function dots(wide, w) { for (let y = 5, k = 0; y < FLOOR - 4; y += 6, k++) for (let x = (k % 2) * 6 + 2; x < w; x += 12) { wide(x, y, 1, 1, '#ffffff22'); wide(x - 1, y + 1, 3, 1, '#ffffff1a'); wide(x, y + 2, 1, 1, '#ffffff22'); } }
  const petal = (wide, x, y, c) => { wide(x, y, 2, 1, c); wide(x + 1, y + 1, 2, 1, c); };
  const WALLS = {
    match(wide, w, f, theme) {
      if (theme === 'neon') {
        for (let x = 0; x < w; x += 14) wide(x, 0, 1, FLOOR, '#ff3fc826');
        for (let y = 6; y < FLOOR; y += 10) wide(0, y, w, 1, '#23d5ff22');
        for (let x = 0; x < w; x++) { const y = 41 + Math.abs(x % 16 - 8) / 2 | 0; wide(x, y, 1, 1, '#ff3fc8'); wide(x, y + 1, 1, 1, '#ff3fc855'); }
      } else if (theme === 'sakura') {
        for (let i = 0; i < w / 7; i++) petal(wide, Math.floor(rnd(i) * w), 3 + Math.floor(rnd(i + 90) * 40), i % 3 ? '#ffffff38' : '#ffd3de66');
      } else dots(wide, w);
    },
    stripes(wide, w) { for (let x = 0; x < w; x += 12) { wide(x, 0, 6, FLOOR, '#ffffff17'); wide(x, 0, 1, FLOOR, '#ffffff33'); wide(x + 8, 0, 1, FLOOR, '#ffffff14'); } },
    brick(wide, w) {
      wide(0, 0, w, FLOOR, '#00000026');
      for (let y = 1, k = 0; y < FLOOR; y += 6, k++) for (let x = (k % 2) * -6; x < w; x += 12) { wide(x + 1, y, 11, 5, rnd(x * 7 + k * 31) > .8 ? '#ffffff2e' : '#ffffff1a'); wide(x + 1, y, 11, 1, '#ffffff22'); }
    },
    stars(wide, w, f) {
      wide(0, 0, w, FLOOR, '#0d0a2e55');
      for (let i = 0; i < w / 4; i++) { const x = Math.floor(rnd(i) * w), y = Math.floor(rnd(i + 50) * 44), c = i % 4 ? '#ffffff' : '#ffd97e'; if ((f + i * 7) % 40 < 3) continue; wide(x, y, 1, 1, c + (i % 3 ? '99' : 'ee')); if (i % 9 === 0) { wide(x - 1, y, 3, 1, c + '88'); wide(x, y - 1, 1, 3, c + '88'); } }
    },
    arches(wide, w) {
      for (let x = (w % 24) / 2 - 24; x < w; x += 24) {
        const a = '#ffffff2b';
        wide(x + 2, 20, 1, FLOOR - 20, a); wide(x + 21, 20, 1, FLOOR - 20, a);
        for (const [i, y] of [[2, 19], [3, 17], [4, 15], [6, 13], [8, 11], [10, 9]]) { wide(x + i, y, 2, 2, a); wide(x + 22 - i, y, 2, 2, a); }
        wide(x + 11, 5, 2, 4, a); wide(x + 4, 20, 16, FLOOR - 20, '#ffffff0d'); wide(x + 11, 24, 2, 2, '#ffcf6b55'); wide(x + 10, 26, 4, 5, '#ffcf6b44');
      }
    },
  };
  const FLOORS = {
    match(wide, w, x0, theme) {
      const b = look(theme).boards;
      wide(0, FLOOR, w, RH - FLOOR, b[0]);
      if (theme === 'neon') {                       // a glowing grid running away from you
        for (const y of [51, 54, 58, 64, 71]) { wide(0, y, w, 1, '#23d5ff'); wide(0, y + 1, w, 1, '#23d5ff33'); }
        for (let i = -14; i <= 14; i++) for (let y = FLOOR; y < RH; y++) wide(Math.round(w / 2 + i * (7 + (y - FLOOR) * .75)), y, 1, 1, '#23d5ffaa');
        return;
      }
      for (let y = FLOOR + 4, k = 0; y < RH + 4; y += 5, k++) { wide(0, y, w, 1, b[1]); wide(0, y - 4, w, 1, b[2]); for (let x = (k % 2) * 17 + (x0 % 34) - 34; x < w; x += 34) wide(x, y - 4, 1, 4, b[1]); }
      for (let x = 0; x < w; x += 11) wide(x + (x % 7), FLOOR + 2 + (x % 4) * 5, 4, 1, b[3]);
    },
    checker(wide, w) { for (let y = FLOOR, k = 0; y < RH; y += 4 + (k >> 1), k++) for (let x = -(k % 2) * 8, n = 0; x < w; x += 8, n++) wide(x, y, 8, 7, n % 2 ? '#f6eee0' : '#3a3044'); },
    carpet(wide, w) { wide(0, FLOOR, w, RH - FLOOR, '#8a3a5c'); for (let i = 0; i < w * 1.6; i++) wide(Math.floor(rnd(i) * w), FLOOR + Math.floor(rnd(i + 999) * 22), 1, 1, i % 2 ? '#a14b70' : '#742d4b'); wide(0, FLOOR, w, 1, '#ffcf6b'); wide(0, FLOOR + 2, w, 1, '#c98f3a'); },
    tiles(wide, w) {
      wide(0, FLOOR, w, RH - FLOOR, '#f1e6d2');
      for (let y = FLOOR, k = 0; y < RH; y += 8, k++) for (let x = -(k % 2) * 6; x < w; x += 12) { wide(x, y, 12, 1, '#c9b48d'); wide(x, y, 1, 8, '#c9b48d'); wide(x + 5, y + 2, 3, 5, '#2f86a8'); wide(x + 4, y + 3, 5, 3, '#2f86a8'); wide(x + 6, y + 4, 1, 1, '#ffcf6b'); wide(x + 1, y + 1, 2, 1, '#d8405a'); wide(x + 10, y + 1, 1, 1, '#d8405a'); }
    },
  };

  // ── Out and about ──────────────────────────────────────────
  // Each has a backdrop, and things: box (for taps), draw, and what using it does.
  const skyline = (wide, w, base, tall, c, lit, f, seed) => { for (let x = 0, i = 0; x < w; i++) { const bw = 7 + Math.floor(rnd(seed + i) * 9), bh = Math.floor(tall * (.35 + rnd(seed + i + 40) * .65)); wide(x, base - bh, bw, bh, c); if (i % 4 === 1) wide(x + (bw >> 1), base - bh - 6, 1, 6, c); for (let y = base - bh + 3; y < base - 2; y += 4) for (let q = x + 2; q < x + bw - 1; q += 3) if (rnd(q * 13 + y * 7 + seed) > .5) wide(q, y, 1, 2, (Math.floor(f / 30) + q + y) % 23 ? lit[(q + y) % lit.length] : c); x += bw + 1; } };
  const stars = (wide, w, h, n, f) => { for (let i = 0; i < n; i++) if ((f + i * 11) % 50 > 4) wide(Math.floor(rnd(i + 5) * w), Math.floor(rnd(i + 300) ** 1.4 * h), 1, 1, i % 5 ? '#ffffffcc' : '#ffe9a8'); };
  const dune = (wide, w, base, size, len, c, at) => { for (let x = 0; x < w; x++) { const y = Math.round(base + Math.sin(x / len + at) * size + Math.sin(x / (len * .43) + at * 2) * size * .4); wide(x, y, 1, RH - y, c); } };

  const PLACES = {
    rooftop: {
      sky: 'night', reach: [26, 142],
      back(wide, w, f, o) {
        for (const [y, n, c] of [[0, 14, '#150f35'], [14, 12, '#211849'], [26, 10, '#3a2360'], [36, 16, '#5a2f6e']]) wide(0, y, w, n, c);
        stars(wide, w, 30, 34, f); disc(wide, Math.round(w * .84), 12, 6, '#fff3c4'); disc(wide, Math.round(w * .84) + 3, 10, 5, '#150f35');
        const neon = o.theme === 'neon';
        skyline(wide, w, 50, 34, '#241a45', neon ? ['#ff6fe0', '#23d5ff'] : ['#ffd97e', '#ffb35c'], f, 3); skyline(wide, w, 52, 20, '#160f30', neon ? ['#23d5ff', '#ff6fe0'] : ['#ffe9a8', '#8fd3ff'], f, 80);
        wide(0, 47, w, 6, '#4b3a63'); wide(0, 47, w, 1, '#7a6496'); for (let x = 4; x < w; x += 12) wide(x, 49, 1, 4, '#392b4e');
        wide(0, 53, w, 19, '#5d4a75'); for (let y = 58; y < RH; y += 6) wide(0, y, w, 1, '#4b3a63'); for (let x = 0; x < w; x += 16) wide(x, 53, 1, 19, '#4b3a63');
      },
      things: {
        lights: { name: 'String lights', box: [0, 0, 168, 14], x: 84, act: 'dance', flag: 'party', ticks: 60, wide: true, draw(r, f, o, w) { const c = ['#ffd97e', '#ff9d5c', '#ff7ab8', '#8fd3ff']; for (let x = 0; x < w; x++) { const y = 4 + Math.round(Math.sin((x % 56) / 56 * Math.PI) * 6); r(x, y, 1, 1, '#2b1a33'); if (x % 8 === 4) { const on = o.party ? (Math.floor(f / 2) + (x >> 3)) % 2 : 1; r(x, y + 1, 2, 3, on ? c[(x >> 3) % 4] : '#6a5a80'); if (on) r(x - 1, y + 2, 4, 1, c[(x >> 3) % 4] + '55'); } } } },
        sofa: { name: 'Cushions', box: [6, 40, 40, 20], x: 28, act: 'sit', draw(r) { r(8, 46, 34, 11, '#8a3a5c'); r(8, 46, 34, 2, '#b45578'); r(6, 43, 6, 14, '#9c4468'); r(38, 43, 6, 14, '#9c4468'); r(13, 42, 10, 8, '#ffcf6b'); r(14, 43, 8, 1, '#ffe9a8'); r(25, 41, 10, 9, '#4aa5c9'); r(26, 42, 8, 1, '#8fd3ff'); r(9, 57, 3, 2, K); r(38, 57, 3, 2, K); } },
        planter: { name: 'Palm pot', box: [150, 22, 17, 36], x: 138, act: 'water', left: false, draw(r, f) { const s = Math.floor(f / 9) % 2; r(153, 46, 11, 11, '#c8643c'); r(152, 45, 13, 2, '#e8935f'); r(158, 28, 1, 17, '#7d5a3a'); for (const [x, y, n] of [[150 + s, 26, 8], [159, 25 + s, 8], [153, 22, 5], [159, 21, 5], [151, 30, 6], [161, 31, 5]]) { r(x, y, n, 2, '#3fae68'); r(x + 1, y, n - 2, 1, '#8ae89c'); } } },
        scope: { name: 'Telescope', box: [108, 26, 26, 32], x: 100, act: 'look', draw(r, f) { r(119, 42, 1, 14, '#c9b48d'); r(116, 48, 1, 9, '#a08a68'); r(122, 48, 1, 9, '#a08a68'); r(117, 45, 1, 4, '#a08a68'); r(121, 45, 1, 4, '#a08a68'); for (let i = 0; i < 9; i++) { r(112 + i * 2, 42 - i, 4, 5, '#e2506a'); r(112 + i * 2, 42 - i, 4, 1, '#ff8a9c'); } r(129, 31, 4, 7, '#ffcf6b'); r(110, 43, 3, 3, '#ffcf6b'); if (f % 30 < 4) r(132, 32, 1, 1, '#ffffff'); } },
      },
    },
    beach: {
      reach: [30, 136],
      back(wide, w, f, o) {
        const [a, b, c, sea, foam] = { day: ['#5cc3f2', '#92dbf8', '#d2f3ff', '#1f9fc4', '#e9fcff'], dusk: ['#8a4f9e', '#f0788a', '#ffc078', '#7a5aa0', '#ffe0d0'], night: ['#10173a', '#1c2654', '#34407c', '#1b3a6a', '#a9c4ec'], rain: ['#4e5b76', '#66748f', '#8a97ad', '#4a6a86', '#c4d4e4'] }[o.sky];
        wide(0, 0, w, 12, a); wide(0, 12, w, 10, b); wide(0, 22, w, 10, c);
        const sx = Math.round(w * .3);
        if (o.sky === 'night') { stars(wide, w, 26, 30, f); disc(wide, sx, 11, 6, '#fff3c4'); } else if (o.sky === 'dusk') { disc(wide, sx, 28, 9, '#fff0b0'); disc(wide, sx, 28, 7, '#ffd97e'); } else if (o.sky === 'day') { disc(wide, sx, 10, 6, '#fff3a8'); for (const [q, y, n] of [[.55, 8, 16], [.8, 14, 22], [.08, 16, 14]]) { const x = (Math.round(w * q) + Math.floor(f / 14)) % (w + 24) - 24; wide(x, y, n, 3, '#ffffff'); wide(x + 3, y - 2, n - 8, 2, '#ffffff'); } } else for (let i = 0; i < 5; i++) wide(i * w / 5, 4 + i % 2 * 5, w / 6, 5, '#8f9cb3');
        wide(0, 32, w, 14, sea); wide(0, 32, w, 1, foam + '99');
        for (let i = 0; i < w / 6; i++) { const y = 34 + Math.floor(rnd(i) * 9), x = (rnd(i + 70) * w + Math.sin(f / 9 + i) * 3) | 0; wide(x, y, 3 + y % 4, 1, foam + '77'); }
        const bx = Math.floor(f / 6) % (w + 40) - 20; wide(bx, 30, 9, 2, '#fff1da'); wide(bx + 4, 23, 1, 7, K); wide(bx + 5, 24, 4, 5, '#ff7a93'); wide(bx + 1, 25, 3, 4, '#fff6e5');
        wide(0, 45, w, 27, '#f0d29a');
        for (let x = 0; x < w; x++) { const y = 45 + Math.round(Math.sin(x / 11 + f / 14) * 1.2 + Math.sin(f / 18) * 1.6); wide(x, 44, 1, Math.max(0, y - 43), sea); wide(x, y, 1, 2, foam); wide(x, y + 2, 1, 1, '#d8b678'); }
        for (let i = 0; i < w / 5; i++) wide(Math.floor(rnd(i + 7) * w), 52 + Math.floor(rnd(i + 20) * 18), 2, 1, i % 3 ? '#dcb977' : '#fbe6bb');
      },
      things: {
        palm: { name: 'Palm tree', box: [0, 6, 34, 52], x: 34, act: 'look', flag: 'nut', ticks: 14, draw(r, f, o) { const s = Math.floor(f / 10) % 2; for (let i = 0; i < 10; i++) { r(9 + Math.round(i * i * .06), 54 - i * 4, 4, 4, i % 2 ? '#a8743f' : '#8a5a2e'); r(9 + Math.round(i * i * .06), 54 - i * 4, 1, 4, '#c79056'); } for (const [x, y, n] of [[1, 15 + s, 14], [16, 14, 15], [3, 10, 12], [17, 9 + s, 12], [5, 20, 7], [21, 20, 6]]) { r(x, y, n, 3, '#349a5b'); r(x + 1, y, n - 2, 1, '#8ae89c'); r(x + (x < 14 ? 0 : n - 3), y + 2, 3, 2, '#2c7a4b'); } r(13, 17, 3, 3, '#6d4128'); if (!o.nut) r(17, 17, 3, 3, '#7d4c2f'); else { const n = 14 - (o.timers || {}).nut || 0; r(19, Math.min(55, 17 + n * n * .4) | 0, 3, 3, '#7d4c2f'); } } },
        castle: { name: 'Sandcastle', box: [46, 38, 26, 20], x: 80, act: 'cheer', flag: 'flag', ticks: 200, draw(r, f, o) { r(48, 48, 22, 9, '#dcae62'); r(48, 48, 22, 1, '#f7dca4'); for (const x of [48, 56, 65]) { r(x, 43 - (x === 56 ? 3 : 0), 5, 8 + (x === 56 ? 3 : 0), '#e8bd72'); for (let i = 0; i < 5; i += 2) r(x + i, 41 - (x === 56 ? 3 : 0), 1, 2, '#e8bd72'); } r(57, 52, 4, 5, '#a87a38'); r(50, 46, 1, 2, '#a87a38'); r(67, 46, 1, 2, '#a87a38'); if (o.flag) { r(58, 30, 1, 8, K); r(59, 30 + (f >> 2) % 2, 5, 3, '#ff4d6a'); } } },
        chair: { name: 'Deckchair', box: [108, 16, 48, 42], x: 128, act: 'sit', draw(r) { r(133, 20, 1, 36, '#fff6e5'); for (let i = 0; i < 6; i++) { const n = 8 + i * 6; r(133 - n / 2, 16 + i * 2, n, 2, i % 2 ? '#fff6e5' : '#ff5d6c'); } r(115, 50, 26, 2, '#a8743f'); r(117, 52, 2, 6, '#8a5a2e'); r(137, 52, 2, 6, '#8a5a2e'); for (let i = 0; i < 8; i++) r(139 + i, 49 - i * 2, 3, 3, i % 2 ? '#4aa5c9' : '#fff6e5'); for (let i = 0; i < 6; i++) r(116 + i * 4, 48, 4, 2, i % 2 ? '#4aa5c9' : '#fff6e5'); } },
        crab: { name: 'Crab', box: [68, 58, 42, 12], flag: 'snap', ticks: 16, draw(r, f, o) { const n = 28, s = Math.floor(f / 3) % (n * 2), x = 74 + (s < n ? s : n * 2 - s), y = 61 - (o.snap ? [0, 3, 4, 3][f % 4] : 0); r(x, y, 8, 4, '#ff5d4a'); r(x + 1, y, 6, 1, '#ff9a82'); r(x + 1, y - 2, 1, 2, '#ff5d4a'); r(x + 6, y - 2, 1, 2, '#ff5d4a'); r(x + 1, y - 2, 1, 1, K); r(x + 6, y - 2, 1, 1, K); r(x - 2, y - 1 - f % 2, 2, 2, '#ff5d4a'); r(x + 8, y - 1 - (f + 1) % 2, 2, 2, '#ff5d4a'); for (let i = 0; i < 4; i++) r(x + i * 2 + (f % 2 ? i % 2 : 0), y + 4, 1, 1, '#c93a2a'); } },
      },
    },
    camp: {
      sky: 'night', reach: [30, 142],
      back(wide, w, f) {
        for (const [y, n, c] of [[0, 12, '#0e1236'], [12, 12, '#1a1c4e'], [24, 10, '#33285f'], [34, 12, '#5e3a68']]) wide(0, y, w, n, c);
        for (let i = 0; i < w * .9; i++) { const t = rnd(i + 900), x = Math.floor(t * w), y = Math.floor(34 - t * 30 + (rnd(i + 1500) - .5) * 11); if (y >= 0 && y < 40) wide(x, y, 1, 1, i % 3 ? '#b9a8ff33' : '#ffffff55'); }
        stars(wide, w, 40, 70, f);
        const c = f % 130; if (c < 9) for (let i = 0; i < 4; i++) wide(Math.round(w * .6) + (c - i) * 3, 6 + c - i, 2, 1, i ? '#ffffff66' : '#ffffff');
        dune(wide, w, 41, 4, 27, '#6d4456', 1); dune(wide, w, 46, 3, 19, '#93583f', 3.2); dune(wide, w, 52, 1.6, 33, '#c17a48', .4);
        for (let i = 0; i < w / 5; i++) wide(Math.floor(rnd(i + 7) * w), 56 + Math.floor(rnd(i + 20) * 14), 3, 1, i % 3 ? '#a8653a' : '#d99562');
      },
      things: {
        sky: { name: 'The stars', box: [40, 0, 90, 26], act: 'look', x: 78, flag: 'wish', ticks: 24, draw(r, f, o) { if (!o.wish) return; const n = 24 - ((o.timers || {}).wish || 0); for (let i = 0; i < 6; i++) if (n - i > 0) r(46 + (n - i) * 4, 3 + (n - i), 2, 1, i ? '#ffffff88' : '#fff6c4'); } },
        tent: { name: 'Tent', box: [2, 20, 46, 38], x: 34, act: 'sleep', draw(r, f) { for (let i = 0; i < 17; i++) { const n = 6 + i * 2.2 | 0; r(24 - n / 2 | 0, 22 + i, n, 1, i < 3 ? '#ffcf6b' : (i >> 2) % 2 ? '#d8405a' : '#e8536c'); } r(4, 39, 41, 18, '#f1dfc0'); for (let x = 6; x < 45; x += 8) r(x, 39, 4, 18, '#d8405a'); r(4, 39, 41, 1, '#ffcf6b'); for (let i = 0; i < 17; i++) r(24 - (3 + i * .35 | 0), 40 + i, (3 + i * .35 | 0) * 2, 1, i > 11 ? '#7a3a2a' : '#4a2230'); r(23, 46, 3, 4, f % 10 < 7 ? '#ffd97e' : '#ffb35c'); r(24, 16, 1, 6, K); r(25, 16 + (f >> 3) % 2, 5, 3, '#ffcf6b'); } },
        rug: { name: 'Cushions', box: [48, 55, 30, 10], x: 62, act: 'sit', draw(r) { r(48, 58, 32, 7, '#7a2b45'); r(49, 59, 30, 5, '#c0445e'); for (let i = 0; i < 6; i++) r(51 + i * 5, 61, 2, 1, '#ffcf6b'); r(50, 54, 9, 5, '#4aa5c9'); r(51, 54, 7, 1, '#8fd3ff'); r(69, 54, 9, 5, '#ffcf6b'); r(70, 54, 7, 1, '#ffe9a8'); } },
        fire: { name: 'Campfire', box: [102, 34, 26, 30], x: 96, act: 'toast', flag: 'roar', ticks: 40, draw(r, f, o) { const up = o.roar ? 5 : 0; r(102, 57, 26, 3, '#4a2f2a'); for (const x of [103, 108, 118, 123]) { r(x, 57, 4, 4, '#8d7f8a'); r(x, 57, 4, 1, '#b9abb6'); } r(107, 55, 16, 3, '#7d4c2f'); r(110, 53, 10, 2, '#5b3420'); const j = [0, 1, 2, 1][(f >> 1) % 4]; r(109, 46 - j, 12, 9 + j, '#ff7a3d'); r(111, 41 - j - up, 8, 8 + up, '#ff7a3d'); r(113 + j, 37 - up, 3, 6 + up, '#ff9d3a'); r(111, 48 - j, 8, 7 + j, '#ffb63d'); r(113, 45, 4, 9, '#ffe07a'); r(114, 50, 2, 4, '#fff6d0'); for (let i = 0; i < 4; i++) { const y = (f + i * 9) % 30; r(110 + (i * 5 + f / 3 | 0) % 12, 38 - y, 1, 1, y < 18 ? '#ffb63d' : '#ff7a3d77'); } } },
        kettle: { name: 'Coffee pot', box: [134, 40, 18, 22], x: 136, act: 'think', flag: 'steam', ticks: 40, draw(r, f, o) { r(136, 57, 15, 2, '#8a5a2e'); r(138, 49, 9, 8, '#e8b04a'); r(139, 46, 7, 3, '#ffcf6b'); r(141, 42, 3, 4, '#ffcf6b'); r(142, 40, 1, 2, '#ffe9a8'); r(134, 47, 4, 2, '#ffcf6b'); r(133, 45, 2, 3, '#ffcf6b'); r(147, 48, 2, 7, '#c98f3a'); r(139, 50, 1, 5, '#fff0b8'); if (o.steam || f % 40 < 20) for (let i = 0; i < 3; i++) r(133 + ((f >> 2) + i) % 2, 42 - i * 4, 1, 2, '#ffffff77'); } },
      },
      light(r) { for (let y = 0; y < 14; y++) r(115 - 26 - y, 50 + y, 52 + y * 2, 1, '#ff9d3a'); },
    },
    arcade: {
      sky: 'night', reach: [26, 142],
      back(wide, w, f) {
        wide(0, 0, w, FLOOR, '#1a1038'); for (let x = 0; x < w; x += 10) wide(x, 0, 5, FLOOR, '#1f1442');
        for (let x = 0; x < w; x++) { const y = 9 + (Math.abs(x % 24 - 12) >> 1); wide(x, y, 1, 1, '#23d5ff'); wide(x, y + 1, 1, 1, '#23d5ff44'); wide(x, y + 5, 1, 1, '#ff3fc8'); wide(x, y + 6, 1, 1, '#ff3fc844'); }
        wide(0, FLOOR - 2, w, 2, (f >> 3) % 2 ? '#ff3fc8' : '#c02a9a'); wide(0, FLOOR, w, RH - FLOOR, '#2a1550');
        for (let i = 0; i < w / 3; i++) { const x = Math.floor(rnd(i) * w), y = FLOOR + 2 + Math.floor(rnd(i + 60) * 19), c = ['#ff3fc8', '#23d5ff', '#ffd34d', '#7dff9a'][i % 4]; if (i % 3 === 0) { wide(x, y, 3, 1, c + '99'); wide(x + 1, y - 1, 1, 3, c + '99'); } else wide(x, y, 2, 1, c + '77'); }
      },
      things: {
        sign: { name: 'Neon sign', box: [58, 0, 52, 13], x: 84, act: 'dance', flag: 'party', ticks: 50, draw(r, f, o) { r(58, 1, 52, 11, '#120a2a'); const c = o.party ? ['#ff3fc8', '#23d5ff', '#ffd34d'][(f >> 1) % 3] : f % 50 < 2 ? '#6a2a5e' : '#ff3fc8'; const G = { P: ['111', '101', '111', '100', '100'], L: ['100', '100', '100', '100', '111'], A: ['010', '101', '111', '101', '101'], Y: ['101', '101', '010', '010', '010'] }; [...'PLAY'].forEach((l, i) => G[l].forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') r(63 + i * 11 + x * 2, 2 + y * 2 - (y > 3 ? 1 : 0), 2, 2, i % 2 ? '#23d5ff' : c); }))); } },
        claw: { name: 'Claw machine', box: [4, 14, 34, 44], x: 34, act: 'look', flag: 'grab', ticks: 30, draw(r, f, o) { r(5, 15, 32, 42, '#d8305a'); r(5, 15, 32, 5, '#ff6f8f'); r(8, 21, 26, 21, '#0f1a40'); r(8, 21, 26, 1, '#8fd3ff'); r(9, 22, 1, 19, '#ffffff55'); [['#ffd34d', 9], ['#7dff9a', 14], ['#ff9d5c', 19], ['#c79bff', 24], ['#6fd0ff', 29]].forEach(([c, x], i) => { r(x, 36 + i % 2, 5, 5, c); r(x + 1, 37 + i % 2, 1, 1, K); r(x + 3, 37 + i % 2, 1, 1, K); }); const n = o.grab ? 30 - ((o.timers || {}).grab || 0) : 0, down = n < 10 ? n : n < 14 ? 10 : Math.max(0, 24 - n), x = o.grab ? 20 : 13 + Math.round(Math.sin(f / 14) * 4) + 5; r(x + 1, 22, 1, 3 + down, '#c9cfe0'); r(x - 1, 25 + down, 5, 1, '#c9cfe0'); r(x - 1, 26 + down, 1, 3, '#c9cfe0'); r(x + 3, 26 + down, 1, 3, '#c9cfe0'); if (n > 12) { r(x - 1, 28 + down, 5, 5, '#ff9d5c'); r(x, 29 + down, 1, 1, K); r(x + 2, 29 + down, 1, 1, K); } r(8, 44, 26, 3, '#8a1a3a'); r(11, 45, 2, 2, '#ffd34d'); r(16, 45, 4, 1, '#ffffff'); r(23, 49, 10, 7, '#5a0f28'); } },
        coin: { name: 'Coin catch', box: [54, 16, 26, 42], x: 66, act: 'game', flag: 'busy', ticks: 60, draw(r, f) { cabinet(r, 56, '#7a3ae0', '#a86fff', f); const s = f % 14; r(60, 24, 14, 12, '#33205c'); r(60, 33, 14, 3, '#d9643f'); r(62 + (f >> 2) % 9, 24 + s % 9, 2, 2, '#ffd34d'); r(61 + (f * 2 >> 2) % 10, 24 + (s + 5) % 9, 2, 2, '#ffd34d'); r(65 + Math.round(Math.sin(f / 5) * 3), 31, 3, 3, '#ff9d5c'); } },
        racer: { name: 'Racing game', box: [84, 16, 24, 42], x: 96, act: 'game', draw(r, f) { cabinet(r, 85, '#1f9ab8', '#6fe6ff', f); r(89, 24, 14, 12, '#10142e'); for (let y = 0; y < 8; y++) r(95 - y * .8 | 0, 28 + y, 2 + y * 1.6 | 0, 1, (y + (f >> 1)) % 4 < 2 ? '#5a5f7a' : '#6a7090'); r(89, 27, 14, 1, '#ff3fc8'); r(94 + Math.round(Math.sin(f / 4) * 2), 32, 4, 3, '#ff4d6a'); } },
        prizes: { name: 'Prize counter', box: [114, 26, 50, 32], x: 134, act: 'cheer', draw(r, f) { r(116, 27, 46, 1, '#a3683f'); for (const [x, c] of [[118, '#ffd34d'], [128, '#ff7ab8'], [138, '#7dff9a'], [148, '#6fd0ff']]) { r(x, 20, 7, 7, c); r(x + 1, 18, 2, 2, c); r(x + 4, 18, 2, 2, c); r(x + 2, 22, 1, 1, K); r(x + 4, 22, 1, 1, K); } r(114, 42, 50, 16, '#5a2f8a'); r(114, 41, 50, 2, '#ffd34d'); for (let i = 0; i < 6; i++) r(117 + i * 8, 47, 4, 4, (i + (f >> 3)) % 2 ? '#ff3fc8' : '#23d5ff'); } },
      },
    },
  };
  function cabinet(r, x, c, hi, f) {
    r(x, 17, 22, 40, c); r(x, 17, 2, 40, hi); r(x + 1, 18, 20, 4, (f >> 3) % 2 ? '#ffd34d' : '#ffb63d'); r(x + 3, 23, 16, 14, K); r(x - 1, 39, 24, 4, hi); r(x + 5, 38, 1, 3, K); r(x + 4, 37, 3, 2, '#ff4d6a'); r(x + 13, 40, 2, 1, '#ffd34d'); r(x + 16, 40, 2, 1, '#7dff9a'); r(x + 8, 48, 6, 5, '#120a2a'); r(x + 10, 49, 1, 2, '#ffd34d');
  }

  // Softens the top edge of an outdoor sky into the header above it.
  const fade = (ctx, w, n = 12) => { const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let y = 0; y < n; y++) for (let x = 0; x < w; x++) if (B[(y % 4) * 4 + x % 4] / 16 > y / n) ctx.clearRect(x, y, 1, 1); };

  return { WALLS, FLOORS, PLACES, look, petal, rnd, disc, stars, skyline, fade };
})();
