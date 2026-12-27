// ═══════════════════════════════════════════════════════════════
// Pixel art, drawn in code: characters, their room, badges, hearts.
// Every sprite is rows of letters; each letter is a colour in its palette.
// Characters are left halves, mirrored, so both sides always match.
// ═══════════════════════════════════════════════════════════════
window.SpendPixel = (function () {
  'use strict';
  const K = '#2b1a33';                            // the outline everything shares
  const BASE = { k: K, w: '#fff6e5', p: '#ff9aa8' };

  // face: where the left eye sits (2×2), and the row the mouth is on.
  const CAST = {
    fox: {
      pal: { o: '#f2b56b', d: '#d98f45', w: '#fff1da', p: '#ffb3a7', n: K },
      half: [
        '.kk.......', 'kook......', 'kopok.....', 'koppok....', 'koppook...', 'kopppookkk', '.koppooooo',
        '.koooooooo', '..kooooooo', '..kooooooo', '..kwoooooo', '..kwwwooow', '...kwwwwwn', '....kkwwww',
        '.....kkkkk', '....koooww', '....koooww', '....koooww', '....koookk', '....kwwk..',
      ],
      eye: [5, 9], mouth: 13, tail: { x: 15, y: 12, rows: ['..kkk', '.kwwk', 'koowk', 'koook', 'kook.', '.kk..'] },
    },
    falcon: {
      pal: { b: '#7a5a48', d: '#563c33', w: '#fff1da', y: '#ffc83d', s: '#c99f7c' },
      half: [
        '..........', '.....kkkkk', '...kkddddd', '..kddddddd', '..kddddddd', '..kddbbbbb', '..kbbbbbbb',
        '..kbbwwwbb', '..kbwwwwwb', '..kwwwwwyy', '..kwwddwyy', '...kwddwyy', '.kkkwdwwwk', '.kbbkwswws',
        'kbbbkwwsww', 'kbbdkswsws', 'kbddkwwsww', 'kdd.kwwwww', 'kk..kkkkkk', '.....yyy..',
      ],
      eye: [5, 7], mouth: null,
    },
    coin: {
      pal: { y: '#ffcb3d', d: '#e39a1c', h: '#fff0a6', l: '#c9780f' },
      half: [
        '......kkkk', '....kkdddd', '...kddhhhh', '..kddhyyyy', '..kdhyyyyy', '.kddyyyyyy', '.kdhyyyyyy', '.kdhyyyyyy', '.kdhyyyyyy', '.kdyyyyyyy', '.kdyyyyyyy',
        '.kddyyyyyy', '..kdyyyyyy', '..kddyyyyy', '...kddyyyy', '....kkdddd', '......kkkk', '......k...', '......k...', '....kkk...',
      ],
      eye: [6, 7], mouth: 11,
    },
    cat: {
      pal: { o: '#9aa3b8', d: '#6d7690', w: '#fff6e5', p: '#ffa7b5', n: '#ff8a9c' },
      half: [
        '...kk.....', '..kook....', '..kopok...', '..koppokkk', '..kooooodd', '..kooooood', '.koooooooo',
        '.koooooooo', '.koooooooo', '.kddooooow', '.kooooowww', '.kddooowwn', '..kooowwww', '...kkkkkkk',
        '...kooooww', '...kooooww', '...kddooww', '...kooooww', '...kooookk', '...kwwwk..',
      ],
      eye: [5, 8], mouth: 12, tail: { x: 16, y: 11, rows: ['..kk', '.kdk', '.kok', 'kook', 'kok.', 'kk..'] },
    },
    camel: {
      pal: { o: '#e0a660', d: '#b97c3f', w: '#f8dcb0', p: '#ff9aa8', r: '#e2483d', g: '#ffc83d' },
      half: [
        '......kkkk', '..kk.kdddd', '.kopkodddd', '..kkkooooo', '....kooooo', '....kooooo', '....kooooo',
        '....kooooo', '...kwwwwww', '...kwwwwww', '...kwwkwww', '...kwwwwww', '....kwwwww', '....kkkkkk',
        '....krrrrr', '....kgrgrg', '...koooooo', '...koooooo', '...koookko', '...kddk...',
      ],
      eye: [6, 5], mouth: 11, tail: { x: 12, y: 9, rows: ['..kkkk..', '.kooook.', 'koooookk', 'kooooook', 'kooooook', 'kooooook', 'kooooook', 'kooooook', 'kooooook', '.kkkkkdk', '....kddk'] },
    },
    robot: {
      pal: { o: '#8fd3e8', d: '#4c93b8', w: '#e9fbff', s: '#1d2b4a', r: '#ff5d6c', g: '#ffd34d' },
      half: [
        '.........r', '.........r', '.........k', '..kkkkkkkk', '.koooooooo', '.kokkkkkkk', '.kokssssss',
        'kkokssssss', 'kdokssssss', 'kdokssssss', 'kkokssssss', '.kokkkkkkk', '.koooooooo', '..kkkkkkkk',
        '...kdddddd', '.kkkdwwwww', '.kdkdwgwrw', '..kkdddddd', '....kkkkkk', '....kddk..',
      ],
      eye: [6, 7], mouth: 10, screen: '#8dffd2',
    },
  };

  const sheets = new Map();
  function paint(ctx, rows, pal, x = 0, y = 0, mirror) {
    rows.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.' || c === ' ') return;
      ctx.fillStyle = pal[c] || BASE[c] || K;
      ctx.fillRect(x + i, y + j, 1, 1);
      if (mirror) ctx.fillRect(x + mirror - 1 - i, y + j, 1, 1);
    }));
  }
  function board(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  // One frame of a character, 24×24, feet on the bottom row.
  // mood: happy, calm, worried, sad, faint, sleep. frame: any counter.
  const W = 24;
  function character(id, mood, frame, blink) {
    const key = `${id} ${mood} ${blink ? 1 : 0} ${mood === 'worried' || mood === 'sad' ? frame % 4 : 0}`;
    if (sheets.has(key)) return sheets.get(key);
    const c = CAST[id] || CAST.fox, [canvas, ctx] = board(W, W);
    const px = (x, y, w, h, colour) => { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); };
    const ox = 2, oy = 4;
    if (c.tail) paint(ctx, c.tail.rows, c.pal, ox + c.tail.x, oy + c.tail.y);
    paint(ctx, c.half, c.pal, ox, oy, 20);
    // The face goes on top, so one drawing covers every mood.
    const ink = c.screen || K, [ex, ey] = [ox + c.eye[0], oy + c.eye[1]];
    for (const side of [0, 1]) {
      const at = (dx) => side ? ox * 2 + 20 - 1 - (ex + dx) : ex + dx;      // mirrored
      const dot = (dx, dy, colour = ink) => px(at(dx), ey + dy, 1, 1, colour);
      if (mood === 'faint') { dot(0, 0); dot(2, 0); dot(1, 1); dot(0, 2); dot(2, 2); }
      else if (mood === 'sleep' || blink) { dot(0, 1); dot(1, 1); if (mood === 'sleep') dot(2, 1); }
      else if (mood === 'happy') { dot(-1, 1); dot(0, 0); dot(1, 0); dot(2, 1); }
      else {
        const drop = mood === 'sad' ? 1 : 0;        // sad eyes sit low, under a raised brow
        for (const dy of [0, 1, 2]) if (dy < 3 - drop) { dot(0, dy + drop); dot(1, dy + drop); }
        dot(0, drop, c.screen ? '#d6fff2' : '#8d74a8');
        if (drop) { dot(1, -1); dot(0, -1); dot(-1, 0); if (!side) { const t = frame % 4; if (t < 3) px(ex - 1, ey + 3 + t, 1, 2, '#6fd0ff'); } }
      }
      if (mood === 'happy' && id !== 'falcon') px(at(-1), ey + 3, 2, 1, id === 'robot' ? '#ff9ac2' : '#ff8f8f');
    }
    if (c.mouth) {
      const my = oy + c.mouth, mx = ox + 9;
      if (mood === 'happy') { px(mx - 1, my - 1, 1, 1, ink); px(mx + 2, my - 1, 1, 1, ink); px(mx, my, 2, 1, ink); }
      else if (mood === 'sad' || mood === 'faint') { px(mx, my - 1, 2, 1, ink); px(mx - 1, my, 1, 1, ink); px(mx + 2, my, 1, 1, ink); }
      else if (mood === 'worried') { px(mx - 1, my - 1, 1, 1, ink); px(mx, my, 1, 1, ink); px(mx + 1, my - 1, 1, 1, ink); px(mx + 2, my, 1, 1, ink); }
      else px(mx, my, 2, 1, ink);
    }
    if (mood === 'worried') { const t = frame % 4; px(19, 5 + t, 1, 1, '#6fd0ff'); px(18, 6 + t, 3, 2, '#6fd0ff'); px(19, 6 + t, 1, 1, '#ffffff'); }
    sheets.set(key, canvas);
    return canvas;
  }

  // ── The room ───────────────────────────────────────────────
  // 132 wide and 54 high, floor from 38 down. `x0` centres it on wider screens.
  const RH = 54, FLOOR = 38, RW = 132;
  const FURNITURE = {
    rug(r) {
      r(38, 45, 56, 6, '#b8304f'); r(36, 46, 60, 4, '#b8304f'); r(38, 46, 56, 4, '#e2506a'); r(42, 47, 48, 2, '#ffcf6b');
      for (let i = 0; i < 12; i++) r(43 + i * 4, 47, 2, 2, '#e2506a');
      for (let i = 0; i < 3; i++) { r(34, 46 + i * 1.5 | 0, 2, 1, '#ffe2a8'); r(96, 46 + i * 1.5 | 0, 2, 1, '#ffe2a8'); }
    },
    plant(r, f) {
      const s = Math.floor(f / 6) % 2;
      r(3, 35, 9, 7, '#c8643c'); r(2, 34, 11, 2, '#e07f50'); r(4, 41, 7, 1, '#8f4226');
      r(7, 20, 1, 14, '#2c7a4b');
      for (const [x, y, w] of [[2, 26, 5], [8, 24, 6], [1 + s, 20, 6], [8, 18 + s, 5], [4, 15, 4], [8, 29, 5], [3, 30, 4]]) { r(x, y, w, 3, '#3fae68'); r(x + 1, y, w - 2, 1, '#79dc8c'); }
    },
    lamp(r, f, o) {
      r(121, 18, 2, 22, '#5a4252'); r(117, 40, 10, 2, '#3e2b3a');
      r(117, 10, 10, 3, '#ffdf8a'); r(115, 13, 14, 5, o.night ? '#ffe9a8' : '#f6c866'); r(115, 17, 14, 1, '#d99a3a');
    },
    box(r) {
      r(16, 30, 18, 11, '#c79056'); r(16, 30, 18, 2, '#e2b27a'); r(24, 30, 2, 11, '#a8743f'); r(16, 40, 18, 1, '#8a5a2e');
      r(13, 28, 5, 3, '#d9a468'); r(32, 28, 5, 3, '#d9a468'); r(19, 35, 3, 3, '#a8743f');
    },
    books(r) {
      r(15, 13, 21, 28, '#6d4128'); r(17, 15, 17, 7, '#40251a'); r(17, 24, 17, 7, '#40251a'); r(17, 33, 17, 6, '#40251a'); r(15, 12, 21, 1, '#935a38');
      const shelf = (y, list) => { let x = 18; for (const [w, h, c] of list) { r(x, y - h, w, h, c); x += w; } };
      shelf(22, [[2, 6, '#e2506a'], [2, 5, '#ffcf6b'], [3, 6, '#4aa5c9'], [2, 4, '#79dc8c'], [2, 6, '#b48bea']]);
      shelf(31, [[3, 5, '#4aa5c9'], [2, 6, '#ff9d5c'], [2, 5, '#fff1da'], [4, 3, '#c8643c'], [2, 6, '#e2506a']]);
      shelf(39, [[2, 5, '#79dc8c'], [2, 5, '#e2506a'], [5, 2, '#ffcf6b'], [2, 5, '#4aa5c9'], [2, 4, '#fff1da']]);
    },
    bed(r) {
      r(95, 46, 24, 5, '#3c6fa8'); r(93, 44, 28, 5, '#4f8fd0'); r(96, 43, 22, 3, '#fff1da'); r(97, 44, 20, 2, '#e4cfae'); r(93, 48, 28, 1, '#356094');
    },
    poster(r) {
      r(79, 8, 14, 18, '#fff1da'); r(80, 9, 12, 16, '#ff9d5c'); r(80, 9, 12, 5, '#ffcf6b'); r(87, 11, 3, 3, '#fff6e5');
      r(80, 18, 12, 7, '#d9643f'); r(80, 17, 5, 1, '#d9643f'); r(86, 21, 6, 4, '#a8402f'); r(83, 15, 1, 4, '#2c7a4b'); r(81, 14, 5, 1, '#3fae68'); r(82, 13, 3, 1, '#3fae68');
    },
    console(r, f) {
      r(97, 34, 21, 7, '#6d4128'); r(97, 33, 21, 1, '#935a38'); r(100, 36, 6, 3, '#40251a');
      r(98, 20, 19, 12, K); r(99, 21, 17, 10, '#1d2b4a'); r(106, 32, 3, 1, K);
      const x = 100 + (f % 12 < 6 ? f % 6 : 6 - f % 6);
      r(x, 27, 3, 3, '#ffcf6b'); r(99, 30, 17, 1, '#3fae68'); r(112, 26, 2, 4, '#e2506a'); r(103, 23, 1, 1, '#fff'); r(110, 22, 1, 1, '#fff');
      r(109, 36, 7, 2, '#e9fbff'); r(110, 36, 1, 1, '#ff5d6c'); r(113, 36, 1, 1, '#4aa5c9');
    },
    lights(r, f) {
      const c = ['#ff5d6c', '#ffd34d', '#79dc8c', '#6fd0ff', '#c79bff'];
      for (let i = 0; i < 22; i++) { const y = [1, 2, 3, 2][i % 4]; r(i * 6, y, 6, 1, '#4a3046'); if (i % 2) r(i * 6 + 2, y + 1, 2, 2, (i + Math.floor(f / 4)) % 3 ? c[i % 5] : '#fff6e5'); }
    },
    tank(r, f) {
      r(38, 34, 15, 7, '#6d4128'); r(38, 33, 15, 1, '#935a38'); r(39, 22, 13, 11, '#d5f4ff'); r(40, 24, 11, 8, '#4bb7dd'); r(40, 31, 11, 1, '#ffcf6b');
      const s = f % 16, x = s < 8 ? s : 15 - s;
      r(41 + (x >> 1), 26, 3, 2, '#ff9d5c'); r(s < 8 ? 40 + (x >> 1) : 44 + (x >> 1), 26, 1, 2, '#ffcf6b'); r(48, 28, 1, 3, '#3fae68'); r(46, 30 - (f % 5), 1, 1, '#ffffff');
    },
    medal(r, f) {
      r(41, 8, 11, 12, '#fff1da'); r(41, 8, 11, 3, '#e2506a'); r(43, 7, 1, 2, K); r(49, 7, 1, 2, K);
      r(46, 12, 1, 1, '#f0a51e'); r(44, 13, 5, 2, '#ffc83d'); r(45, 15, 3, 1, '#ffc83d'); r(44, 16, 2, 1, '#f0a51e'); r(47, 16, 2, 1, '#f0a51e'); if (f % 16 < 2) r(45, 13, 1, 1, '#fff');
    },
    trophy(r, f, o) {
      r(96, 16, 21, 2, '#935a38'); r(98, 18, 1, 2, '#6d4128'); r(114, 18, 1, 2, '#6d4128');
      for (let i = 0; i < Math.min(3, o.trophies || 1); i++) {
        const x = 98 + i * 6;
        r(x, 8, 5, 3, '#ffc83d'); r(x + 1, 11, 3, 1, '#ffc83d'); r(x + 2, 12, 1, 2, '#e39a1c'); r(x + 1, 14, 3, 2, '#e39a1c'); r(x, 8, 1, 2, '#fff0a6'); if ((f + i * 5) % 20 < 2) r(x + 3, 9, 1, 1, '#fff');
      }
    },
    piggy(r, f) {
      r(60, 22, 9, 5, '#ffc83d'); r(61, 21, 7, 1, '#ffe07a'); r(69, 23, 2, 2, '#e39a1c'); r(62, 20, 2, 1, '#e39a1c'); r(67, 23, 1, 1, K); r(61, 27, 2, 1, '#e39a1c'); r(66, 27, 2, 1, '#e39a1c'); if (f % 18 < 2) r(62, 22, 1, 1, '#fff');
    },
  };
  // Back to front. The box is only there until the bookshelf is.
  const ORDER = ['lights', 'medal', 'poster', 'trophy', 'window', 'piggy', 'books', 'box', 'tank', 'console', 'lamp', 'plant', 'rug', 'bed'];

  function room(ctx, w, o) {
    const x0 = Math.floor((w - RW) / 2), f = o.frame;
    const at = (dx) => (x, y, ww, hh, colour) => { ctx.fillStyle = colour; ctx.fillRect(x + dx, y, ww, hh); };
    const r = at(x0), wide = at(0);
    ctx.clearRect(0, 0, w, RH);
    // Floorboards and skirting
    wide(0, FLOOR - 2, w, 2, '#fff1da'); wide(0, FLOOR - 1, w, 1, '#cdb795');
    wide(0, FLOOR, w, RH - FLOOR, '#a5683f');
    for (let y = FLOOR + 3, k = 0; y < RH; y += 4, k++) { wide(0, y, w, 1, '#84502f'); for (let x = (k % 2) * 14 + (x0 % 28) - 28; x < w; x += 28) wide(x, y - 3, 1, 3, '#84502f'); }
    for (let x = 0; x < w; x += 9) wide(x + (x % 5), FLOOR + 5 + (x % 3) * 4, 3, 1, '#b87a4e');
    const draw = Object.assign({}, FURNITURE, {
      window() {
        const sky = { day: ['#7fd3f7', '#c8eefc'], dusk: ['#ff9d7a', '#ffd9a0'], night: ['#1b2350', '#34408a'], rain: ['#5d6b86', '#8a97ad'] }[o.sky];
        r(54, 4, 24, 26, '#6d4128'); r(55, 5, 22, 23, '#935a38'); r(57, 7, 18, 19, sky[0]); r(57, 17, 18, 9, sky[1]);
        if (o.sky === 'night') { r(69, 9, 3, 3, '#fff3c4'); r(68, 10, 1, 2, '#fff3c4'); for (const [x, y] of [[59, 9], [63, 13], [72, 16], [60, 19]]) if ((f + x) % 14 > 2) r(x, y, 1, 1, '#ffffff'); }
        else if (o.sky === 'rain') { r(58, 8, 9, 3, '#a9b4c6'); r(65, 10, 8, 3, '#a9b4c6'); for (let i = 0; i < 9; i++) r(58 + (i * 5) % 17, 13 + (i * 7 + f * 2) % 12, 1, 2, '#d3e8ff'); }
        else { r(68, 9, 4, 4, '#fff3a8'); const c = Math.floor(f / 10) % 14; for (const [x, y, n] of [[c, 13, 5], [c - 9, 10, 4]]) { const a = Math.max(0, x), b = Math.min(18, x + n); if (b > a) r(57 + a, y, b - a, 2, '#ffffff'); } }
        if (o.sky !== 'night') { r(57, 23, 18, 3, '#f0c27b'); r(60, 22, 7, 1, '#f0c27b'); }
        r(65, 7, 1, 19, '#935a38'); r(57, 16, 18, 1, '#935a38'); r(53, 28, 26, 2, '#b87a4e');
      },
    });
    for (const id of ORDER) {
      if (id === 'window' || (id === 'box' ? !o.items.includes('books') : o.items.includes(id))) draw[id](r, f, o);
    }
    if (o.sky === 'night') {                      // evening light, with a glow round the lamp
      ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = .2; wide(0, 0, w, RH, '#0d0a2e'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (o.items.includes('lamp')) { ctx.globalAlpha = .16; for (let y = 0; y < 22; y++) r(114 - (y >> 1), 18 + y, 16 + (y >> 1) * 2, 1, '#ffdf8a'); ctx.globalAlpha = 1; }
    }
    // The character: small steps and a hop, a nap at night, flat out at no hearts.
    if (o.who) {
      const abed = o.mood === 'sleep' && o.items.includes('bed');
      const cx = x0 + (abed ? 95 : 54 + (o.step || 0)), hop = o.hop ? [0, -3, -5, -5, -3, 0][o.hop % 6] : 0;
      const breathe = o.mood !== 'faint' && !o.hop && f % 8 > 5 ? 1 : 0;
      ctx.globalAlpha = .25; ctx.fillStyle = '#000'; if (!abed) ctx.fillRect(cx + (hop ? 6 : 5), 50, hop ? 12 : 14, 1); ctx.globalAlpha = 1;
      const img = character(o.who, o.mood, f, o.blink);
      if (o.mood === 'faint') { ctx.save(); ctx.translate(cx + 24, 31); ctx.rotate(Math.PI / 2); ctx.drawImage(img, 0, 0); ctx.restore(); const s = f % 6; r(cx - x0 + 18 + (s < 3 ? s : 6 - s) * 2, 25, 2, 2, '#ffd34d'); r(cx - x0 + 28 - (s < 3 ? s : 6 - s) * 2, 22, 2, 2, '#ffd34d'); }
      else ctx.drawImage(img, cx, (abed ? 23 : 27) + hop + breathe, W, W - breathe);
      if (o.mood === 'sleep') { const z = Math.floor(f / 4) % 4; ctx.fillStyle = '#ffffff'; const zx = cx + 20 + z, zy = 26 - z * 2; ctx.fillRect(zx, zy, 4, 1); ctx.fillRect(zx + 2, zy + 1, 1, 1); ctx.fillRect(zx + 1, zy + 2, 1, 1); ctx.fillRect(zx, zy + 3, 4, 1); }
      if (o.hop) for (const [dx, dy] of [[-2, 8], [24, 6], [1, 0], [22, 14]]) if ((o.hop + dx) % 2) { ctx.fillStyle = '#ffd34d'; ctx.fillRect(cx + dx, 26 + dy, 2, 2); }
    }
    // Dithered bottom edge
    for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) if ((x + y * 2) % 4 < y) ctx.clearRect(x, RH - 4 + y, 1, 1);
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
    lock: ['...kkkkk...', '..kaaaaak..', '..kak.kak..', '..kak.kak..', '.kkkkkkkkk.', '.kbbbbbbbk.', '.kbbbkbbbk.', '.kbbkkkbbk.', '.kbbbkbbbk.', '.kbbbbbbbk.', '.kkkkkkkkk.'],
  };
  const TINT = {
    receipt: [['#4aa5c9', '#3fae68']], phone: [['#4bb7dd', '#4a3f63']], flame: [['#ff7a3d', '#ffcf4d'], ['#e8364f', '#ffa53d'], ['#7a5cff', '#7fe0ff']],
    calendar: [['#e2506a', '#ffc83d'], ['#7a5cff', '#ffc83d']], chain: [['#a9b4c6', '#ffcf4d'], ['#ffc83d', '#ff7a3d']], trophy: [['#ffc83d', '#fff0a6']],
    piggy: [['#ff9ac2', '#ffc83d'], ['#ffc83d', '#fff0a6']], scroll: [['#a8743f', '#d9a468'], ['#e2506a', '#ffc83d']], heart: [['#ff4d6a', '#ffd0d8']], lock: [['#a9b4c6', '#ffc83d']],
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
  // A still portrait, or one piece of furniture on its own.
  function portrait(id, mood = 'calm', label) {
    const [c, ctx] = board(W, W);
    ctx.drawImage(character(id, mood, 0, false), 0, 0);
    c.className = 'px';
    if (label) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); } else c.setAttribute('aria-hidden', 'true');
    return c;
  }
  const BOX = { rug: [34, 44, 64, 8], plant: [0, 14, 15, 28], lamp: [114, 9, 16, 34], books: [14, 11, 23, 31], bed: [92, 42, 30, 10], poster: [78, 7, 16, 20], console: [96, 19, 23, 23],
    lights: [0, 0, 48, 7], tank: [37, 21, 17, 21], medal: [40, 6, 13, 15], trophy: [95, 7, 23, 14], piggy: [59, 19, 13, 10] };
  function piece(id) {
    const [x, y, w, h] = BOX[id], [c, ctx] = board(w, h);
    FURNITURE[id]((a, b, ww, hh, colour) => { ctx.fillStyle = colour; ctx.fillRect(a - x, b - y, ww, hh); }, 3, { trophies: 3 });
    c.className = 'px'; c.setAttribute('aria-hidden', 'true');
    return c;
  }

  // ── A living scene ─────────────────────────────────────────
  // Eight frames a second, only while it's on screen. Still if you prefer less motion.
  let live = null;
  function scene(canvas, options, onTick) {
    if (live) live.stop();
    const still_ = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    const o = Object.assign({ frame: 0, step: 0, hop: 0 }, options);
    let timer = 0, goal = 0, rest = 20, w = 0;
    const size = () => {
      const dpr = devicePixelRatio || 1, box = canvas.parentElement.clientWidth;
      if (!box) return;
      // Whole device pixels per art pixel, so every square is the same size.
      const k = Math.max(1, Math.round(Math.min(box, 460) * dpr / RW));
      w = Math.ceil(box * dpr / k);
      canvas.width = w; canvas.height = RH;
      canvas.style.width = `${w * k / dpr}px`; canvas.style.height = `${RH * k / dpr}px`;
    };
    const draw = () => { if (w) room(ctx, w, o); };
    const tick = () => {
      if (!canvas.isConnected) { self.stop(); return; }
      if (document.hidden) return;
      o.frame++;
      o.blink = o.frame % 34 < 2;
      if (o.hop) o.hop = o.hop >= 11 ? 0 : o.hop + 1;
      else if (o.mood !== 'faint' && o.mood !== 'sleep') {
        if (o.step !== goal) { if (o.frame % 2) o.step += Math.sign(goal - o.step); }
        else if (--rest < 0) { goal = Math.round(Math.random() * 26 - 13); rest = 16 + Math.random() * 40; }
      }
      draw();
    };
    const self = {
      stop() { clearInterval(timer); removeEventListener('resize', resized); if (live === self) live = null; },
      hop() { if (!still_ && o.mood !== 'faint') o.hop = 1; },
      get options() { return o; },
    };
    const resized = () => { size(); draw(); };
    addEventListener('resize', resized);
    size(); draw();
    if (!still_) timer = setInterval(tick, 125);
    live = self;
    return self;
  }

  return { scene, room, character, portrait, piece, badge, heart, CAST: Object.keys(CAST), RH, RW };
})();
