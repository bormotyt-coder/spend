// ═══════════════════════════════════════════════════════════════
// Pixel art, drawn in code: characters, their room, badges, hearts.
// Every sprite is rows of letters; each letter is a colour in its palette.
// The characters themselves are in puppet.js.
// ═══════════════════════════════════════════════════════════════
window.SpendPixel = (function () {
  'use strict';
  const K = '#2b1a33';                            // the outline everything shares
  const BASE = { k: K, w: '#fff6e5', p: '#ff9aa8' };

  function paint(ctx, rows, pal, x = 0, y = 0) {
    rows.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.' || c === ' ') return;
      ctx.fillStyle = pal[c] || BASE[c] || K;
      ctx.fillRect(x + i, y + j, 1, 1);
    }));
  }
  function board(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  // ── The room ───────────────────────────────────────────────
  // 168 wide and 72 high, floor from 50 down. `x0` centres it on other widths.
  const K_ = window.SpendSkits, U = window.SpendPuppet, S = U.S, PL = window.SpendPlaces;
  const RH = 72, FLOOR = 50, RW = 168;
  const FURNITURE = {
    rug(r) {
      r(46, 58, 78, 10, '#8e2242'); r(44, 59, 82, 8, '#8e2242'); r(46, 59, 78, 7, '#d8405a'); r(50, 60, 70, 5, '#ffcf6b'); r(52, 61, 66, 3, '#d8405a');
      for (let i = 0; i < 13; i++) { r(54 + i * 5, 62, 2, 1, '#fff1da'); r(55 + i * 5, 61, 1, 3, '#ffcf6b'); }
      for (let i = 0; i < 4; i++) { r(41, 59 + i * 2, 3, 1, '#ffe2a8'); r(126, 59 + i * 2, 3, 1, '#ffe2a8'); }
    },
    plant(r, f, o) {
      const s = Math.floor(f / 8) % 2, g = o.grown ? 2 : 0;
      r(4, 44, 11, 10, '#b9552f'); r(3, 43, 13, 3, '#e07f50'); r(3, 43, 13, 1, '#ffa877'); r(5, 53, 9, 1, '#7d3a22'); r(6, 47, 1, 5, '#e07f50');
      r(9, 24 - g, 1, 19 + g, '#2c7a4b');
      for (const [x, y, w, k] of [[2, 34, 7, 0], [10, 32, 7, 0], [1 + s, 27, 8, 1], [10, 25 + s, 7, 1], [5, 20 - g, 5, 1], [9, 19 - g, 5, 0], [10, 38, 6, 0], [3, 39, 6, 1]]) { r(x, y, w, 4, k ? '#3fae68' : '#349a5b'); r(x + 1, y, w - 2, 1, '#8ae89c'); r(x + 1, y + 2, w - 2, 1, '#2c7a4b'); }
      if (o.grown) { r(7, 15, 5, 5, '#ff7aa8'); r(8, 14, 3, 7, '#ff7aa8'); r(9, 17, 1, 1, '#ffe07a'); }
    },
    lamp(r, f, o) {
      r(157, 25, 2, 28, '#5a4252'); r(158, 25, 1, 28, '#7c6072'); r(152, 53, 12, 2, '#3e2b3a'); r(154, 52, 8, 1, '#5a4252');
      const on = !o.off;
      r(153, 13, 10, 3, on ? '#fff0b8' : '#a08a8a'); r(151, 16, 14, 4, on ? (o.night ? '#ffe9a8' : '#ffd97e') : '#8d7878'); r(149, 20, 18, 4, on ? '#f6c866' : '#7d6969'); r(149, 23, 18, 1, on ? '#d99a3a' : '#5e4d4d'); r(162, 24, 1, 5, '#c9a35a');
    },
    box(r) {
      r(20, 37, 24, 16, '#c79056'); r(20, 37, 24, 3, '#e2b27a'); r(31, 37, 3, 16, '#a8743f'); r(20, 52, 24, 1, '#8a5a2e'); r(43, 37, 1, 16, '#a8743f');
      r(16, 34, 6, 4, '#d9a468'); r(42, 34, 6, 4, '#d9a468'); r(23, 44, 5, 4, '#a8743f'); r(24, 43, 1, 6, '#a8743f'); r(37, 45, 3, 3, '#a8743f'); r(38, 43, 1, 5, '#a8743f');
    },
    books(r) {
      r(17, 14, 28, 39, '#5b3420'); r(18, 15, 26, 37, '#7d4c2f'); r(16, 13, 30, 2, '#a3683f');
      for (const y of [17, 29, 41]) { r(20, y, 22, 9, '#341d14'); r(20, y + 9, 22, 1, '#a3683f'); }
      const shelf = (y, items) => { let x = 21; for (const [w, h, c, t] of items) { r(x, y - h, w, h, c); if (t) r(x, y - h + 2, w, 1, t); x += w; } };
      shelf(26, [[2, 8, '#e2506a', '#ffcf6b'], [3, 7, '#4aa5c9'], [2, 8, '#ffcf6b', '#a8402f'], [3, 6, '#79dc8c'], [2, 8, '#b48bea', '#fff1da'], [2, 7, '#ff9d5c'], [4, 4, '#c8643c']]);
      shelf(38, [[3, 7, '#4aa5c9', '#fff1da'], [2, 8, '#ff9d5c'], [2, 7, '#fff1da', '#e2506a'], [5, 5, '#3fae68'], [2, 8, '#e2506a'], [3, 7, '#7a5cff', '#ffcf6b']]);
      shelf(50, [[2, 8, '#79dc8c'], [3, 7, '#e2506a', '#fff1da'], [6, 3, '#ffcf6b'], [2, 8, '#4aa5c9'], [3, 6, '#fff1da', '#4aa5c9'], [2, 8, '#d8405a']]);
    },
    bed(r) {
      r(110, 63, 40, 6, '#2f5a8c'); r(108, 60, 44, 7, '#4f8fd0'); r(108, 60, 44, 1, '#86bdf0'); r(112, 59, 36, 4, '#fff1da'); r(114, 61, 32, 3, '#e4cfae'); r(108, 66, 44, 1, '#356094'); r(127, 64, 6, 3, '#fff1da'); r(128, 65, 4, 1, '#e2506a');
    },
    poster(r) {
      r(106, 8, 18, 23, '#e8d3b0'); r(107, 9, 16, 21, '#ff9d5c'); r(107, 9, 16, 6, '#ffcf6b'); r(107, 13, 16, 3, '#ffb765'); r(116, 11, 4, 4, '#fff6e5');
      r(107, 21, 16, 9, '#d9643f'); r(107, 20, 7, 1, '#d9643f'); r(114, 23, 9, 7, '#a8402f'); r(116, 22, 5, 1, '#a8402f');
      r(110, 16, 1, 6, '#2c5a3b'); r(108, 15, 5, 1, '#3fae68'); r(109, 14, 3, 1, '#3fae68'); r(107, 16, 2, 1, '#3fae68'); r(112, 16, 2, 1, '#3fae68'); r(118, 20, 3, 2, '#7d4c2f'); r(119, 19, 1, 1, '#7d4c2f');
    },
    console(r, f, o) {
      r(122, 43, 28, 10, '#5b3420'); r(122, 42, 28, 1, '#a3683f'); r(124, 45, 11, 6, '#341d14'); r(137, 45, 11, 6, '#6d4128'); r(142, 48, 1, 1, '#ffcf6b');
      r(123, 25, 26, 16, K); r(124, 26, 24, 14, '#121c38'); r(133, 41, 6, 1, K);
      if (o.tv) {                                 // switched on: something more exciting
        r(124, 26, 24, 14, f % 8 < 4 ? '#2a4a9a' : '#2f55ae'); r(124, 36, 24, 4, '#3fae68');
        const x = 126 + f % 18, j = [0, 2, 4, 5, 4, 2][f % 6]; r(x, 33 - j, 3, 3, '#ff5d6c'); r(x, 32 - j, 3, 1, '#ffd34d');
        for (let i = 0; i < 3; i++) r(124 + (i * 9 + 27 - f) % 24, 30, 2, 2, '#ffd34d');
      } else { r(126, 28, 2, 1, '#2c3c68'); r(143, 35, 1, 1, f % 12 < 6 ? '#ff5d6c' : '#5a2033'); }
      r(126, 47, 8, 3, '#e9fbff'); r(127, 48, 1, 1, '#ff5d6c'); r(131, 48, 1, 1, '#4aa5c9');
    },
    lights(r, f, o) {
      const c = ['#ff5d6c', '#ffd34d', '#79dc8c', '#6fd0ff', '#c79bff'], quick = o.party ? 2 : 6;
      for (let i = 0; i < 28; i++) {
        const y = [1, 2, 3, 2][i % 4]; r(i * 6, y, 6, 1, '#4a3046');
        if (i % 2) { const lit = o.party ? (i + Math.floor(f / quick)) % 2 : (i + Math.floor(f / quick)) % 3; r(i * 6 + 2, y + 1, 2, 1, '#4a3046'); r(i * 6 + 2, y + 2, 2, 2, lit ? c[(i + (o.party ? Math.floor(f / 4) : 0)) % 5] : '#fff6e5'); }
      }
    },
    tank(r, f, o) {
      r(48, 42, 20, 11, '#5b3420'); r(48, 41, 20, 1, '#a3683f'); r(50, 44, 16, 7, '#6d4128'); r(57, 47, 2, 1, '#ffcf6b');
      r(49, 26, 18, 15, '#d5f4ff'); r(50, 29, 16, 11, '#3ba6d0'); r(50, 28, 16, 1, '#a8e6ff'); r(50, 38, 16, 2, '#ffcf6b'); r(50, 26, 1, 14, '#ffffff');
      const w = (f >> 2) % 2; r(62 + w, 34, 1, 4, '#3fae68'); r(64 - w, 32, 1, 6, '#2f9a5a'); r(52, 36, 4, 2, '#8d7fa8'); r(53, 35, 2, 1, '#a99cc4');
      const swim = (k, y, c, tail) => { const n = 9, s = (f * (o.flakes ? 1 : .5) + k * 7 | 0) % (n * 2), x = s < n ? s : n * 2 - 1 - s, right = s < n; r(52 + x, o.flakes ? 30 : y, 3, 2, c); r(right ? 51 + x : 55 + x, o.flakes ? 30 : y, 1, 2, tail); r(right ? 54 + x : 52 + x, o.flakes ? 30 : y, 1, 1, K); };
      swim(0, 31, '#ff9d5c', '#fff1da'); swim(1, 34, '#ffd34d', '#ff7a93');
      if (o.flakes) for (let i = 0; i < 5; i++) r(52 + i * 3, 27 + (f + i * 2) % 5, 1, 1, '#d8405a');
      r(60, 37 - f % 8, 1, 1, '#ffffff');
    },
    medal(r, f) {
      r(50, 8, 14, 14, '#c9a57a'); r(51, 9, 12, 12, '#fff1da'); r(51, 9, 12, 3, '#d8405a'); r(53, 7, 1, 3, K); r(60, 7, 1, 3, K);
      r(55, 13, 4, 1, '#f0a51e'); r(54, 14, 6, 4, '#ffc83d'); r(55, 18, 4, 1, '#d99a1c'); r(56, 15, 2, 2, '#fff0a6'); if (f % 20 < 3) r(54, 14, 1, 1, '#fff');
    },
    trophy(r, f, o) {
      r(127, 19, 26, 2, '#a3683f'); r(127, 21, 26, 1, '#5b3420'); r(130, 22, 1, 2, '#6d4128'); r(149, 22, 1, 2, '#6d4128');
      for (let i = 0; i < Math.min(3, o.trophies || 1); i++) {
        const x = 129 + i * 8;
        r(x, 8, 7, 1, '#fff0a6'); r(x + 1, 9, 5, 4, '#ffc83d'); r(x, 9, 1, 3, '#e39a1c'); r(x + 6, 9, 1, 3, '#e39a1c'); r(x + 2, 13, 3, 1, '#e39a1c'); r(x + 3, 14, 1, 2, '#c9780f'); r(x + 1, 16, 5, 3, '#6d4128'); r(x + 2, 17, 3, 1, '#ffc83d'); r(x + 2, 9, 1, 3, '#fff0a6'); if ((f + i * 7) % 24 < 3) r(x + 4, 10, 1, 1, '#fff');
      }
    },
    // On the window sill, or on top of the bookshelf once there is one.
    piggy(put, f, o) {
      const j = o.jingle ? f % 2 : 0, up = (o.items || []).includes('books');
      const r = (x, y, w, h, c) => put(up ? x - 55 : x, up ? y - 22 : y, w, h, c);
      r(80 + j, 27, 12, 7, '#ffc83d'); r(81 + j, 26, 10, 1, '#ffe07a'); r(92 + j, 29, 2, 3, '#e39a1c'); r(82 + j, 25, 3, 2, '#e39a1c'); r(89 + j, 28, 1, 1, K); r(81 + j, 34, 3, 2, '#d98f1a'); r(88 + j, 34, 3, 2, '#d98f1a'); r(79 + j, 29, 1, 2, '#e39a1c'); r(85 + j, 26, 3, 1, '#8a5a1a'); if (f % 22 < 3) r(83, 28, 2, 1, '#fff');
    },
  };
  // Back to front. The box is only there until the bookshelf is.
  const ORDER = ['lights', 'medal', 'poster', 'trophy', 'window', 'books', 'piggy', 'box', 'tank', 'console', 'lamp', 'plant', 'rug', 'bed'];
  // x, y, width, height of everything you can tap.
  const BOX = { rug: [41, 57, 88, 11], plant: [0, 14, 18, 41], lamp: [148, 12, 20, 44], box: [15, 33, 34, 21], books: [15, 12, 32, 42], bed: [107, 58, 46, 12], poster: [105, 7, 20, 25], console: [121, 24, 30, 30],
    lights: [0, 0, 168, 6], tank: [47, 25, 22, 29], medal: [49, 6, 16, 17], trophy: [126, 7, 28, 18], piggy: [78, 24, 17, 13], window: [68, 6, 34, 34] };
  const TREAT = {
    date: ['...kk.', '..kggk', '.koodk', 'koodk.', 'koddk.', '.kkk..'], skewer: ['....kk', '...kwk', '.kook.', 'kodok.', 'kook..', '.kk...'], gem: ['.kkkk.', 'kwbbbk', 'kbwbbk', '.kbbk.', '..kk..', '......'],
    fish: ['k.kkk.', 'kkbbbk', 'kbbwbk', 'kkbbbk', 'k.kkk.', '......'], cactus: ['..kk..', 'kkggkk', 'kggggk', 'kgggkk', '.kggk.', '..kk..'], battery: ['..kk..', '.kwwk.', '.kggk.', '.kggk.', '.kggk.', '.kkkk.'],
  };
  const TREATS = { g: '#4fc06d', o: '#a8582f', d: '#7d3a22', b: '#6fd0ff', w: '#ffffff', k: K };

  // Little things that float about. Each is drawn at a whole pixel.
  const BIT = {
    heart: ['.r.r.', 'rwrrr', 'rrrrr', '.rrr.', '..r..'], note: ['..yy', '..y.', '..y.', 'yyy.', 'yyy.'], star: ['..y..', '.yyy.', 'yywyy', '.yyy.', '..y..'], drop: ['.b.', 'bbb', 'bwb'], crumb: ['oo'], coin: ['.yy.', 'ywyy', 'yyyy', '.yy.'],
    bubble: ['.bb.', 'b.wb', 'b..b', '.bb.'], snow: ['w.w', '.w.', 'w.w'], puff: ['.ww.', 'wwww', '.ww.'], leaf: ['.g', 'gg'], feather: ['..w', '.ww', 'ww.'], flame: ['.r.', 'ryr', 'yyy'], bill: ['ggggg', 'gwwwg', 'ggggg'], red: ['rr'], gold: ['yy'], blue: ['bb'], zap: ['.y', 'yy', 'y.'],
    zed: ['wwww', '..w.', '.w..', 'wwww'], what: ['.ww.', 'w..w', '..w.', '....', '..w.'], spark: ['w'],
  };
  const BITS = { r: '#ff4d6a', w: '#ffffff', y: '#ffd34d', b: '#6fd0ff', o: '#d9a468', g: '#5fbf6e' };

  function room(ctx, w, o) {
    const x0 = Math.floor((w - RW) / 2), f = o.frame, theme = o.theme || 'hibiscus', { trim, cloth } = PL.look(theme);
    const at = (dx) => (x, y, ww, hh, colour) => { ctx.fillStyle = colour; ctx.fillRect(x + dx, y, ww, hh); };
    const r = at(x0), wide = at(0), t = Object.assign({ night: o.sky === 'night' }, o);
    ctx.clearRect(0, 0, w, RH);
    const place = PL.PLACES[o.place];
    if (place) {                                  // somewhere else entirely
      const sky = o.sky === 'rain' ? 'rain' : place.sky || o.sky, p = Object.assign({}, o, { sky });
      place.back(wide, w, f, p);
      for (const t of Object.values(place.things)) t.draw(t.wide ? wide : r, f, p, w);
      if (place.light) { ctx.globalAlpha = .1 + (f % 4) * .015; place.light(r); ctx.globalAlpha = 1; }
      if (o.sky === 'rain' && o.place !== 'arcade') for (let i = 0; i < w / 5; i++) wide((i * 37 + f * 2) % w, (i * 23 + f * 5) % 64, 1, 3, '#d3e8ff88');
      PL.fade(ctx, w, o.place === 'arcade' ? 4 : 12);
      if (o.who) someone(ctx, x0, o);
      floating(ctx, x0, o);
      edge(ctx, w);
      return;
    }
    // Wallpaper, faint enough for the theme to show through
    (PL.WALLS[o.wall] || PL.WALLS.match)(wide, w, f, theme);
    if ((o.wall || 'match') !== 'match' || theme === 'neon') PL.fade(ctx, w, 10);
    wide(0, FLOOR - 3, w, 3, trim[0]); if (theme !== 'neon') wide(0, FLOOR - 3, w, 1, '#ffffff'); wide(0, FLOOR - 1, w, 1, trim[1]);
    (PL.FLOORS[o.floor] || PL.FLOORS.match)(wide, w, x0, theme);
    const draw = Object.assign({}, FURNITURE, {
      window() {
        const sky = { day: ['#6fcaf3', '#a6e1fa', '#d9f5ff'], dusk: ['#e8678a', '#ff9d7a', '#ffd9a0'], night: ['#131a40', '#1f2a5c', '#34408a'], rain: ['#4e5b76', '#66748f', '#8a97ad'] }[o.sky];
        r(69, 7, 32, 30, '#5b3420'); r(70, 8, 30, 28, '#a3683f'); r(72, 10, 26, 24, sky[0]); r(72, 18, 26, 8, sky[1]); r(72, 26, 26, 8, sky[2]);
        if (o.sky === 'night') {
          r(89, 12, 4, 4, '#fff3c4'); r(88, 13, 1, 2, '#fff3c4'); r(91, 11, 1, 1, '#fff3c4'); r(91, 13, 1, 1, '#e6d69a');
          for (const [x, y] of [[74, 12], [78, 17], [94, 20], [75, 22], [86, 20], [82, 13]]) if ((f + x) % 18 > 3) r(x, y, 1, 1, '#ffffff');
          const c = f % 160; if (c < 8) r(74 + c * 2, 12 + c, 3, 1, '#ffffff');
        } else if (o.sky === 'rain') {
          r(74, 11, 12, 4, '#8f9cb3'); r(72, 13, 10, 3, '#a9b4c6'); r(84, 14, 12, 4, '#a9b4c6'); for (let i = 0; i < 13; i++) r(73 + (i * 5) % 25, 18 + (i * 7 + f * 2) % 15, 1, 2, '#d3e8ff');
          if (f % 90 < 2) r(72, 10, 26, 24, '#eef4ff');
        } else {
          r(88, 12, 5, 5, '#fff3a8'); r(89, 11, 3, 7, '#fff3a8'); r(87, 13, 7, 3, '#fff3a8');
          const clip = (x, y, n, h, c) => { const a = Math.max(0, x), b = Math.min(26, x + n); if (b > a) r(72 + a, y, b - a, h, c); }, c = Math.floor(f / 12) % 46 - 12;
          clip(c, 19, 9, 2, '#ffffff'); clip(c + 2, 18, 5, 1, '#ffffff'); clip(30 - c, 14, 6, 1, '#ffffffcc');
          const b = f % 120; if (b < 34) { clip(b - 4, 22 - (b >> 3), 1, 1, K); clip(b - 3, 22 - (b >> 3) + (b % 4 < 2 ? -1 : 0), 1, 1, K); clip(b - 2, 22 - (b >> 3), 1, 1, K); }
        }
        if (theme === 'neon') {                     // the glowing city
          r(72, 10, 26, 24, '#120a2e'); r(72, 20, 26, 14, '#2a1254'); for (let i = 0; i < 6; i++) r(80 - (i < 3 ? i : 5 - i) - 1, 13 + i * 2, 11 + (i < 3 ? i : 5 - i) * 2, 1, i < 3 ? '#ffd34d' : '#ff3fc8');
          for (const [x, y, n, c] of [[72, 22, 5, '#23d5ff'], [78, 18, 4, '#ff3fc8'], [83, 25, 5, '#23d5ff'], [89, 16, 4, '#ff3fc8'], [94, 23, 4, '#23d5ff']]) { r(x, y, n, 34 - y, '#0d0824'); r(x, y, n, 1, c); for (let q = y + 3; q < 33; q += 3) if ((q + x + (f >> 4)) % 5) r(x + 1 + q % 2, q, 1, 1, c); }
        } else if (theme === 'sakura') {
          r(72, 30, 26, 4, '#9cc78a'); r(74, 29, 9, 1, '#9cc78a'); r(77, 27, 7, 3, '#8a97c4'); r(79, 25, 3, 2, '#a4b0d6'); r(80, 25, 1, 1, '#ffffff');
          r(86, 13, 12, 2, '#7d4c3f'); r(84, 15, 4, 1, '#7d4c3f'); r(92, 11, 2, 3, '#7d4c3f'); for (const [x, y] of [[83, 13], [86, 10], [90, 9], [94, 11], [88, 15], [95, 15], [92, 17]]) { r(x, y, 4, 3, '#ffb3c8'); r(x + 1, y, 2, 1, '#ffe3ea'); }
          for (let i = 0; i < 5; i++) { const y = (f + i * 7) % 24; r(73 + (i * 6 + (f >> 2)) % 24, 10 + y, 1, 1, '#ffd3de'); }
        } else {
        // Dunes and a far-off skyline
        const far = o.sky === 'night' ? '#0f1534' : o.sky === 'rain' ? '#4a566e' : '#e09a5a', near = o.sky === 'night' ? '#1b2145' : o.sky === 'rain' ? '#5f6b84' : '#f0c27b';
        r(76, 25, 2, 6, far); r(79, 27, 3, 4, far); r(83, 21, 1, 10, far); r(82, 25, 3, 6, far); r(87, 26, 3, 5, far); r(72, 30, 26, 4, near); r(74, 29, 9, 1, near); r(90, 29, 6, 1, near);
        if (o.sky === 'night') for (const [x, y] of [[76, 27], [80, 28], [83, 26], [88, 28]]) r(x, y, 1, 1, (f + x * 3) % 40 > 6 ? '#ffd97e' : '#6d5a3a');
        }
        r(84, 10, 2, 24, '#a3683f'); r(72, 21, 26, 1, '#a3683f'); r(67, 36, 36, 3, '#c98a56'); r(67, 36, 36, 1, '#e2b27a');
        const sway = (f >> 4) % 2; for (const [x, d] of [[65, sway], [98, -sway]]) { r(x, 6, 7, 26, cloth[0]); r(x + 1 + (d > 0 ? 1 : 0), 6, 1, 26, cloth[1]); r(x + 4, 6, 1, 26, cloth[2]); r(x, 31, 7, 1, '#ffcf6b'); } r(63, 5, 44, 1, '#ffcf6b');
      },
    });
    for (const id of ORDER) if (id === 'window' || (id === 'box' ? !o.items.includes('books') : o.items.includes(id))) draw[id](at(x0 + shift(o, id)), f, t);
    if (o.sky === 'night') {                      // evening light, and a glow round the lamp
      ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = .24; wide(0, 0, w, RH, '#0d0a2e'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    if (o.items.includes('lamp') && !o.off && (o.sky === 'night' || o.sky === 'rain' || o.sky === 'dusk')) { ctx.globalAlpha = .15; for (let y = 0; y < 30; y++) at(x0 + shift(o, 'lamp'))(148 - (y >> 1), 24 + y, 20 + (y >> 1) * 2, 1, '#ffdf8a'); ctx.globalAlpha = 1; }
    if (o.tv && o.items.includes('console')) { ctx.globalAlpha = .1; for (let y = 0; y < 22; y++) at(x0 + shift(o, 'console'))(122 - y, 42 + y, 28 + y, 1, '#6fa8ff'); ctx.globalAlpha = 1; }
    if (o.who) someone(ctx, x0, o);
    if (theme === 'sakura') for (let i = 0; i < 7; i++) { const y = (f * .6 + i * 13) % 74, x = (i * 27 + Math.sin(f / 9 + i) * 5 + f * .25) % w; PL.petal(wide, Math.round(x), Math.round(y) - 2, i % 2 ? '#ffd3de' : '#ff9cb8'); }
    if (o.held) { const [x, y, ww, hh] = boxOf(o, o.held); for (let i = 0; i < ww; i += 3) { r(x + i, y - 2, 2, 1, '#ffffff'); r(x + i, y + hh + 1, 2, 1, '#ffffff'); } for (let i = 0; i < hh; i += 3) { r(x - 2, y + i, 1, 2, '#ffffff'); r(x + ww + 1, y + i, 1, 2, '#ffffff'); } }
    floating(ctx, x0, o);
    edge(ctx, w);
  }
  const floating = (ctx, x0, o) => { for (const b of o.bits || []) paint(ctx, b.kind === 'treat' ? TREAT[b.art] : BIT[b.kind], b.kind === 'treat' ? TREATS : BITS, Math.round(b.x + x0), Math.round(b.y)); };
  // Dithered bottom edge
  const edge = (ctx, w) => { for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) if ((x + y * 2) % 4 < y) ctx.clearRect(x, RH - 4 + y, 1, 1); };
  // How far you've moved something from its usual spot. The piggy bank rides on the bookshelf.
  const FIXED = ['lights', 'window', 'piggy'];
  const shift = (o, id) => id === 'piggy' && o.items.includes('books') ? shift(o, 'books') : FIXED.includes(id) ? 0 : (o.layout || {})[id] || 0;
  const boxOf = (o, id) => { const [x, y, w, h] = BOX[id]; return id === 'piggy' && o.items.includes('books') ? [x - 55 + shift(o, id), y - 22, w, h] : [x + shift(o, id), y, w, h]; };
  const within = (id, dx) => Math.round(Math.max(-BOX[id][0], Math.min(RW - BOX[id][0] - BOX[id][2], dx)));
  // The character: o.x is where they stand, o.act what they're up to, o.t how far into it.
  // A skit (skits.js): a pose, with props behind and in front. Everything is
  // measured from between their feet, so it works for everyone, anywhere.
  function perform(ctx, x0, o) {
    const skit = K_.get(o.skit), gag = o.gag === null ? null : skit.poke[o.gag], t = gag ? o.g : o.t, now = gag || skit;
    const { base, dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, alpha = 1, hide, ...own } = (now.pose || skit.pose || (() => ({})))(t, o);
    const pose = Object.assign({}, base && U.pose(base, t), own), cx = x0 + Math.round(o.x), feet = 66;
    const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(cx + x), Math.round(feet + y), w, h); };
    const j = U.joints(o.who, pose, t), move = (p) => ({ x: p.x + Math.round(dx), y: p.y - Math.round(dy) });
    const k = { r, f: o.frame, who: o.who, o, L: move(j.L), R: move(j.R), head: move(j.head), eyes: move(j.eyes), treat: U.treat(o.who),
      // An outlined box with a lit top edge.
      b(x, y, w, h, c, lit = '#ffffff66') { r(x, y, w, h, K); r(x + 1, y + 1, w - 2, h - 2, c); if (lit) r(x + 1, y + 1, w - 2, 1, lit); },
      disc(x, y, n, c) { for (let i = -n; i <= n; i++) { const q = Math.floor(Math.sqrt(n * n - i * i) + .3); r(x - q, y + i, q * 2 + 1, 1, c); } },
      line(x1, y1, x2, y2, c, w = 1) { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1); for (let i = 0; i <= n; i++) r(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, w, w, c); },
      bit: (kind, x, y) => paint(ctx, BIT[kind], BITS, Math.round(cx + x), Math.round(feet + y)),
      art: (rows, pal, x, y) => paint(ctx, rows, pal, Math.round(cx + x), Math.round(feet + y)),
      treatAt: (x, y, n = 6) => paint(ctx, TREAT[U.treat(o.who)].slice(0, n), TREATS, Math.round(cx + x), Math.round(feet + y)),
      dim: (n, c = '#0d0a2e') => { ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = n; ctx.fillStyle = c; ctx.fillRect(0, 0, ctx.canvas.width, RH); ctx.restore(); },
      // Another one of them: in a mirror, a photo or a hammock.
      me(more, x = 0, y = 0, size = 1) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(cx + x), Math.round(feet + y)); ctx.scale(size, Math.abs(size)); ctx.drawImage(U.draw(o.who, Object.assign({}, pose, more), t, 'calm', o.wear), -20, -38 - U.UP); ctx.restore(); },
    };
    const back = gag && 'back' in gag ? gag.back : skit.back, front = gag && 'draw' in gag ? gag.draw : skit.draw;
    if (back) back(k, t);
    if (!hide) {
      const slim = Math.max(5, 12 - dy / 5);
      if (!rot && dy < 40) { r(dx - slim, 0, slim * 2, 1, '#00000040'); r(dx - slim + 2, 1, slim * 2 - 4, 1, '#00000040'); }
      ctx.save();
      ctx.imageSmoothingEnabled = false; ctx.globalAlpha = alpha;
      if (dy < 0 && !rot) { ctx.beginPath(); ctx.rect(0, 0, ctx.canvas.width, feet); ctx.clip(); }      // down inside something
      ctx.translate(cx + Math.round(dx), feet - Math.round(dy));
      if (rot) { ctx.translate(0, -18); ctx.rotate(rot * Math.PI / 2); ctx.translate(0, 18); }
      ctx.scale(sx, sy);
      ctx.drawImage(U.draw(o.who, pose, t, 'calm', o.wear), -20, -38 - U.UP);
      ctx.restore();
    }
    if (front) front(k, t);
  }
  function someone(ctx, x0, o) {
    if (o.act === 'skit' && K_.get(o.skit)) { perform(ctx, x0, o); return; }
    const act = o.act || 'idle', t = o.act ? o.t || 0 : o.frame, nap = act === 'sleep' || (!o.act && o.mood === 'sleep'), home = !PL.PLACES[o.place], abed = nap && home && o.items.includes('bed');
    const cx = x0 + Math.round(abed ? 130 + shift(o, 'bed') : o.x), feet = abed ? 65 : 66;
    const lift = act === 'flip' ? [0, 6, 12, 16, 18, 18, 16, 12, 6, 0][Math.min(9, t)] : act === 'cheer' ? [0, 3, 5, 5, 3, 0][t % 6] : act === 'spin' ? 2 : 0;
    const pose = { flip: 'cheer', spin: 'cheer', walk: 'walk', toast: t < 26 ? 'game' : 'eat' }[act] || act, img = U.draw(o.who, pose, t, o.mood, o.wear);
    const slim = lift > 8 ? 9 : 12;
    ctx.fillStyle = '#00000040'; if (!abed) { ctx.fillRect(cx - slim, feet, slim * 2, 1); ctx.fillRect(cx - slim + 2, feet + 1, slim * 2 - 4, 1); }
    ctx.save();
    if (act === 'faint' || (!o.act && o.mood === 'faint')) { ctx.translate(cx + 19, feet - 33); ctx.rotate(Math.PI / 2); ctx.drawImage(img, 0, -U.UP); }
    else {
      ctx.translate(cx, feet - lift - 18);
      if (act === 'flip') ctx.rotate(-Math.min(4, Math.floor(t / 2.25)) * Math.PI / 2);
      if (o.left && act === 'walk' || o.left && ['water', 'game'].includes(act)) ctx.scale(-1, 1);
      if (act === 'spin') ctx.scale([1, .6, .2, -.2, -.6, -1, -.6, -.2, .2, .6][t % 10] || .2, 1);
      ctx.drawImage(img, -20, -20 - U.UP);
    }
    ctx.restore();
    const bit = (kind, x, y) => paint(ctx, BIT[kind], BITS, Math.round(x), Math.round(y));
    const f = o.frame;
    if (nap) { const z = Math.floor(f / 5) % 5; bit('zed', cx + 2 + z, feet - 24 - z * 2); if (z > 2) bit('zed', cx + 8, feet - 34); }
    if (act === 'faint' || (!o.act && o.mood === 'faint')) for (let i = 0; i < 3; i++) { const a = f / 5 + i * 2.1; bit('star', cx + 10 + Math.cos(a) * 9 - 2, feet - 26 + Math.sin(a) * 2.5); }
    if (act === 'cry' || (!o.act && o.mood === 'sad' && f % 60 < 40)) for (const [s, k] of [[-1, 0], [1, 3]]) { const y = (f + k) % 7; ctx.fillStyle = '#6fd0ff'; ctx.fillRect(cx + s * (o.who === 'coin' ? 5 : 6) - 1, feet - 18 + y * 1.5 | 0, 1, 2); if (act === 'cry') ctx.fillRect(cx + s * (9 + y) - 1, feet - 20 + (y - 3) ** 2 / 2 | 0, 2, 2); }
    if (!o.act && o.mood === 'worried') { const y = f % 12; if (y < 8) bit('drop', cx + 9, feet - 34 + (y >> 1)); }
    if (act === 'juggle') for (let i = 0; i < 3; i++) { const a = (t + i * 6) % 18 / 18; bit('coin', cx - 11 + a * 20, feet - 16 - Math.sin(a * Math.PI) * 26); }
    if (act === 'toast' && t < 26) { for (let i = 0; i < 12; i++) { ctx.fillStyle = '#8a5a2e'; ctx.fillRect(cx + 9 + i, feet - 14 - (i >> 2), 1, 1); } ctx.fillStyle = t < 12 ? '#ffffff' : t < 20 ? '#ffe0b0' : '#d99a5a'; ctx.fillRect(cx + 20, feet - 20, 5, 5); }
    if (act === 'think') bit('what', cx + 12, feet - 38 - (f % 12 < 6 ? 0 : 1));
    if (act === 'eat' && t < 26) { const size = t < 8 ? 6 : t < 16 ? 5 : 4; paint(ctx, TREAT[U.treat(o.who)].slice(0, size), TREATS, cx - 3, feet - (o.who === 'coin' ? 14 : 17) + (6 - size)); }
    if (act === 'water') { ctx.fillStyle = '#4bb7dd'; const s = o.left ? -1 : 1; ctx.fillRect(cx + s * 13 - 3, feet - 17, 7, 5); ctx.fillRect(cx + s * 18 - 1, feet - 19, 3, 2); ctx.fillStyle = '#a8e6ff'; ctx.fillRect(cx + s * 13 - 3, feet - 17, 7, 1); }
  }

  // ── Badges and hearts ──────────────────────────────────────
  const ART = {
    receipt: ['.kkkkkkkkk.', '.kwwwwwwwk.', '.kwaaaaawk.', '.kwwwwwwwk.', '.kwaaawwwk.', '.kwwwwwwwk.', '.kwaaaaawk.', '.kwwwwwwwk.', '.kwwwwbbwk.', '.kwkwkwkwk.', '..k.k.k.k..'],
    phone: ['..kkkkkkk..', '..kbbbbbk..', '..kwwwwwk..', '..kwaaawk..', '..kwwwwwk..', '..kwaawwk..', '..kwwwwwk..', '..kaaaaak..', '..kbbkbbk..', '..kbbbbbk..', '..kkkkkkk..'],
    flame: ['.....k.....', '....kak....', '....kaak...', '..k.kaaak..', '.kakaaaak..', '.kaaabaaak.', 'kaaabbbaak.', 'kaabbwbbak.', '.kabwwwbak.', '..kabwbak..', '...kkkkk...'],
    calendar: ['..kk...kk..', '.kkkkkkkkk.', 'kaaaaaaaaak', 'kaaaaaaaaak', 'kwwwwbwwwwk', 'kwwwbbbwwwk', 'kwbbbbbbbwk', 'kwwbbbbbwwk', 'kwwbbwbbwwk', 'kwwwwwwwwwk', '.kkkkkkkkk.'],
    chain: ['kkkk.......', 'kaaakk.....', 'kakkaak..b.', 'kak.kak.b..', 'kaakkak....', '.kaaak.b.bb', '..kkk.kkk..', '.b...kaaak.', 'b.b.kakkkak', '....kaakaak', '.....kkkkk.'],
    trophy: ['.kkkkkkkkk.', 'kkaabaaaakk', 'kakabaaakak', 'kakabaaakak', '.kkabaaakk.', '..kaaaaak..', '...kaaak...', '....kak....', '....kak....', '...kbbbk...', '..kkkkkkk..'],
    piggy: ['....kkkk...', '...kbbbbk..', '..kk.bb.kk.', '.kaakkkkaak', 'kaaaaaaaaak', 'kaaaaaaakak', 'kabaaaaaaaa', 'kaaaaaaaaak', '.kaaaaaaak.', '.kakkkkkak.', '.kkk...kkk.'],
    scroll: ['.kkkkkkkk..', 'kbbkwwwwwk.', 'kbbkwwwwwk.', '.kkkwaaawk.', '...kwwwwwk.', '...kwaaawk.', '...kwwwwwk.', '...kwaawwkk', '...kwwwkbbk', '....kkkkbbk', '........kk.'],
    heart: ['...........', '..kk...kk..', '.kaak.kaak.', 'kabaakaaaak', 'kabaaaaaaak', 'kaaaaaaaaak', '.kaaaaaaak.', '..kaaaaak..', '...kaaak...', '....kak....', '.....k.....'],
    coin: ['...kkkkk...', '..kaaaaak..', '.kabbbbbak.', 'kabbaaabbak', 'kabawwabbak', 'kabawaabbak', 'kabaaaabbak', 'kabbaaabbak', '.kabbbbbak.', '..kaaaaak..', '...kkkkk...'],
    bowl: ['....kk.kk..', '...kbbkbbk.', '..kbbbbbbk.', '.kbwbbbbbbk', 'kkkkkkkkkkk', 'kaaaaaaaaak', 'kawwwwwwwak', '.kaaaaaaak.', '.kaaaaaaak.', '..kaaaaak..', '..kkkkkkk..'],
    lock: ['...kkkkk...', '..kaaaaak..', '..kak.kak..', '..kak.kak..', '.kkkkkkkkk.', '.kbbbbbbbk.', '.kbbbkbbbk.', '.kbbkkkbbk.', '.kbbbkbbbk.', '.kbbbbbbbk.', '.kkkkkkkkk.'],
  };
  const TINT = {
    receipt: [['#4aa5c9', '#3fae68']], phone: [['#4bb7dd', '#4a3f63']], flame: [['#ff7a3d', '#ffcf4d'], ['#e8364f', '#ffa53d'], ['#7a5cff', '#7fe0ff']],
    calendar: [['#e2506a', '#ffc83d'], ['#7a5cff', '#ffc83d']], chain: [['#a9b4c6', '#ffcf4d'], ['#ffc83d', '#ff7a3d']], trophy: [['#ffc83d', '#fff0a6']],
    piggy: [['#ff9ac2', '#ffc83d'], ['#ffc83d', '#fff0a6']], scroll: [['#a8743f', '#d9a468'], ['#e2506a', '#ffc83d']], heart: [['#ff4d6a', '#ffd0d8'], ['#ff7ab8', '#ffe07a']], coin: [['#ffc93a', '#d98f1a']], bowl: [['#4f8fd0', '#c8643c']], lock: [['#a9b4c6', '#ffc83d']],
  };
  // A still picture of any sprite, as a canvas that CSS scales up crisply.
  function still(rows, pal, label) {
    const [c, ctx] = board(rows[0].length, rows.length);
    paint(ctx, rows, pal);
    c.className = 'px';
    if (label) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); } else c.setAttribute('aria-hidden', 'true');
    return c;
  }
  const badge = (art, tint = 0) => { const [a, b] = TINT[art][tint] || TINT[art][0]; return still(ART[art], { a, b }); };
  const HEART = ['.kk.kk.', 'kaakaak', 'kabaaak', 'kaaaaak', '.kaaak.', '..kak..', '...k...'];
  const heart = (full) => still(HEART, full ? { a: '#ff4d6a', b: '#ffd0d8' } : { a: '#00000055', b: '#00000055' });
  function frame(w, h, label, draw) {
    const [c, ctx] = board(w, h);
    draw(ctx);
    c.className = 'px';
    if (label) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); } else c.setAttribute('aria-hidden', 'true');
    return c;
  }
  const LOOKS = { happy: ['wave', 1, 'happy'], calm: ['idle', 5, 'calm'], worried: ['idle', 4, 'worried'], sad: ['idle', 4, 'sad'] };
  // A still of the whole character, or just their face.
  // Dressed ones need the space for a hat.
  const portrait = (id, mood = 'calm', label, wear = null) => { const up = wear ? U.UP : 0; return frame(S, S + up, label, ctx => ctx.drawImage(U.draw(id, ...(LOOKS[mood] || LOOKS.calm), wear), 0, up - U.UP)); };
  const bust = (id, mood = 'calm', wear = null) => { const up = wear && wear.head ? 8 : 0; return frame(30, 27 + up, '', ctx => ctx.drawImage(U.draw(id, 'idle', 5, mood, wear), -5, up - U.UP - (id === 'coin' ? 4 : 0))); };
  const treat = (id) => still(TREAT[U.treat(id)], TREATS);
  function piece(id) {
    const [x, y, w, h] = id === 'lights' ? [0, 0, 60, 7] : BOX[id], [c, ctx] = board(w, h);
    FURNITURE[id]((a, b, ww, hh, colour) => { ctx.fillStyle = colour; ctx.fillRect(a - x, b - y, ww, hh); }, 4, { trophies: 3, tv: true, grown: true });
    c.className = 'px'; c.setAttribute('aria-hidden', 'true');
    return c;
  }

  // ── A living scene ─────────────────────────────────────────
  // Ten frames a second, only while it's on screen. Still if you prefer less motion.
  // How long each act lasts, and what floats off while it does.
  const ACTS = { wave: [22], pet: [16, 'heart', 4], cheer: [18, 'star', 3], dance: [48, 'note', 6], eat: [30, 'crumb', 3], think: [26], talk: [18], yawn: [22], sit: [50], juggle: [54], flip: [10, 'star', 3], spin: [20, 'spark', 1], cry: [30], look: [22], water: [24, 'drop', 3], toast: [46], game: [110], sleep: [120] };
  const REACH = [24, 144];                          // how far they can walk
  let live = null;
  function scene(canvas, options) {
    if (live) live.stop();
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    const o = Object.assign({ frame: 0, x: 84, act: '', t: 0, bits: [], next: null, rest: 24 }, options);
    let timer = 0, w = 0;
    const size = () => {
      const dpr = devicePixelRatio || 1, wide = canvas.parentElement.clientWidth;
      if (!wide) return;
      // Whole device pixels per art pixel, so every square is the same size.
      const k = Math.max(1, Math.floor(Math.min(wide, 460) * dpr / RW + .3));
      w = Math.ceil(wide * dpr / k);
      canvas.width = w; canvas.height = RH;
      canvas.style.width = `${w * k / dpr}px`; canvas.style.height = `${RH * k / dpr}px`;
    };
    const draw = () => { if (w) room(ctx, w, o); };
    const down = () => o.mood === 'faint';
    const FALL = { crumb: .9, drop: .9, snow: .7, leaf: .7, feather: .5, bill: .9, red: 1.2, gold: 1.2, blue: 1.2 };
    const emit = (kind, n = 1, x = o.x, y = 32, spread = 22) => { for (let i = 0; i < n; i++) o.bits.push({ kind, x: x - 2 + (Math.random() - .5) * spread, y: y + (Math.random() - .5) * 10, dx: (Math.random() - .5) * .8, dy: FALL[kind] || -.9 - Math.random() * .5, left: (FALL[kind] ? 20 : 12) + Math.random() * 8 }); };
    // 'skit:guitar' starts that skit. Anything else is one of the acts above.
    const start = (act) => { o.t = 0; o.gag = null; o.pokes = 0; if (act.startsWith('skit:')) { o.act = 'skit'; o.skit = act.slice(5); } else o.act = act; };
    const over = () => { o.act = ''; o.gag = null; o.rest = 16 + Math.random() * 30; };
    // One tick of a skit, or of what happens when it's poked.
    function skit() {
      const s = K_.get(o.skit);
      if (!s) { over(); return; }
      const g = o.gag === null ? null : s.poke[o.gag], b = (g || s).bits;
      const n = g ? ++o.g : ++o.t;
      if (b && n % b[1] === 1 % b[1]) for (const kind of [].concat(b[0])) emit(kind, 1, o.x + (b[2] || 0), 66 + (b[3] ?? -34), b[4]);
      if (g && n >= (g.n || 28)) { o.gag = null; if (g.end) over(); } else if (!g && n >= (s.n || 320)) over();
    }
    const place = () => PL.PLACES[o.place], reach = () => (place() || {}).reach || REACH;
    // Walk somewhere, then do something there.
    const go = (x, then) => { o.goal = Math.max(reach()[0], Math.min(reach()[1], x)); o.next = then || null; if (quiet) { o.x = o.goal; o.goal = null; if (then) start(then); draw(); } else { o.left = o.goal < o.x; start('walk'); } };
    const idle = () => {
      const next = o.pickSkit && Math.random() < .2 && o.pickSkit();
      if (next) { go(84, `skit:${next}`); return; }
      const roll = Math.random(), has = (id) => o.items.includes(id);
      if (o.mood === 'sad' || o.mood === 'worried') return roll < .5 ? go(o.x + (Math.random() - .5) * 60) : start(o.mood === 'sad' && roll < .75 ? 'cry' : 'look');
      if (place()) {
        const all = Object.entries(place().things).filter(([, t]) => t.act && t.act !== 'sleep' && t.act !== 'dance');
        if (roll < .4) go(REACH[0] + 14 + Math.random() * 96); else if (roll < .75) self.use(all[Math.floor(Math.random() * all.length)][0]); else start(roll < .85 ? 'look' : roll < .93 ? 'wave' : 'yawn');
        return;
      }
      if (roll < .4) go(REACH[0] + 14 + Math.random() * 96);
      else if (roll < .52) start('look');
      else if (roll < .62) start('sit');
      else if (roll < .7) start('yawn');
      else if (roll < .78) start('wave');
      else if (roll < .86 && has('plant')) self.use('plant');
      else if (roll < .93 && has('console')) self.use('console');
      else if (o.mood === 'happy') start('dance');
    };
    const timers = o.timers = o.timers || {};
    const tick = () => {
      if (!canvas.isConnected) { self.stop(); return; }
      if (document.hidden) return;
      o.frame++;
      if (o.held) { draw(); return; }              // you're moving the furniture
      for (const k of Object.keys(timers)) if (--timers[k] <= 0) { delete timers[k]; o[k] = false; }
      for (const b of o.bits) { b.x += b.dx; b.y += b.dy; b.left--; }
      o.bits = o.bits.filter(b => b.left > 0);
      if (o.act === 'walk') {
        o.t++;
        const gap = o.goal - o.x;
        if (Math.abs(gap) < 2) { o.x = o.goal; const then = o.next; o.next = null; o.goal = null; if (then) start(then); else { o.act = ''; o.rest = 14 + Math.random() * 30; } } else o.x += Math.sign(gap) * 1.6;
      } else if (o.act === 'skit') skit();
      else if (o.act) {
        const [n, kind, gapped] = ACTS[o.act] || [20];
        o.t++;
        if (kind && o.t % gapped === 1) emit(kind, 1, o.act === 'water' ? o.x + (o.left ? -18 : 18) : o.x, o.act === 'eat' ? 50 : o.act === 'water' ? 48 : 32);
        if (o.t >= n) { o.act = ''; o.rest = 16 + Math.random() * 30; }
      } else if (!down() && o.mood !== 'sleep' && --o.rest < 0) idle();
      draw();
    };
    const self = {
      stop() { clearInterval(timer); removeEventListener('resize', resized); if (live === self) live = null; },
      // Do something now. Nothing gets them up once they've fainted.
      act(name, bits, n = 4) { if (down()) { emit('spark', 3); draw(); return false; } o.goal = null; o.next = null; start(name); if (bits) emit(bits, n); if (quiet) o.t = 3; draw(); return true; },
      go: (x, then) => { if (!down()) go(x, then); },
      // Caught in the middle of something, wherever the last one left off.
      perform(id) { if (down()) return false; o.goal = null; o.next = null; o.x = Math.max(reach()[0], Math.min(reach()[1], 84)); start(`skit:${id}`); if (quiet) o.t = 12; draw(); return true; },
      settle() { if (quiet && o.act === 'skit' && o.gag !== null) { o.gag = null; draw(); } },
      get skit() { return o.act === 'skit' ? o.skit : ''; },
      // Tapped while busy: something happens, and then they carry on. Returns what they say.
      poke() {
        const s = o.act === 'skit' && K_.get(o.skit);
        if (!s) return '';
        o.gag = o.pokes++ % s.poke.length; o.g = quiet ? 10 : 0;
        const g = s.poke[o.gag];
        if (g.pop && !quiet) emit(g.pop[0], g.pop[1], o.x + (g.pop[2] || 0), 66 + (g.pop[3] ?? -34), g.pop[4]);
        draw();
        if (quiet) setTimeout(() => { if (live) live.settle(); }, 2600);      // the page may have been redrawn by then
        return g.say;
      },
      emit: (...a) => { emit(...a); draw(); },
      // Something in the room, used by whoever lives there.
      use(id) {
        const on = (k, n) => { o[k] = true; timers[k] = n; }, there = place(), d = there ? 0 : shift(o, id);
        if (there) {
          const t = there.things[id];
          if (!t) return;
          if (t.flag) on(t.flag, t.ticks);
          if (t.act) go(t.x, t.act);
          draw();
          return;
        }
        if (id === 'lamp') o.off = !o.off;
        else if (id === 'lights') { on('party', 60); if (!down()) self.act('dance'); }
        else if (id === 'plant') { on('grown', 400); go(36 + d, 'water'); o.left = true; }
        else if (id === 'tank') { on('flakes', 50); go(72 + d, 'cheer'); }
        else if (id === 'console') { on('tv', 150); go(108 + d, 'game'); }
        else if (id === 'bed') go(126 + d, 'sleep');
        else if (id === 'piggy') on('jingle', 8);
        else if (id === 'rug') go(84 + d, 'dance');
        else if (id === 'books') go(50 + d, 'think');
        else if (id === 'box') go(50 + d, 'spin');
        else if (id === 'window') go(84, 'look');
        else go({ medal: 58, poster: 114, trophy: 138 }[id] + d || 84, 'cheer');
        draw();
      },
      // What's under a tap: 'who', a piece of furniture, or 'floor'. A keyboard press is always 'who'.
      // With `rug`, for moving things: also the rug, and never 'who'.
      hit(ev, rug) {
        const b = canvas.getBoundingClientRect(), k = b.width / w;
        if (!ev.detail && !ev.clientX) return { id: 'who', x: o.x };
        const x = (ev.clientX - b.left) / k - Math.floor((w - RW) / 2), y = (ev.clientY - b.top) / k;
        const there = place(), abed = !there && (o.act === 'sleep' || (!o.act && o.mood === 'sleep')) && o.items.includes('bed');
        if (!rug && o.act === 'skit' && Math.abs(x - o.x) < 36 && y > 6) return { id: 'who', x };
        if (!rug && Math.abs(x - (abed ? 130 + shift(o, 'bed') : o.x)) < 15 && y > (abed ? 42 : 28)) return { id: 'who', x };
        if (there) {
          for (const [id, { box: [a, c, ww, hh] }] of Object.entries(there.things).reverse()) if (x >= a - 1 && x <= a + ww + 1 && y >= c - 1 && y <= c + hh + 1) return { id, x };
          return { id: y > FLOOR ? 'floor' : 'wall', x };
        }
        for (const id of [...ORDER].reverse()) {
          if (id !== 'window' && !(id === 'box' ? !o.items.includes('books') : o.items.includes(id))) continue;
          const [a, c, ww, hh] = boxOf(o, id);
          if (x >= a - 1 && x <= a + ww + 1 && y >= c - 1 && y <= c + hh + 1 && (id !== 'rug' || rug)) return { id, x };
        }
        return { id: y > FLOOR ? 'floor' : 'wall', x };
      },
      // Moving furniture: pick up, slide along the wall, put down.
      hold(id) { o.held = id; draw(); },
      slide(id, dx) { o.layout = Object.assign({}, o.layout, { [id]: within(id, dx) }); draw(); return o.layout; },
      get scale() { return canvas.getBoundingClientRect().width / w; },
      still: quiet,
      get options() { return o; },
    };
    const resized = () => { size(); draw(); };
    addEventListener('resize', resized);
    size(); draw();
    if (!quiet) timer = setInterval(tick, 100);
    live = self;
    return self;
  }

  // ── A strip of landscape for the other tabs ────────────────
  // Half the size of the room, with your character passing through.
  const VH = 46, GROUND = 40;
  const VISTA = {
    activity(r, w, f) {                           // a row of little shops
      const c = [['#ff5d6c', '#fff6e5'], ['#4aa5c9', '#fff6e5'], ['#ffc83d', '#c8643c'], ['#3fae68', '#fff6e5'], ['#a86fff', '#fff6e5']];
      for (let i = 0, x = 6; x < w - 24; i++, x += 46) {
        const [a, b] = c[i % 5], tall = 26 + i % 3 * 3, y = GROUND - tall;
        r(x, y, 36, tall, ['#e8d3b0', '#d9c0dc', '#c9dfe8'][i % 3]); r(x, y, 36, 2, '#ffffff88'); r(x + 4, y + 14, 12, 9, '#6fbfe0'); r(x + 5, y + 15, 3, 7, '#c8efff'); r(x + 22, y + 13, 9, tall - 13, '#7d4c2f'); r(x + 28, y + 19, 1, 1, '#ffcf6b');
        for (let k = 0; k < 6; k++) r(x + k * 6, y + 7, 6, 4 + (k % 2), k % 2 ? b : a); r(x + 10, y + 3, 16, 3, a); if ((f >> 4) % 5 === i % 5) r(x + 4, y + 14, 12, 9, '#ffe9a866');
      }
    },
    insights(r, w, f) {                           // hills made of bars
      for (let i = 0, x = 0; x < w; i++, x += 12) { const n = 8 + Math.round((Math.sin(i / 2.1) + 1) * 8 + PL.rnd(i) * 7), up = Math.min(n, f * 1.2 - i | 0); if (up <= 0) continue; const c = ['#6fd0ff', '#79dc8c', '#ffd34d', '#ff9d5c', '#ff7ab8'][i % 5]; r(x + 1, GROUND - up, 10, up, c); r(x + 1, GROUND - up, 10, 1, '#ffffff99'); r(x + 9, GROUND - up, 2, up, '#00000022'); }
    },
    plan(r, w, f) {                               // jars filling up, a flag at the end
      for (let i = 0, x = 8; x < w - 50; i++, x += 34) { const c = ['#ffd34d', '#79dc8c', '#6fd0ff', '#ff9d5c'][i % 4], full = 4 + (i * 5) % 12; r(x, GROUND - 20, 18, 20, '#ffffff44'); r(x + 2, GROUND - 23, 14, 3, '#c98a56'); r(x + 1, GROUND - 1 - full, 16, full, c); r(x + 1, GROUND - 1 - full, 16, 1, '#ffffffaa'); r(x + 2, GROUND - 18, 1, 15, '#ffffffaa'); if ((f + i * 9) % 36 < 9) r(x + 8, GROUND - 34 + (f + i * 9) % 36 * 2, 3, 3, '#ffd34d'); }
      r(w - 24, GROUND - 30, 1, 30, '#fff6e5'); r(w - 23, GROUND - 30 + (f >> 2) % 2, 12, 8, '#ff5d6c'); r(w - 23, GROUND - 26 + (f >> 2) % 2, 12, 1, '#ffb3bc');
    },
    you(r, w, f) {                                // trees and a letterbox
      for (let i = 0, x = 4; x < w; i++, x += 30 + PL.rnd(i) * 14 | 0) { const s = ((f >> 4) + i) % 2, big = i % 3; r(x + 7, GROUND - 10, 3, 10, '#7d4c2f'); r(x + s, GROUND - 22 - big * 3, 16, 13 + big * 3, '#349a5b'); r(x + 2 + s, GROUND - 25 - big * 3, 12, 4, '#3fae68'); r(x + 3 + s, GROUND - 24 - big * 3, 5, 2, '#8ae89c'); if (i % 2) { r(x + 4, GROUND - 16, 2, 2, '#ff5d6c'); r(x + 11, GROUND - 18, 2, 2, '#ff5d6c'); } }
    },
  };
  function vista(canvas, o) {
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, ctx = canvas.getContext('2d');
    let w = 0, f = quiet ? 60 : 0, x = 0, to = 0, rest = 10, hop = 0, timer = 0;
    const size = () => { const dpr = devicePixelRatio || 1, wide = canvas.parentElement.clientWidth; if (!wide) return; const k = Math.max(1, Math.round(Math.min(wide, 600) * dpr / 330)); w = Math.ceil(wide * dpr / k); canvas.width = w; canvas.height = VH; canvas.style.width = `${w * k / dpr}px`; canvas.style.height = `${VH * k / dpr}px`; };
    const r = (a, b, c, d, colour) => { ctx.fillStyle = colour; ctx.fillRect(Math.round(a), Math.round(b), c, d); };
    const draw = () => {
      if (!w) return;
      const b = PL.look(o.theme).boards;
      ctx.clearRect(0, 0, w, VH); VISTA[o.kind](r, w, f);
      r(0, GROUND, w, 6, b[0]); r(0, GROUND, w, 1, b[2]); for (let i = 0; i < w; i += 9) r(i + i % 5, GROUND + 3, 4, 1, b[1]);
      if (o.theme === 'sakura') for (let i = 0; i < 9; i++) PL.petal(r, (i * 41 + f * .5) % w, (f * .5 + i * 9) % VH, i % 2 ? '#ffd3de' : '#ff9cb8');
      const act = hop > 0 ? 'cheer' : Math.abs(to - x) > 1 ? 'walk' : rest < 0 ? 'wave' : 'idle', img = U.draw(o.who, act, f, o.mood, o.wear);
      ctx.save(); ctx.translate(Math.round(x), 0); if (to < x - 1) ctx.scale(-1, 1); ctx.drawImage(img, -20, GROUND + 3 - 39 - U.UP - (hop > 0 ? [0, 3, 5, 3][hop % 4] : 0)); ctx.restore();
      for (let i = 0; i < w; i++) for (let y = 0; y < 3; y++) if ((i + y * 2) % 4 <= y) ctx.clearRect(i, VH - 3 + y, 1, 1);
    };
    const stop = () => { clearInterval(timer); removeEventListener('resize', again); }, again = () => { size(); draw(); };
    size(); x = to = w * .72; draw(); addEventListener('resize', again);
    if (!quiet) timer = setInterval(() => {
      if (!canvas.isConnected) { stop(); return; }
      if (document.hidden) return;
      f++; if (hop > 0) hop--;
      if (Math.abs(to - x) > 1) x += Math.sign(to - x) * 1.3; else if (--rest < -20) { rest = 20 + Math.random() * 40; to = 24 + Math.random() * (w - 48); }
      draw();
    }, 100);
    return { hop() { hop = 12; draw(); } };
  }
  // What the telescope shows tonight: 64 across, inside a round frame.
  function sight(n) {
    return frame(64, 64, ['A ringed planet', 'The moon', 'A shooting star', 'The city, far away', 'A tiny astronaut'][n], (ctx) => {
      const r = (a, b, c, d, colour) => { ctx.fillStyle = colour; ctx.fillRect(Math.round(a), Math.round(b), c, d); };
      r(0, 0, 64, 64, '#0d0f30'); PL.stars(r, 64, 64, 60, 20);
      if (n === 0) { PL.disc(r, 32, 32, 12, '#ffb35c'); for (const y of [26, 31, 36]) r(21, y, 23, 2, '#e8833a'); for (let i = -22; i <= 22; i++) r(32 + i, 32 - i * .28 + (Math.abs(i) < 13 ? 3 : 0), 1, 2, '#ffe9a8'); }
      if (n === 1) { PL.disc(r, 32, 32, 20, '#f4ecd0'); for (const [x, y, q] of [[25, 26, 4], [38, 30, 3], [30, 42, 5], [40, 42, 2], [36, 20, 2]]) PL.disc(r, x, y, q, '#d8cba4'); }
      if (n === 2) for (let i = 0; i < 26; i++) r(14 + i, 40 - i * .8, i > 21 ? 3 : 2, i > 21 ? 3 : 1, i > 21 ? '#ffffff' : i > 12 ? '#ffe9a8' : '#8f9cff');
      if (n === 3) { r(0, 44, 64, 20, '#2a1c4a'); PL.skyline(r, 64, 58, 34, '#1a1238', ['#ffd97e', '#8fd3ff'], 0, 12); }
      if (n === 4) { PL.disc(r, 32, 28, 8, '#e9eef8'); PL.disc(r, 32, 28, 5, '#33406a'); r(29, 25, 3, 1, '#ffffff'); r(26, 36, 13, 12, '#e9eef8'); r(22, 37, 4, 8, '#c4cde0'); r(39, 33, 4, 8, '#c4cde0'); r(27, 48, 4, 6, '#c4cde0'); r(34, 48, 4, 6, '#c4cde0'); r(30, 40, 5, 4, '#ff7a3d'); for (let i = 0; i < 18; i++) r(20 - i, 44 + Math.sin(i / 3) * 3, 1, 1, '#ffffff99'); }
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 31.5, y - 31.5); if (d > 31.5) ctx.clearRect(x, y, 1, 1); else if (d > 28.5) r(x, y, 1, 1, d > 30.5 ? K : '#ffcf6b'); }
    });
  }
  // Small pictures for the shop.
  const swatch = (kind, id, theme) => frame(48, 30, '', (ctx) => {
    const r = (a, b, c, d, colour) => { ctx.fillStyle = colour; ctx.fillRect(Math.round(a), Math.round(b), c, d); };
    if (kind === 'wall') { r(0, 0, 48, 30, { neon: '#241048', sakura: '#c0607f', ink: '#3a3c48', lagoon: '#1c5a72', palm: '#245a42', dusk: '#5a2f63', saffron: '#8a5320' }[theme] || '#7a2440'); PL.WALLS[id](r, 48, 9, theme); }
    else { ctx.translate(0, -44); PL.FLOORS[id](r, 48, 0, theme); ctx.clearRect(0, 44, 48, 6); }
  });
  const scenery = (id, theme) => frame(84, 72, '', (ctx) => { const [c, own] = board(RW, RH); room(own, RW, { frame: 30, place: id, sky: 'day', items: ['books', 'plant', 'rug'], theme }); ctx.drawImage(c, id === 'home' ? -40 : id === 'beach' ? -76 : -42, 0); });

  return { someone, vista, sight, swatch, scenery, movable: (id) => !FIXED.includes(id) && !!BOX[id], within, scene, room, portrait, bust, treat, piece, badge, heart, paint, BIT, BITS, TREAT, TREATS, ACTS: Object.keys(ACTS), CAST: U.CAST, RH, RW };
})();
